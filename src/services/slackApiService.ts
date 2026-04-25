import { WorkspaceRepository } from "../db/workspaceRepository.js";
import { SlackMetadataRepository } from "../db/slackMetadataRepository.js";

type SlackApiSuccess<T> = { ok: true } & T;
type SlackApiFailure = { ok: false; error: string };
type SlackUserPayload = {
  user?: {
    id?: string;
    name?: string;
    real_name?: string;
    profile?: {
      display_name?: string;
      real_name?: string;
      email?: string;
    };
  };
};
type SlackConversationListPayload = {
  channels?: Array<{
    id?: string;
    name?: string;
    name_normalized?: string;
    is_member?: boolean;
  }>;
  response_metadata?: {
    next_cursor?: string;
  };
};
type SlackConversationInfoPayload = {
  channel?: {
    id?: string;
    name?: string;
    name_normalized?: string;
  };
};

export type SlackResolvedUserIdentity = {
  displayName: string;
  secondaryLabel: string | null;
  email: string | null;
  userName: string | null;
};

export type SlackConnectedChannel = {
  channelId: string;
  channelName: string;
};

export class SlackApiService {
  constructor(
    private readonly workspaceRepository: WorkspaceRepository,
    private readonly metadataRepository?: SlackMetadataRepository
  ) {}

  private async getBotToken(teamId: string): Promise<string> {
    const token = await this.workspaceRepository.getBotToken(teamId);
    if (!token) {
      throw new Error(`No bot token found for team ${teamId}`);
    }
    return token;
  }

  private async slackPost<T extends Record<string, unknown>>(
    teamId: string,
    endpoint: string,
    body: Record<string, unknown>
  ): Promise<SlackApiSuccess<T>> {
    const token = await this.getBotToken(teamId);

    const response = await fetch(`https://slack.com/api/${endpoint}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=utf-8"
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      throw new Error(`Slack API ${endpoint} HTTP ${response.status}`);
    }

    const payload = (await response.json()) as SlackApiSuccess<T> | SlackApiFailure;
    if (!payload.ok) {
      throw new Error(`Slack API ${endpoint} failed: ${payload.error}`);
    }

    return payload;
  }

  private async slackGet<T extends Record<string, unknown>>(
    teamId: string,
    endpoint: string,
    params: Record<string, string>
  ): Promise<SlackApiSuccess<T>> {
    const token = await this.getBotToken(teamId);
    const search = new URLSearchParams(params);
    const response = await fetch(`https://slack.com/api/${endpoint}?${search.toString()}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error(`Slack API ${endpoint} HTTP ${response.status}`);
    }

    const payload = (await response.json()) as SlackApiSuccess<T> | SlackApiFailure;
    if (!payload.ok) {
      throw new Error(`Slack API ${endpoint} failed: ${payload.error}`);
    }

    return payload;
  }

  async postThreadMessage(
    teamId: string,
    channelId: string,
    threadTs: string,
    text: string
  ): Promise<void> {
    await this.slackPost(teamId, "chat.postMessage", {
      channel: channelId,
      thread_ts: threadTs,
      text
    });
  }

  async sendDirectMessage(teamId: string, userId: string, text: string): Promise<void> {
    const openRes = await this.slackPost<{ channel: { id: string } }>(
      teamId,
      "conversations.open",
      { users: userId }
    );

    await this.slackPost(teamId, "chat.postMessage", {
      channel: openRes.channel.id,
      text
    });
  }

