import pg from "pg";
import { decryptString, encryptString } from "../utils/crypto.js";

export type WorkspaceInstallation = {
  teamId: string;
  teamName: string;
  enterpriseId: string | null;
  enterpriseName: string | null;
  botUserId: string;
  scope: string | null;
  botAccessToken: string;
  installedByUserId: string | null;
  appId: string | null;
  authedUserId: string | null;
  rawInstallationJson: string;
};

export type WorkspaceSummary = {
  teamId: string;
  teamName: string;
  scope: string | null;
  installedByUserId: string | null;
};

export class WorkspaceRepository {
  constructor(
    private readonly pool: pg.Pool,
    private readonly encryptionKeyBase64: string
  ) {}

  async upsertWorkspace(installation: WorkspaceInstallation): Promise<void> {
    const encryptedToken = encryptString(
      installation.botAccessToken,
      this.encryptionKeyBase64
    );

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      await client.query(
        `
        INSERT INTO workspaces (
          team_id,
          team_name,
          enterprise_id,
          enterprise_name,
          bot_user_id,
          scope,
          bot_access_token_encrypted,
          installed_by_user_id,
          app_id,
          authed_user_id,
          raw_installation_json
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT (team_id) DO UPDATE SET
          team_name = EXCLUDED.team_name,
          enterprise_id = EXCLUDED.enterprise_id,
          enterprise_name = EXCLUDED.enterprise_name,
          bot_user_id = EXCLUDED.bot_user_id,
          scope = EXCLUDED.scope,
          bot_access_token_encrypted = EXCLUDED.bot_access_token_encrypted,
          installed_by_user_id = EXCLUDED.installed_by_user_id,
          app_id = EXCLUDED.app_id,
          authed_user_id = EXCLUDED.authed_user_id,
          raw_installation_json = EXCLUDED.raw_installation_json,
          updated_at = NOW()
      `,
        [
          installation.teamId,
          installation.teamName,
          installation.enterpriseId,
          installation.enterpriseName,
          installation.botUserId,
          installation.scope,
          encryptedToken,
          installation.installedByUserId,
          installation.appId,
          installation.authedUserId,
          installation.rawInstallationJson
        ]
      );

      await client.query(
        `
        INSERT INTO workspace_configs (team_id, onboarding_enabled, admin_user_id)
        VALUES ($1, TRUE, $2)
        ON CONFLICT (team_id) DO UPDATE SET
          admin_user_id = COALESCE(EXCLUDED.admin_user_id, workspace_configs.admin_user_id),
          updated_at = NOW()
      `,
        [installation.teamId, installation.installedByUserId]
      );

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async getBotToken(teamId: string): Promise<string | null> {
    const res = await this.pool.query(
      `
      SELECT bot_access_token_encrypted
      FROM workspaces
      WHERE team_id = $1
      LIMIT 1
    `,
      [teamId]
    );

    if (res.rows.length === 0) return null;
    const encrypted = res.rows[0]?.bot_access_token_encrypted;
    if (typeof encrypted !== "string" || !encrypted) return null;
    return decryptString(encrypted, this.encryptionKeyBase64);
  }

  async getInstalledByUserId(teamId: string): Promise<string | null> {
    const res = await this.pool.query(
      `
      SELECT installed_by_user_id
      FROM workspaces
      WHERE team_id = $1
      LIMIT 1
    `,
      [teamId]
    );
    const value = res.rows.length > 0 ? res.rows[0]?.installed_by_user_id : null;
    return typeof value === "string" ? value : null;
  }

  async workspaceExists(teamId: string): Promise<boolean> {
    const res = await this.pool.query(
      "SELECT 1 AS ok FROM workspaces WHERE team_id = $1 LIMIT 1",
      [teamId]
    );
    return res.rows.length > 0;
  }

  async listWorkspaces(): Promise<WorkspaceSummary[]> {
    const res = await this.pool.query(
      `
      SELECT team_id, team_name, scope, installed_by_user_id
      FROM workspaces
      ORDER BY team_name ASC
    `
    );

    return res.rows
      .map((row) => ({
        teamId: typeof row.team_id === "string" ? row.team_id : "",
        teamName: typeof row.team_name === "string" ? row.team_name : "",
        scope: typeof row.scope === "string" ? row.scope : null,
        installedByUserId:
          typeof row.installed_by_user_id === "string" ? row.installed_by_user_id : null
      }))
      .filter((row) => Boolean(row.teamId) && Boolean(row.teamName));
  }
}
