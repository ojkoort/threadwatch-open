import pg from "pg";

export type SummaryMetrics = {
  totalQuestions: number;
  answeredQuestions: number;
  openQuestions: number;
  slaMetQuestions: number;
  answeredRatePct: number;
  slaMetRatePct: number;
  medianFirstResponseMinutes: number | null;
};

export type UserCount = {
  userId: string;
  count: number;
};

export type ChannelMessageCount = {
  channelId: string;
  messageCount: number;
};

export type KnownChannel = {
  channelId: string;
};

type SummaryRow = {
  total_questions: number;
  answered_questions: number;
  open_questions: number;
  sla_met_questions: number;
};

export class AnalyticsRepository {
  constructor(private readonly pool: pg.Pool) {}

  async getSummaryMetrics(teamId: string, sinceIso: string): Promise<SummaryMetrics> {
    const res = await this.pool.query(
      `
      SELECT
        COUNT(*)::int AS total_questions,
        SUM(CASE WHEN status = 'answered' THEN 1 ELSE 0 END)::int AS answered_questions,
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END)::int AS open_questions,
        SUM(
          CASE
            WHEN status = 'answered'
              AND first_reply_at IS NOT NULL
              AND sla_deadline_at IS NOT NULL
              AND first_reply_at <= sla_deadline_at
            THEN 1
            ELSE 0
          END
        )::int AS sla_met_questions
      FROM questions
      WHERE team_id = $1 AND detected_at >= $2
    `,
      [teamId, sinceIso]
    );

    const row = (res.rows.length > 0 ? res.rows[0] : undefined) as SummaryRow | undefined;
    const totalQuestions = row?.total_questions ?? 0;
    const answeredQuestions = row?.answered_questions ?? 0;
    const openQuestions = row?.open_questions ?? 0;
    const slaMetQuestions = row?.sla_met_questions ?? 0;

    const answeredRatePct = totalQuestions > 0 ? (answeredQuestions / totalQuestions) * 100 : 0;
    const slaMetRatePct = totalQuestions > 0 ? (slaMetQuestions / totalQuestions) * 100 : 0;

    const medianFirstResponseMinutes = await this.getMedianFirstResponseMinutes(teamId, sinceIso);

    return {
      totalQuestions,
      answeredQuestions,
      openQuestions,
      slaMetQuestions,
      answeredRatePct,
      slaMetRatePct,
      medianFirstResponseMinutes
    };
  }

  async getTopAskers(teamId: string, sinceIso: string, limit = 10): Promise<UserCount[]> {
    const res = await this.pool.query(
      `
      SELECT
        author_user_id AS user_id,
        COUNT(*)::int AS count
      FROM questions
      WHERE team_id = $1 AND detected_at >= $2
      GROUP BY author_user_id
      ORDER BY count DESC, user_id ASC
      LIMIT $3
    `,
      [teamId, sinceIso, limit]
    );

    return res.rows
      .map((row) => ({
        userId: typeof row.user_id === "string" ? row.user_id : "",
        count: Number(row.count ?? 0)
      }))
      .filter((row) => Boolean(row.userId));
  }

  async getTopResponders(teamId: string, sinceIso: string, limit = 10): Promise<UserCount[]> {
    const res = await this.pool.query(
      `
      SELECT
        r.replier_user_id AS user_id,
        COUNT(*)::int AS count
      FROM questions q
      JOIN (
        SELECT question_id, MIN(id) AS first_reply_id
        FROM replies
        GROUP BY question_id
      ) fr ON fr.question_id = q.id
      JOIN replies r ON r.id = fr.first_reply_id
      WHERE q.team_id = $1 AND q.detected_at >= $2
      GROUP BY r.replier_user_id
      ORDER BY count DESC, user_id ASC
      LIMIT $3
    `,
      [teamId, sinceIso, limit]
    );

    return res.rows
      .map((row) => ({
        userId: typeof row.user_id === "string" ? row.user_id : "",
        count: Number(row.count ?? 0)
      }))
      .filter((row) => Boolean(row.userId));
  }

