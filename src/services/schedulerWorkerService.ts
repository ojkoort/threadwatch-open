import { env } from "../config/env.js";
import { getPool } from "../db/pgPool.js";
import { OnboardingRepository } from "../db/onboardingRepository.js";
import { QuestionRepository } from "../db/questionRepository.js";
import { WorkerMetricsRepository } from "../db/workerMetricsRepository.js";
import { WorkspaceRepository } from "../db/workspaceRepository.js";
import { SlackApiService } from "./slackApiService.js";

const RETRY_DELAY_MINUTES = 5;
const MAX_DELIVERY_RETRIES = 3;

const toIsoWithOffsetMinutes = (baseDate: Date, offsetMinutes: number): string => {
  return new Date(baseDate.getTime() + offsetMinutes * 60_000).toISOString();
};

export class SchedulerWorkerService {
  private readonly questionRepository: QuestionRepository;
  private readonly workspaceRepository: WorkspaceRepository;
  private readonly onboardingRepository: OnboardingRepository;
  private readonly workerMetricsRepository: WorkerMetricsRepository;
  private readonly slackApiService: SlackApiService;

  constructor() {
    const pool = getPool();
    this.questionRepository = new QuestionRepository(pool);
    this.workspaceRepository = new WorkspaceRepository(pool, env.encryptionKeyBase64);
    this.onboardingRepository = new OnboardingRepository(pool);
    this.workerMetricsRepository = new WorkerMetricsRepository(pool);
    this.slackApiService = new SlackApiService(this.workspaceRepository);
  }

  async runCycle(): Promise<void> {
    const now = new Date();
    const nowIso = now.toISOString();
    const stats = {
      nudgesSent: 0,
      escalationsSent: 0,
      deliveriesSent: 0,
      deliveriesFailed: 0
    };
    await this.workerMetricsRepository.recordCycleStart(nowIso);

    try {
      const breaches = await this.questionRepository.listSlaBreaches(nowIso);
      console.log("[worker] sla_breach_scan", { at: nowIso, count: breaches.length });

      const dueNudges = await this.questionRepository.listDueNudges(nowIso);
      for (const question of dueNudges) {
        try {
          await this.slackApiService.postThreadMessage(
            question.team_id,
            question.channel_id,
            question.thread_ts,
            "Friendly nudge: this question is still unanswered. Can someone help?"
          );
          await this.questionRepository.markNudged(question.id, nowIso);
          stats.nudgesSent += 1;
          console.log("[worker] nudge_sent", {
            questionId: question.id,
            teamId: question.team_id,
            channelId: question.channel_id
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "unknown";
          console.error("[worker] nudge_failed", { questionId: question.id, message });
        }
      }

      const dueEscalations = await this.questionRepository.listDueEscalations(nowIso);
      for (const question of dueEscalations) {
        if (!question.escalation_user_id) {
          console.log("[worker] escalation_skipped_no_user", { questionId: question.id });
          continue;
        }

        try {
          await this.slackApiService.sendDirectMessage(
            question.team_id,
            question.escalation_user_id,
            `Escalation: unanswered question in channel ${question.channel_id}. Thread ts: ${question.thread_ts}`
          );
          await this.questionRepository.markEscalated(question.id, nowIso);
          stats.escalationsSent += 1;
          console.log("[worker] escalation_sent", {
            questionId: question.id,
            escalationUserId: question.escalation_user_id
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "unknown";
          console.error("[worker] escalation_failed", {
            questionId: question.id,
            escalationUserId: question.escalation_user_id,
            message
          });
        }
      }

      const dueDeliveries = await this.onboardingRepository.listDueDeliveries(nowIso, 100);
      console.log("[worker] onboarding_delivery_scan", { at: nowIso, count: dueDeliveries.length });

      for (const delivery of dueDeliveries) {
        try {
          await this.slackApiService.sendDirectMessage(
            delivery.teamId,
            delivery.userId,
            delivery.content
          );
          await this.onboardingRepository.markDeliverySent(delivery.id, nowIso);
          stats.deliveriesSent += 1;
          console.log("[worker] onboarding_delivery_sent", {
            deliveryId: delivery.id,
            teamId: delivery.teamId,
            userId: delivery.userId
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "unknown";
          const nextRetry = delivery.retryCount + 1;
          const nextSchedule =
            nextRetry <= MAX_DELIVERY_RETRIES
              ? toIsoWithOffsetMinutes(now, RETRY_DELAY_MINUTES)
              : null;
          await this.onboardingRepository.markDeliveryAttemptFailed(
            delivery.id,
            message,
            nextSchedule,
            nextRetry
          );
          stats.deliveriesFailed += 1;
          console.error("[worker] onboarding_delivery_failed", {
            deliveryId: delivery.id,
            nextRetry,
            rescheduled: Boolean(nextSchedule),
            message
          });
        }
      }

      const failedDeliveryCount = await this.onboardingRepository.countFailedDeliveries();
      if (failedDeliveryCount >= env.onboardingFailureAlertThreshold) {
        console.error("[worker.alert] failed_deliveries_threshold_exceeded", {
          threshold: env.onboardingFailureAlertThreshold,
          failedDeliveryCount
        });
      }

      await this.workerMetricsRepository.recordCycleEnd({
        completedAtIso: new Date().toISOString(),
        success: true,
        error: null,
        nudgesSent: stats.nudgesSent,
        escalationsSent: stats.escalationsSent,
        deliveriesSent: stats.deliveriesSent,
        deliveriesFailed: stats.deliveriesFailed
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown";
      await this.workerMetricsRepository.recordCycleEnd({
        completedAtIso: new Date().toISOString(),
        success: false,
        error: message,
        nudgesSent: stats.nudgesSent,
        escalationsSent: stats.escalationsSent,
        deliveriesSent: stats.deliveriesSent,
        deliveriesFailed: stats.deliveriesFailed
      });
      throw error;
    }
  }
}
