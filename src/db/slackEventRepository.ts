import pg from "pg";

export class SlackEventRepository {
  constructor(private readonly pool: pg.Pool) {}

  async registerEvent(
    eventId: string,
    teamId: string | null,
    eventType: string | null
  ): Promise<{ duplicate: boolean }> {
    const res = await this.pool.query(
      `
      INSERT INTO processed_slack_events (event_id, team_id, event_type)
      VALUES ($1,$2,$3)
      ON CONFLICT (event_id) DO NOTHING
      RETURNING event_id
    `,
      [eventId, teamId, eventType]
    );
    return { duplicate: res.rows.length === 0 };
  }
}

