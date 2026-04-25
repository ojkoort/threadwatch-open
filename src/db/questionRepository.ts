import pg from "pg";

type DetectedQuestionInput = {
  teamId: string;
  channelId: string;
  messageTs: string;
  threadTs: string;
  authorUserId: string;
  messageText: string;
};

type ChannelConfigRow = {
  monitoring_enabled: boolean;
  sla_minutes: number;
};

type ChannelEscalationRow = {
  escalation_minutes: number;
  escalation_user_id: string | null;
  monitoring_enabled: boolean;
};

type QuestionRow = {
  id: number | string;
  status: string;
  first_reply_at: string | null;
};

type DueNudgeRow = {
  id: number;
  team_id: string;
  channel_id: string;
  thread_ts: string;
  message_text: string;
};

type DueEscalationRow = {
  id: number;
  team_id: string;
  channel_id: string;
  thread_ts: string;
  message_text: string;
  author_user_id: string;
  escalation_user_id: string | null;
};

const toIsoWithOffsetMinutes = (baseDate: Date, offsetMinutes: number): string => {
  return new Date(baseDate.getTime() + offsetMinutes * 60_000).toISOString();
};

const toIsoString = (value: unknown): string => {
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : "";
};

export class QuestionRepository {
  constructor(private readonly pool: pg.Pool) {}

  async saveDetectedQuestion(input: DetectedQuestionInput): Promise<{
    saved: boolean;
    reason: "saved" | "duplicate" | "monitoring_disabled";
  }> {
    const cfgRes = await this.pool.query(
      `
      SELECT monitoring_enabled, sla_minutes
      FROM channel_configs
      WHERE team_id = $1 AND channel_id = $2
    `,
      [input.teamId, input.channelId]
    );
    const cfg = cfgRes.rows.length > 0 ? (cfgRes.rows[0] as ChannelConfigRow) : undefined;

    if (cfg && cfg.monitoring_enabled === false) {
      return { saved: false, reason: "monitoring_disabled" };
    }

    const slaMinutes = cfg?.sla_minutes ?? 60;
    const now = new Date();
    const slaDeadline = toIsoWithOffsetMinutes(now, slaMinutes);

    const res = await this.pool.query(
      `
      INSERT INTO questions (
        team_id,
        channel_id,
        message_ts,
        thread_ts,
        author_user_id,
        message_text,
        status,
        detected_at,
        sla_deadline_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,'open',$7,$8)
      ON CONFLICT (team_id, channel_id, message_ts) DO NOTHING
      RETURNING id
    `,
      [
        input.teamId,
        input.channelId,
        input.messageTs,
        input.threadTs,
        input.authorUserId,
        input.messageText,
        now.toISOString(),
        slaDeadline
      ]
    );

    if (res.rows.length > 0) {
      return { saved: true, reason: "saved" };
    }
    return { saved: false, reason: "duplicate" };
  }

