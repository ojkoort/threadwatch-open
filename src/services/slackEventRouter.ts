import { env } from "../config/env.js";
import { ConfigRepository } from "../db/configRepository.js";
import { MessageActivityRepository } from "../db/messageActivityRepository.js";
import { OnboardingRepository } from "../db/onboardingRepository.js";
import { getPool } from "../db/pgPool.js";
import { QuestionRepository } from "../db/questionRepository.js";
import { isLikelyQuestion } from "./questionDetectionService.js";

type SlackEventPayload = {
  event_id?: string;
  team_id?: string;
  event?: {
    type?: string;
    subtype?: string;
    channel_type?: string;
    channel?: string;
    user?: string | { id?: string };
    text?: string;
    ts?: string;
    thread_ts?: string;
    reaction?: string;
    event_ts?: string;
    item?: {
      type?: string;
      channel?: string;
      ts?: string;
    };
  };
};

type NormalizedEvent =
  | {
      kind: "channel_message";
      teamId?: string;
      channelId?: string;
      userId?: string;
      ts?: string;
      text?: string;
    }
  | {
      kind: "thread_reply";
      teamId?: string;
      channelId?: string;
      userId?: string;
      ts?: string;
      threadTs?: string;
      text?: string;
    }
  | {
      kind: "member_joined_channel";
      teamId?: string;
      channelId?: string;
      userId?: string;
    }
  | {
      kind: "team_join";
      teamId?: string;
      userId?: string;
    }
  | {
      kind: "answer_reaction";
      teamId?: string;
      channelId?: string;
      userId?: string;
      reaction?: string;
      itemTs?: string;
      eventTs?: string;
    };

const toSlackPayload = (payload: Record<string, unknown>): SlackEventPayload => {
  return payload as SlackEventPayload;
};

const pool = getPool();
const questionRepository = new QuestionRepository(pool);
const configRepository = new ConfigRepository(pool);
const onboardingRepository = new OnboardingRepository(pool);
const messageActivityRepository = new MessageActivityRepository(pool);

const normalizeEvent = (payload: SlackEventPayload): NormalizedEvent | null => {
  const event = payload.event;
  if (!event?.type) return null;
  const eventUserId = typeof event.user === "string" ? event.user : undefined;

  if (event.type === "message") {
    if (event.subtype) return null;

    const isThreadReply = Boolean(event.thread_ts && event.thread_ts !== event.ts);
    if (isThreadReply) {
      return {
        kind: "thread_reply",
        teamId: payload.team_id,
        channelId: event.channel,
        userId: eventUserId,
        ts: event.ts,
        threadTs: event.thread_ts,
        text: event.text
      };
    }

    if (event.channel_type === "channel") {
      return {
        kind: "channel_message",
        teamId: payload.team_id,
        channelId: event.channel,
        userId: eventUserId,
        ts: event.ts,
        text: event.text
      };
    }

    return null;
  }

  if (event.type === "member_joined_channel") {
    return {
      kind: "member_joined_channel",
      teamId: payload.team_id,
      channelId: event.channel,
      userId: eventUserId
    };
  }

  if (event.type === "team_join") {
    const joinedUserId =
      typeof event.user === "string"
        ? event.user
        : event.user && typeof event.user.id === "string"
          ? event.user.id
          : undefined;

    return {
      kind: "team_join",
      teamId: payload.team_id,
      userId: joinedUserId
    };
  }

  if (event.type === "reaction_added") {
    if (event.item?.type !== "message") {
      return null;
    }
    return {
      kind: "answer_reaction",
      teamId: payload.team_id,
      channelId: event.item.channel,
      userId: eventUserId,
      reaction: event.reaction,
      itemTs: event.item.ts,
      eventTs: event.event_ts
    };
  }

  return null;
};

const ANSWER_REACTIONS = new Set(["white_check_mark", "heavy_check_mark"]);

