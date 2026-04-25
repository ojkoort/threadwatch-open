import dotenv from "dotenv";
import { getPool } from "../src/db/pgPool.js";
import { QuestionRepository } from "../src/db/questionRepository.js";

dotenv.config();

const repository = new QuestionRepository(getPool());
const nowIso = new Date().toISOString();
const breaches = await repository.listSlaBreaches(nowIso);

console.log("[sla] breach_scan", {
  at: nowIso,
  count: breaches.length,
  questionIds: breaches.map((b) => b.id)
});
