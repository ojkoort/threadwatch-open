import pg from "pg";

export type ChannelConfig = {
  teamId: string;
  channelId: string;
  monitoringEnabled: boolean;
  slaMinutes: number;
  escalationMinutes: number;
  escalationUserId: string | null;
};

export type WorkspaceConfig = {
  teamId: string;
  onboardingEnabled: boolean;
  adminUserId: string | null;
};

export class ConfigRepository {
  constructor(private readonly pool: pg.Pool) {}

  async getChannelConfig(teamId: string, channelId: string): Promise<ChannelConfig> {
    const res = await this.pool.query(
      `
      SELECT monitoring_enabled, sla_minutes, escalation_minutes, escalation_user_id
      FROM channel_configs
      WHERE team_id = $1 AND channel_id = $2
      LIMIT 1
    `,
      [teamId, channelId]
    );
    const row = res.rows.length > 0 ? res.rows[0] : undefined;

    return {
      teamId,
      channelId,
      monitoringEnabled:
        typeof row?.monitoring_enabled === "boolean" ? row.monitoring_enabled : true,
      slaMinutes: typeof row?.sla_minutes === "number" ? row.sla_minutes : 60,
      escalationMinutes:
        typeof row?.escalation_minutes === "number" ? row.escalation_minutes : 120,
      escalationUserId: typeof row?.escalation_user_id === "string" ? row.escalation_user_id : null
    };
  }

  async upsertChannelConfig(config: ChannelConfig): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO channel_configs (
        team_id,
        channel_id,
        monitoring_enabled,
        sla_minutes,
        escalation_minutes,
        escalation_user_id
      )
      VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (team_id, channel_id) DO UPDATE SET
        monitoring_enabled = EXCLUDED.monitoring_enabled,
        sla_minutes = EXCLUDED.sla_minutes,
        escalation_minutes = EXCLUDED.escalation_minutes,
        escalation_user_id = EXCLUDED.escalation_user_id,
        updated_at = NOW()
    `,
      [
        config.teamId,
        config.channelId,
        config.monitoringEnabled,
        config.slaMinutes,
        config.escalationMinutes,
        config.escalationUserId
      ]
    );
  }

  async getWorkspaceConfig(teamId: string): Promise<WorkspaceConfig> {
    const res = await this.pool.query(
      `
      SELECT onboarding_enabled, admin_user_id
      FROM workspace_configs
      WHERE team_id = $1
      LIMIT 1
    `,
      [teamId]
    );
    const row = res.rows.length > 0 ? res.rows[0] : undefined;

    return {
      teamId,
      onboardingEnabled:
        typeof row?.onboarding_enabled === "boolean" ? row.onboarding_enabled : true,
      adminUserId: typeof row?.admin_user_id === "string" ? row.admin_user_id : null
    };
  }

  async workspaceExists(teamId: string): Promise<boolean> {
    const res = await this.pool.query(
      "SELECT 1 AS ok FROM workspaces WHERE team_id = $1 LIMIT 1",
      [teamId]
    );
    return res.rows.length > 0;
  }

  async upsertWorkspaceConfig(config: WorkspaceConfig): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO workspace_configs (
        team_id,
        onboarding_enabled,
        admin_user_id
      )
      VALUES ($1,$2,$3)
      ON CONFLICT (team_id) DO UPDATE SET
        onboarding_enabled = EXCLUDED.onboarding_enabled,
        admin_user_id = EXCLUDED.admin_user_id,
        updated_at = NOW()
    `,
      [config.teamId, config.onboardingEnabled, config.adminUserId]
    );
  }
}