export const routeSlackEvent = async (payload: Record<string, unknown>): Promise<void> => {
  const slackPayload = toSlackPayload(payload);
  const normalized = normalizeEvent(slackPayload);
  if (!normalized) {
    console.log("[slack.events] unsupported_event", {
      eventId: slackPayload.event_id,
      eventType: slackPayload.event?.type,
      eventSubtype: slackPayload.event?.subtype
    });
    return;
  }

  if (normalized.kind === "channel_message") {
    if (
      !normalized.teamId ||
      !normalized.channelId ||
      !normalized.userId ||
      !normalized.ts ||
      !normalized.text
    ) {
      console.log("[slack.events] skipped_channel_message_missing_fields", {
        eventId: slackPayload.event_id
      });
      return;
    }

    await messageActivityRepository.recordMessage({
      teamId: normalized.teamId,
      channelId: normalized.channelId,
      messageTs: normalized.ts,
      threadTs: normalized.ts,
      authorUserId: normalized.userId,
      messageText: normalized.text
    });

    if (!isLikelyQuestion(normalized.text)) {
      console.log("[slack.events] question_not_detected", {
        eventId: slackPayload.event_id,
        teamId: normalized.teamId,
        channelId: normalized.channelId
      });
      return;
    }

    const persisted = await questionRepository.saveDetectedQuestion({
      teamId: normalized.teamId,
      channelId: normalized.channelId,
      messageTs: normalized.ts,
      threadTs: normalized.ts,
      authorUserId: normalized.userId,
      messageText: normalized.text
    });

    console.log("[slack.events] question_detection_persisted", {
      eventId: slackPayload.event_id,
      teamId: normalized.teamId,
      channelId: normalized.channelId,
      saved: persisted.saved,
      reason: persisted.reason
    });
    return;
  }

  if (normalized.kind === "thread_reply") {
    if (
      !normalized.teamId ||
      !normalized.channelId ||
      !normalized.userId ||
      !normalized.ts ||
      !normalized.threadTs ||
      !normalized.text
    ) {
      console.log("[slack.events] skipped_thread_reply_missing_fields", {
        eventId: slackPayload.event_id
      });
      return;
    }

    await messageActivityRepository.recordMessage({
      teamId: normalized.teamId,
      channelId: normalized.channelId,
      messageTs: normalized.ts,
      threadTs: normalized.threadTs,
      authorUserId: normalized.userId,
      messageText: normalized.text
    });

    const result = await questionRepository.saveThreadReplyAndMarkAnswered({
      teamId: normalized.teamId,
      channelId: normalized.channelId,
      messageTs: normalized.ts,
      threadTs: normalized.threadTs,
      replierUserId: normalized.userId,
      messageText: normalized.text
    });

    console.log("[slack.events] thread_reply_processed", {
      eventId: slackPayload.event_id,
      teamId: normalized.teamId,
      channelId: normalized.channelId,
      saved: result.saved,
      reason: result.reason
    });
    return;
  }

  if (normalized.kind === "answer_reaction") {
    if (
      !normalized.teamId ||
      !normalized.channelId ||
      !normalized.userId ||
      !normalized.reaction ||
      !normalized.itemTs
    ) {
      console.log("[slack.events] skipped_reaction_missing_fields", {
        eventId: slackPayload.event_id
      });
      return;
    }

    if (!ANSWER_REACTIONS.has(normalized.reaction)) {
      console.log("[slack.events] ignored_reaction", {
        eventId: slackPayload.event_id,
        reaction: normalized.reaction
      });
      return;
    }

    const syntheticMessageTs = `reaction:${
      normalized.eventTs ?? normalized.itemTs
    }:${normalized.reaction}:${normalized.userId}`;

    const result = await questionRepository.saveThreadReplyAndMarkAnswered({
      teamId: normalized.teamId,
      channelId: normalized.channelId,
      messageTs: syntheticMessageTs,
      threadTs: normalized.itemTs,
      replierUserId: normalized.userId,
      messageText: `:${normalized.reaction}:`
    });

    console.log("[slack.events] reaction_answer_processed", {
      eventId: slackPayload.event_id,
      teamId: normalized.teamId,
      channelId: normalized.channelId,
      saved: result.saved,
      reason: result.reason,
      reaction: normalized.reaction
    });
    return;
  }

  if (
    normalized.kind === "member_joined_channel" ||
    normalized.kind === "team_join"
  ) {
    if (!normalized.teamId || !normalized.userId) {
      console.log("[slack.events] skipped_member_join_missing_fields", {
        eventId: slackPayload.event_id
      });
      return;
    }

    const workspaceConfig = await configRepository.getWorkspaceConfig(normalized.teamId);
    if (!workspaceConfig.onboardingEnabled) {
      console.log("[slack.events] onboarding_disabled_for_workspace", {
        eventId: slackPayload.event_id,
        teamId: normalized.teamId
      });
      return;
    }

    const created = await onboardingRepository.scheduleDeliveriesForMember(
      normalized.teamId,
      normalized.userId
    );
    console.log("[slack.events] onboarding_deliveries_scheduled", {
      eventId: slackPayload.event_id,
      teamId: normalized.teamId,
      userId: normalized.userId,
      created
    });
    return;
  }

  const exhaustive: never = normalized;
  console.log("[slack.events] unreachable_event_variant", {
    eventId: slackPayload.event_id,
    value: exhaustive
  });
};
