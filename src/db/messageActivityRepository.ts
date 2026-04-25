import pg from "pg";

type RecordMessageInput = {
  teamId: string;
  channelId: string;
  messageTs: string;
  threadTs: string;
  authorUserId: string;
  messageText: string;
};

export class MessageActivityRepository {
  constructor(private readonly pool: pg.Pool) {}

  async recordMessage(input: RecordMessageInput): Promise<void> {
    await this.pool.query(
      `
      INSERT INTO observed_channel_messages (
        team_id,
        channel_id,
        message_ts,
        thread_ts,
        author_user_id,
        message_text
      )
      VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (team_id, channel_id, message_ts) DO NOTHING
    `,
      [
        input.teamId,
        input.channelId,
        input.messageTs,
        input.threadTs,
        input.authorUserId,
        input.messageText
      ]
    );
  }
}

