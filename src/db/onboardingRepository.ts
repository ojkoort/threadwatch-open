import pg from "pg";

type OnboardingMessageRow = {
  id: number;
  step_order: number;
  delay_minutes: number;
  content: string;
  is_active: boolean;
};

export type OnboardingMessage = {
  id: number;
  teamId: string;
  stepOrder: number;
  delayMinutes: number;
  content: string;
  isActive: boolean;
};

export type DueDelivery = {
  id: number;
  teamId: string;
  userId: string;
  onboardingMessageId: number;
  content: string;
  retryCount: number;
};

export type FailedDelivery = {
  id: number;
  teamId: string;
  userId: string;
  onboardingMessageId: number;
  status: string;
  retryCount: number;
  lastError: string | null;
  scheduledFor: string;
  updatedAt: string;
};

const toIsoWithOffsetMinutes = (baseDate: Date, offsetMinutes: number): string => {
  return new Date(baseDate.getTime() + offsetMinutes * 60_000).toISOString();
};

const toIsoString = (value: unknown): string => {
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : "";
};

export class OnboardingRepository {
  constructor(private readonly pool: pg.Pool) {}

  async listOnboardingMessages(teamId: string): Promise<OnboardingMessage[]> {
    const res = await this.pool.query(
      `
      SELECT id, step_order, delay_minutes, content, is_active
      FROM onboarding_messages
      WHERE team_id = $1
      ORDER BY step_order ASC
    `,
      [teamId]
    );

    return (res.rows as OnboardingMessageRow[]).map((row) => ({
      id: row.id,
      teamId,
      stepOrder: row.step_order,
      delayMinutes: row.delay_minutes,
      content: row.content,
      isActive: row.is_active
    }));
  }

  async getOnboardingMessage(teamId: string, id: number): Promise<OnboardingMessage | null> {
    const res = await this.pool.query(
      `
      SELECT id, step_order, delay_minutes, content, is_active
      FROM onboarding_messages
      WHERE team_id = $1 AND id = $2
      LIMIT 1
    `,
      [teamId, id]
    );

    if (res.rows.length === 0) return null;
    const row = res.rows[0] as OnboardingMessageRow;
    return {
      id: row.id,
      teamId,
      stepOrder: row.step_order,
      delayMinutes: row.delay_minutes,
      content: row.content,
      isActive: row.is_active
    };
  }

  async createOnboardingMessage(input: {
    teamId: string;
    stepOrder: number;
    delayMinutes: number;
    content: string;
    isActive?: boolean;
  }): Promise<number> {
    const res = await this.pool.query(
      `
      INSERT INTO onboarding_messages (
        team_id, step_order, delay_minutes, content, is_active
      )
      VALUES ($1,$2,$3,$4,$5)
      RETURNING id
    `,
      [input.teamId, input.stepOrder, input.delayMinutes, input.content, input.isActive !== false]
    );
    return Number(res.rows[0]?.id);
  }

  async updateOnboardingMessage(input: {
    id: number;
    teamId: string;
    stepOrder: number;
    delayMinutes: number;
    content: string;
    isActive: boolean;
  }): Promise<void> {
    await this.pool.query(
      `
      UPDATE onboarding_messages
      SET
        step_order = $1,
        delay_minutes = $2,
        content = $3,
        is_active = $4,
        updated_at = NOW()
      WHERE id = $5 AND team_id = $6
    `,
      [input.stepOrder, input.delayMinutes, input.content, input.isActive, input.id, input.teamId]
    );
  }

  async deleteOnboardingMessage(teamId: string, id: number): Promise<void> {
    await this.pool.query("DELETE FROM onboarding_messages WHERE team_id = $1 AND id = $2", [
      teamId,
      id
    ]);
  }

  async countActiveOnboardingMessages(teamId: string): Promise<number> {
    const res = await this.pool.query(
      `
      SELECT COUNT(*)::int AS count
      FROM onboarding_messages
      WHERE team_id = $1 AND is_active = TRUE
    `,
      [teamId]
    );
    return typeof res.rows[0]?.count === "number" ? res.rows[0].count : Number(res.rows[0]?.count ?? 0);
  }

