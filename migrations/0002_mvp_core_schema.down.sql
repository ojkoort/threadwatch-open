DROP INDEX IF EXISTS idx_onboarding_deliveries_team_user;
DROP INDEX IF EXISTS idx_onboarding_deliveries_due;
DROP INDEX IF EXISTS idx_onboarding_messages_team_active;
DROP INDEX IF EXISTS idx_replies_question_id;
DROP INDEX IF EXISTS idx_questions_thread;
DROP INDEX IF EXISTS idx_questions_channel_detected;
DROP INDEX IF EXISTS idx_questions_open_sla;

DROP TABLE IF EXISTS onboarding_deliveries;
DROP TABLE IF EXISTS onboarding_messages;
DROP TABLE IF EXISTS replies;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS channel_configs;