  async getWorkspaceMessageCount(teamId: string, sinceIso: string): Promise<number> {
    const res = await this.pool.query(
      `
      ${MESSAGE_KEYS_CTE}
      SELECT COUNT(*)::int AS count
      FROM dedup_messages
      WHERE team_id = $1
        AND observed_at >= $2
    `,
      [teamId, sinceIso]
    );
    return Number(res.rows[0]?.count ?? 0);
  }

  async getChannelMessageCount(teamId: string, channelId: string, sinceIso: string): Promise<number> {
    const res = await this.pool.query(
      `
      ${MESSAGE_KEYS_CTE}
      SELECT COUNT(*)::int AS count
      FROM dedup_messages
      WHERE team_id = $1
        AND channel_id = $2
        AND observed_at >= $3
    `,
      [teamId, channelId, sinceIso]
    );
    return Number(res.rows[0]?.count ?? 0);
  }

  async listChannelMessageCounts(
    teamId: string,
    sinceIso: string,
    limit = 50
  ): Promise<ChannelMessageCount[]> {
    const res = await this.pool.query(
      `
      ${MESSAGE_KEYS_CTE}
      SELECT channel_id, COUNT(*)::int AS count
      FROM dedup_messages
      WHERE team_id = $1
        AND observed_at >= $2
      GROUP BY channel_id
      ORDER BY count DESC, channel_id ASC
      LIMIT $3
    `,
      [teamId, sinceIso, limit]
    );

    return res.rows
      .map((row) => ({
        channelId: typeof row.channel_id === "string" ? row.channel_id : "",
        messageCount: Number(row.count ?? 0)
      }))
      .filter((row) => Boolean(row.channelId));
  }

  async listKnownChannels(teamId: string, limit = 200): Promise<KnownChannel[]> {
    const res = await this.pool.query(
      `
      SELECT channel_id
      FROM (
        SELECT DISTINCT channel_id
        FROM observed_channel_messages
        WHERE team_id = $1
        UNION
        SELECT DISTINCT channel_id
        FROM questions
        WHERE team_id = $1
        UNION
        SELECT DISTINCT channel_id
        FROM replies
        WHERE team_id = $1
        UNION
        SELECT DISTINCT channel_id
        FROM channel_configs
        WHERE team_id = $1
      )
      ORDER BY channel_id ASC
      LIMIT $2
    `,
      [teamId, limit]
    );

    return res.rows
      .map((row) => ({ channelId: typeof row.channel_id === "string" ? row.channel_id : "" }))
      .filter((row) => Boolean(row.channelId));
  }

  private async getMedianFirstResponseMinutes(teamId: string, sinceIso: string): Promise<number | null> {
    const res = await this.pool.query(
      `
      SELECT
        percentile_cont(0.5) WITHIN GROUP (
          ORDER BY EXTRACT(EPOCH FROM (first_reply_at - detected_at)) / 60.0
        ) AS median_minutes
      FROM questions
      WHERE team_id = $1
        AND detected_at >= $2
        AND first_reply_at IS NOT NULL
    `,
      [teamId, sinceIso]
    );

    const value = res.rows[0]?.median_minutes;
    if (value === null || value === undefined) return null;
    const num = Number(value);
    return Number.isFinite(num) ? round2(num) : null;
  }
}

const MESSAGE_KEYS_CTE = `
WITH raw_messages AS (
  SELECT team_id, channel_id, message_ts, observed_at
  FROM observed_channel_messages
  UNION ALL
  SELECT team_id, channel_id, message_ts, detected_at AS observed_at
  FROM questions
  UNION ALL
  SELECT team_id, channel_id, message_ts, created_at AS observed_at
  FROM replies
  WHERE message_ts NOT LIKE 'reaction:%'
    AND message_text NOT IN (':white_check_mark:', ':heavy_check_mark:')
),
dedup_messages AS (
  SELECT team_id, channel_id, message_ts, MAX(observed_at) AS observed_at
  FROM raw_messages
  GROUP BY team_id, channel_id, message_ts
)
`;

const round2 = (value: number): number => Math.round(value * 100) / 100;

