import pg from "pg";

export type WorkerMetrics = {
  lastStartedAt: string | null;
  lastCompletedAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  cyclesTotal: number;
  cyclesFailed: number;
  nudgesSent: number;
  escalationsSent: number;
  deliveriesSent: number;
  deliveriesFailed: number;
};

const toIsoString = (value: unknown): string | null => {
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : null;
};

export class WorkerMetricsRepository {
  constructor(private readonly pool: pg.Pool) {}

  async recordCycleStart(startedAtIso: string): Promise<void> {
    await this.pool.query(
      `
      UPDATE worker_metrics
      SET
        last_started_at = $1,
        cycles_total = cycles_total + 1,
        updated_at = NOW()
      WHERE id = 1
    `,
      [startedAtIso]
    );
  }

  async recordCycleEnd(input: {
    completedAtIso: string;
    success: boolean;
    error: string | null;
    nudgesSent: number;
    escalationsSent: number;
    deliveriesSent: number;
    deliveriesFailed: number;
  }): Promise<void> {
    await this.pool.query(
      `
      UPDATE worker_metrics
      SET
        last_completed_at = $1,
        last_success_at = CASE WHEN $2 = TRUE THEN $1 ELSE last_success_at END,
        last_error = $3,
        cycles_failed = cycles_failed + CASE WHEN $2 = TRUE THEN 0 ELSE 1 END,
        nudges_sent = nudges_sent + $4,
        escalations_sent = escalations_sent + $5,
        deliveries_sent = deliveries_sent + $6,
        deliveries_failed = deliveries_failed + $7,
        updated_at = NOW()
      WHERE id = 1
    `,
      [
        input.completedAtIso,
        input.success,
        input.error,
        input.nudgesSent,
        input.escalationsSent,
        input.deliveriesSent,
        input.deliveriesFailed
      ]
    );
  }

  async getMetrics(): Promise<WorkerMetrics> {
    const res = await this.pool.query(
      `
      SELECT
        last_started_at,
        last_completed_at,
        last_success_at,
        last_error,
        cycles_total,
        cycles_failed,
        nudges_sent,
        escalations_sent,
        deliveries_sent,
        deliveries_failed
      FROM worker_metrics
      WHERE id = 1
    `
    );

    if (res.rows.length === 0) {
      return {
        lastStartedAt: null,
        lastCompletedAt: null,
        lastSuccessAt: null,
        lastError: null,
        cyclesTotal: 0,
        cyclesFailed: 0,
        nudgesSent: 0,
        escalationsSent: 0,
        deliveriesSent: 0,
        deliveriesFailed: 0
      };
    }

    const row = res.rows[0];
    return {
      lastStartedAt: toIsoString(row.last_started_at),
      lastCompletedAt: toIsoString(row.last_completed_at),
      lastSuccessAt: toIsoString(row.last_success_at),
      lastError: typeof row.last_error === "string" ? row.last_error : null,
      cyclesTotal: Number(row.cycles_total ?? 0),
      cyclesFailed: Number(row.cycles_failed ?? 0),
      nudgesSent: Number(row.nudges_sent ?? 0),
      escalationsSent: Number(row.escalations_sent ?? 0),
      deliveriesSent: Number(row.deliveries_sent ?? 0),
      deliveriesFailed: Number(row.deliveries_failed ?? 0)
    };
  }
}