  async resolveUserIdentities(
    teamId: string,
    userIds: string[]
  ): Promise<Record<string, SlackResolvedUserIdentity>> {
    const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
    const out: Record<string, SlackResolvedUserIdentity> = {};

    for (const userId of uniqueUserIds) {
      try {
        const payload = await this.slackGet<SlackUserPayload>(teamId, "users.info", {
          user: userId
        });
        const displayName =
          firstNonEmpty(
            payload.user?.profile?.display_name,
            payload.user?.profile?.real_name,
            payload.user?.real_name,
            payload.user?.name,
            userId
          ) ?? userId;
        const userName = firstNonEmpty(payload.user?.name);
        const email = firstNonEmpty(payload.user?.profile?.email);
        const secondaryLabel = email ?? (userName ? `@${userName}` : null);

        out[userId] = {
          displayName,
          secondaryLabel,
          email,
          userName
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "unknown";
        console.warn("[dashboard] user_name_lookup_failed", { teamId, userId, message });
        out[userId] = {
          displayName: userId,
          secondaryLabel: null,
          email: null,
          userName: null
        };
      }
    }

    void this.metadataRepository?.upsertUserIdentities(teamId, out).catch((error) => {
      const message = error instanceof Error ? error.message : "unknown";
      console.warn("[dashboard] user_identity_cache_upsert_failed", { teamId, message });
    });
    return out;
  }

  async listConnectedChannels(
    teamId: string,
    types: Array<"public_channel" | "private_channel"> = [
      "public_channel",
      "private_channel"
    ]
  ): Promise<SlackConnectedChannel[]> {
    const channels = new Map<string, SlackConnectedChannel>();
    for (const type of types) {
      try {
        await this.collectConnectedChannelsByType(teamId, type, channels);
      } catch (error) {
        const message = error instanceof Error ? error.message : "unknown";
        console.warn("[dashboard] connected_channels_lookup_type_failed", { teamId, type, message });
      }
    }
    const resolvedChannels = Array.from(channels.values()).sort((a, b) =>
      a.channelName.localeCompare(b.channelName)
    );
    void this.metadataRepository?.upsertChannels(teamId, resolvedChannels).catch((error) => {
      const message = error instanceof Error ? error.message : "unknown";
      console.warn("[dashboard] channel_cache_upsert_failed", { teamId, message });
    });
    return resolvedChannels;
  }

  async resolveChannelNames(
    teamId: string,
    channelIds: string[]
  ): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    const uniqueChannelIds = Array.from(new Set(channelIds.filter(Boolean)));

    for (const channelId of uniqueChannelIds) {
      try {
        const payload = await this.slackGet<SlackConversationInfoPayload>(
          teamId,
          "conversations.info",
          { channel: channelId }
        );
        out[channelId] =
          firstNonEmpty(payload.channel?.name, payload.channel?.name_normalized, channelId) ??
          channelId;
      } catch {
        out[channelId] = channelId;
      }
    }

    void this.metadataRepository?.upsertChannels(
      teamId,
      uniqueChannelIds.map((channelId) => ({
        channelId,
        channelName: out[channelId] ?? channelId
      }))
    ).catch((error) => {
      const message = error instanceof Error ? error.message : "unknown";
      console.warn("[dashboard] channel_cache_upsert_failed", { teamId, message });
    });

    return out;
  }

  private async collectConnectedChannelsByType(
    teamId: string,
    type: "public_channel" | "private_channel",
    channels: Map<string, SlackConnectedChannel>
  ): Promise<void> {
    let cursor = "";
    let page = 0;
    const MAX_PAGES = 10;

    while (page < MAX_PAGES) {
      const payload = await this.slackGet<SlackConversationListPayload>(
        teamId,
        "conversations.list",
        {
          types: type,
          limit: "200",
          exclude_archived: "true",
          ...(cursor ? { cursor } : {})
        }
      );

      for (const channel of payload.channels ?? []) {
        if (!channel.id || !channel.is_member) {
          continue;
        }

        channels.set(channel.id, {
          channelId: channel.id,
          channelName:
            firstNonEmpty(channel.name, channel.name_normalized, channel.id) ?? channel.id
        });
      }

      cursor = payload.response_metadata?.next_cursor?.trim() ?? "";
      if (!cursor) {
        break;
      }
      page += 1;
    }
  }
}

const firstNonEmpty = (...values: Array<string | undefined>): string | null => {
  for (const value of values) {
    if (value && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
};