  async scheduleDeliveriesForMember(
    teamId: string,
    userId: string,
    fromDate = new Date()
  ): Promise<number> {
    const messagesRes = await this.pool.query(
      `
      SELECT id, delay_minutes
      FROM onboarding_messages
      WHERE team_id = $1 AND is_active = TRUE
      ORDER BY step_order ASC
    `,
      [teamId]
    );

    const messages = messagesRes.rows as Array<{ id: number; delay_minutes: number }>;
    if (messages.length === 0) return 0;

    let created = 0;
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      for (const message of messages) {
        const scheduledFor = toIsoWithOffsetMinutes(fromDate, message.delay_minutes);
        const insertRes = await client.query(
          `
          INSERT INTO onboarding_deliveries (
            team_id,
            user_id,
            onboarding_message_id,
            scheduled_for,
            status,
            retry_count
          )
          VALUES ($1,$2,$3,$4,'scheduled',0)
          ON CONFLICT (team_id, user_id, onboarding_message_id) DO NOTHING
          RETURNING id
        `,
          [teamId, userId, message.id, scheduledFor]
        );
        if (insertRes.rows.length > 0) created += 1;
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    return created;
  }

  async listDueDeliveries(nowIso: string, limit = 100): Promise<DueDelivery[]> {
    const res = await this.pool.query(
      `
      SELECT
        d.id,
        d.team_id,
        d.user_id,
        d.onboarding_message_id,
        d.retry_count,
        m.content
      FROM onboarding_deliveries d
      JOIN onboarding_messages m ON m.id = d.onboarding_message_id
      WHERE d.status = 'scheduled'
        AND d.scheduled_for <= $1
      ORDER BY d.scheduled_for ASC
      LIMIT $2
    `,
      [nowIso, limit]
    );

    return res.rows.map((row) => ({
      id: Number(row.id),
      teamId: String(row.team_id),
      userId: String(row.user_id),
      onboardingMessageId: Number(row.onboarding_message_id),
      content: String(row.content),
      retryCount: Number(row.retry_count ?? 0)
    }));
  }

  async markDeliverySent(deliveryId: number, sentAtIso: string): Promise<void> {
    await this.pool.query(
      `
      UPDATE onboarding_deliveries
      SET
        status = 'sent',
        sent_at = $1,
        updated_at = NOW()
      WHERE id = $2
    `,
      [sentAtIso, deliveryId]
    );
  }

  async markDeliveryAttemptFailed(
    deliveryId: number,
    error: string,
    nextScheduleIso: string | null,
    nextRetryCount: number
  ): Promise<void> {
    if (nextScheduleIso) {
      await this.pool.query(
        `
        UPDATE onboarding_deliveries
        SET
          status = 'scheduled',
          scheduled_for = $1,
          retry_count = $2,
          last_error = $3,
          updated_at = NOW()
        WHERE id = $4
      `,
        [nextScheduleIso, nextRetryCount, error, deliveryId]
      );
      return;
    }

    await this.pool.query(
      `
      UPDATE onboarding_deliveries
      SET
        status = 'failed',
        retry_count = $1,
        last_error = $2,
        updated_at = NOW()
      WHERE id = $3
    `,
      [nextRetryCount, error, deliveryId]
    );
  }

  async listFailedDeliveries(teamId: string, limit = 100): Promise<FailedDelivery[]> {
    const res = await this.pool.query(
      `
      SELECT
        id,
        team_id,
        user_id,
        onboarding_message_id,
        status,
        retry_count,
        last_error,
        scheduled_for,
        updated_at
      FROM onboarding_deliveries
      WHERE team_id = $1
        AND status = 'failed'
      ORDER BY updated_at DESC
      LIMIT $2
    `,
      [teamId, limit]
    );

    return res.rows.map((row) => ({
      id: Number(row.id),
      teamId: String(row.team_id),
      userId: String(row.user_id),
      onboardingMessageId: Number(row.onboarding_message_id),
      status: String(row.status),
      retryCount: Number(row.retry_count ?? 0),
      lastError: typeof row.last_error === "string" ? row.last_error : null,
      scheduledFor: toIsoString(row.scheduled_for),
      updatedAt: toIsoString(row.updated_at)
    }));
  }

  async requeueFailedDelivery(
    teamId: string,
    deliveryId: number,
    scheduledForIso: string
  ): Promise<boolean> {
    const res = await this.pool.query(
      `
      UPDATE onboarding_deliveries
      SET
        status = 'scheduled',
        scheduled_for = $1,
        last_error = NULL,
        updated_at = NOW()
      WHERE id = $2
        AND team_id = $3
        AND status = 'failed'
    `,
      [scheduledForIso, deliveryId, teamId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async countFailedDeliveries(): Promise<number> {
    const res = await this.pool.query(
      "SELECT COUNT(*)::int AS count FROM onboarding_deliveries WHERE status = 'failed'"
    );
    return typeof res.rows[0]?.count === "number" ? res.rows[0].count : Number(res.rows[0]?.count ?? 0);
  }
}