  async saveThreadReplyAndMarkAnswered(input: {
    teamId: string;
    channelId: string;
    messageTs: string;
    threadTs: string;
    replierUserId: string;
    messageText: string;
  }): Promise<{
    saved: boolean;
    reason: "saved" | "duplicate" | "question_not_found";
  }> {
    const questionRes = await this.pool.query(
      `
      SELECT id, status, first_reply_at
      FROM questions
      WHERE team_id = $1 AND channel_id = $2 AND thread_ts = $3
      LIMIT 1
    `,
      [input.teamId, input.channelId, input.threadTs]
    );
    const question =
      questionRes.rows.length > 0 ? (questionRes.rows[0] as QuestionRow) : undefined;

    if (!question) {
      return { saved: false, reason: "question_not_found" };
    }

    const nowIso = new Date().toISOString();

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      const insertReply = await client.query(
        `
        INSERT INTO replies (
          question_id,
          team_id,
          channel_id,
          message_ts,
          thread_ts,
          replier_user_id,
          message_text
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (team_id, channel_id, message_ts) DO NOTHING
        RETURNING id
      `,
        [
          question.id,
          input.teamId,
          input.channelId,
          input.messageTs,
          input.threadTs,
          input.replierUserId,
          input.messageText
        ]
      );

      if (insertReply.rows.length === 0) {
        await client.query("ROLLBACK");
        return { saved: false, reason: "duplicate" as const };
      }

      await client.query(
        `
        UPDATE questions
        SET
          status = CASE WHEN status = 'open' THEN 'answered' ELSE status END,
          first_reply_at = COALESCE(first_reply_at, $1),
          answered_at = COALESCE(answered_at, $2),
          updated_at = NOW()
        WHERE id = $3
      `,
        [nowIso, nowIso, question.id]
      );

      await client.query("COMMIT");
      return { saved: true, reason: "saved" as const };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async listDueNudges(nowIso: string): Promise<DueNudgeRow[]> {
    const res = await this.pool.query(
      `
      SELECT q.id, q.team_id, q.channel_id, q.thread_ts, q.message_text
      FROM questions q
      LEFT JOIN channel_configs cc
        ON cc.team_id = q.team_id AND cc.channel_id = q.channel_id
      WHERE q.status = 'open'
        AND q.sla_deadline_at IS NOT NULL
        AND q.sla_deadline_at <= $1
        AND q.nudged_at IS NULL
        AND COALESCE(cc.monitoring_enabled, TRUE) = TRUE
    `,
      [nowIso]
    );
    return res.rows as DueNudgeRow[];
  }

  async listDueEscalations(nowIso: string): Promise<DueEscalationRow[]> {
    const res = await this.pool.query(
      `
      SELECT
        q.id,
        q.team_id,
        q.channel_id,
        q.thread_ts,
        q.message_text,
        q.author_user_id,
        cc.escalation_user_id
      FROM questions q
      LEFT JOIN channel_configs cc
        ON cc.team_id = q.team_id AND cc.channel_id = q.channel_id
      WHERE q.status = 'open'
        AND q.escalated_at IS NULL
        AND COALESCE(cc.monitoring_enabled, TRUE) = TRUE
        AND q.detected_at <= ($1::timestamptz - make_interval(mins => COALESCE(cc.escalation_minutes, 120)))
    `,
      [nowIso]
    );
    return res.rows as DueEscalationRow[];
  }

  async markNudged(questionId: number, nudgedAtIso: string): Promise<void> {
    await this.pool.query(
      `
      UPDATE questions
      SET nudged_at = $1, updated_at = NOW()
      WHERE id = $2 AND nudged_at IS NULL
    `,
      [nudgedAtIso, questionId]
    );
  }

  async markEscalated(questionId: number, escalatedAtIso: string): Promise<void> {
    await this.pool.query(
      `
      UPDATE questions
      SET escalated_at = $1, updated_at = NOW()
      WHERE id = $2 AND escalated_at IS NULL
    `,
      [escalatedAtIso, questionId]
    );
  }

  async listSlaBreaches(nowIso: string): Promise<Array<{
    id: number;
    team_id: string;
    channel_id: string;
    thread_ts: string;
    sla_deadline_at: string;
  }>> {
    const res = await this.pool.query(
      `
      SELECT id, team_id, channel_id, thread_ts, sla_deadline_at
      FROM questions
      WHERE status = 'open'
        AND sla_deadline_at IS NOT NULL
        AND sla_deadline_at <= $1
    `,
      [nowIso]
    );
    return res.rows as Array<{
      id: number;
      team_id: string;
      channel_id: string;
      thread_ts: string;
      sla_deadline_at: string;
    }>;
  }

  async listRecentQuestions(teamId: string, limit = 5): Promise<Array<{
    questionText: string;
    status: string;
    detectedAt: string;
    channelId: string;
    threadTs: string;
  }>> {
    const res = await this.pool.query(
      `
      SELECT message_text, status, detected_at, channel_id, thread_ts
      FROM questions
      WHERE team_id = $1
      ORDER BY detected_at DESC
      LIMIT $2
    `,
      [teamId, limit]
    );

    return res.rows.map((row) => ({
      questionText: typeof row.message_text === "string" ? row.message_text : "",
      status: typeof row.status === "string" ? row.status : "",
      detectedAt: toIsoString(row.detected_at),
      channelId: typeof row.channel_id === "string" ? row.channel_id : "",
      threadTs: typeof row.thread_ts === "string" ? row.thread_ts : ""
    }));
  }

  async listOpenQuestions(teamId: string, limit = 5): Promise<Array<{
    questionText: string;
    detectedAt: string;
    channelId: string;
    threadTs: string;
  }>> {
    const res = await this.pool.query(
      `
      SELECT message_text, detected_at, channel_id, thread_ts
      FROM questions
      WHERE team_id = $1 AND status = 'open'
      ORDER BY detected_at DESC
      LIMIT $2
    `,
      [teamId, limit]
    );

    return res.rows.map((row) => ({
      questionText: typeof row.message_text === "string" ? row.message_text : "",
      detectedAt: toIsoString(row.detected_at),
      channelId: typeof row.channel_id === "string" ? row.channel_id : "",
      threadTs: typeof row.thread_ts === "string" ? row.thread_ts : ""
    }));
  }
}
