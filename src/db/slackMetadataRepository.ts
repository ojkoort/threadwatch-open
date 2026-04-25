import pg from "pg";
import type {
  SlackConnectedChannel,
  SlackResolvedUserIdentity
} from "../services/slackApiService.js";

export class SlackMetadataRepository {
  constructor(private readonly pool: pg.Pool) {}

  async listChannels(teamId: string): Promise<SlackConnectedChannel[]> {
    const res = await this.pool.query(
      `
      SELECT channel_id, channel_name
      FROM slack_channel_cache
      WHERE team_id = $1
      ORDER BY channel_name ASC, channel_id ASC
    `,
      [teamId]
    );

    return res.rows
      .map((row) => ({
        channelId: typeof row.channel_id === "string" ? row.channel_id : "",
        channelName: typeof row.channel_name === "string" ? row.channel_name : ""
      }))
      .filter((row) => Boolean(row.channelId) && Boolean(row.channelName));
  }

  async upsertChannels(teamId: string, channels: SlackConnectedChannel[]): Promise<void> {
    const uniqueChannels = new Map<string, SlackConnectedChannel>();
    for (const channel of channels) {
      if (!channel.channelId || !channel.channelName) continue;
      uniqueChannels.set(channel.channelId, channel);
    }
    if (uniqueChannels.size === 0) return;

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      for (const channel of uniqueChannels.values()) {
        await client.query(
          `
          INSERT INTO slack_channel_cache (
            team_id,
            channel_id,
            channel_name
          )
          VALUES ($1,$2,$3)
          ON CONFLICT (team_id, channel_id) DO UPDATE SET
            channel_name = EXCLUDED.channel_name,
            updated_at = NOW()
        `,
          [teamId, channel.channelId, channel.channelName]
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async getUserIdentities(
    teamId: string,
    userIds: string[]
  ): Promise<Record<string, SlackResolvedUserIdentity>> {
    const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
    if (uniqueUserIds.length === 0) return {};

    const res = await this.pool.query(
      `
      SELECT user_id, display_name, secondary_label, email, user_name
      FROM slack_user_cache
      WHERE team_id = $1
        AND user_id = ANY($2::text[])
    `,
      [teamId, uniqueUserIds]
    );

    const identities: Record<string, SlackResolvedUserIdentity> = {};
    for (const row of res.rows) {
      if (typeof row.user_id !== "string") continue;
      identities[row.user_id] = {
        displayName: typeof row.display_name === "string" ? row.display_name : row.user_id,
        secondaryLabel: typeof row.secondary_label === "string" ? row.secondary_label : null,
        email: typeof row.email === "string" ? row.email : null,
        userName: typeof row.user_name === "string" ? row.user_name : null
      };
    }
    return identities;
  }

  async upsertUserIdentities(
    teamId: string,
    identities: Record<string, SlackResolvedUserIdentity>
  ): Promise<void> {
    const entries = Object.entries(identities).filter(([userId]) => Boolean(userId));
    if (entries.length === 0) return;

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      for (const [userId, identity] of entries) {
        await client.query(
          `
          INSERT INTO slack_user_cache (
            team_id,
            user_id,
            display_name,
            secondary_label,
            email,
            user_name
          )
          VALUES ($1,$2,$3,$4,$5,$6)
          ON CONFLICT (team_id, user_id) DO UPDATE SET
            display_name = EXCLUDED.display_name,
            secondary_label = EXCLUDED.secondary_label,
            email = EXCLUDED.email,
            user_name = EXCLUDED.user_name,
            updated_at = NOW()
        `,
          [
            teamId,
            userId,
            identity.displayName,
            identity.secondaryLabel,
            identity.email,
            identity.userName
          ]
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

