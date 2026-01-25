import { injectable, inject } from 'inversify';
import { v4 as uuidv4 } from 'uuid';
import { types as CassandraTypes } from 'cassandra-driver';
import { TYPES } from '@shared/types';
import { ScyllaClient } from '@infrastructure/database/scylla/ScyllaClient';
import { IMessageRepository } from '@domain/repositories';
import { Message, MessageEditHistory, MessageRead, MessageContentType } from '@domain/entities';

@injectable()
export class MessageRepository implements IMessageRepository {
  constructor(
    @inject(TYPES.ScyllaClient) private db: ScyllaClient
  ) {}

  async create(message: Omit<Message, 'createdAt'>): Promise<Message> {
    const createdAt = new Date();
    const client = this.db.getClient();

    // Insert into messages table (partitioned by room_id)
    const messagesQuery = `
      INSERT INTO messages (room_id, created_at, message_id, sender_id, content, content_type, is_edited, edited_at, reply_to_message_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    // Insert into messages_by_id table (for quick lookups)
    const byIdQuery = `
      INSERT INTO messages_by_id (message_id, room_id, sender_id, content, content_type, is_edited, edited_at, created_at, reply_to_message_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      CassandraTypes.Uuid.fromString(message.roomId),
      createdAt,
      CassandraTypes.Uuid.fromString(message.id),
      CassandraTypes.Uuid.fromString(message.senderId),
      message.content,
      message.contentType,
      false,
      null,
      message.replyToMessageId ? CassandraTypes.Uuid.fromString(message.replyToMessageId) : null,
    ];

    await Promise.all([
      client.execute(messagesQuery, params.slice(0, 9), { prepare: true }),
      client.execute(byIdQuery, [params[2], params[0], params[3], params[4], params[5], params[6], params[7], createdAt, params[8]], { prepare: true }),
    ]);

    return {
      ...message,
      isEdited: false,
      createdAt,
    };
  }

  async findById(messageId: string): Promise<Message | null> {
    const query = `SELECT * FROM messages_by_id WHERE message_id = ?`;
    const result = await this.db.execute(query, [CassandraTypes.Uuid.fromString(messageId)], { prepare: true });
    
    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.message_id.toString(),
      roomId: row.room_id.toString(),
      senderId: row.sender_id.toString(),
      content: row.content,
      contentType: row.content_type as MessageContentType,
      isEdited: row.is_edited,
      editedAt: row.edited_at,
      createdAt: row.created_at,
      replyToMessageId: row.reply_to_message_id?.toString(),
    };
  }

  async findByRoomId(roomId: string, limit: number, offset?: string): Promise<Message[]> {
    let query = `SELECT * FROM messages WHERE room_id = ?`;
    const params: any[] = [CassandraTypes.Uuid.fromString(roomId)];

    if (offset) {
      query += ` AND created_at < ?`;
      params.push(new Date(offset));
    }

    query += ` LIMIT ?`;
    params.push(limit);

    const result = await this.db.execute(query, params, { prepare: true });

    return result.rows.map((row: any) => ({
      id: row.message_id.toString(),
      roomId: row.room_id.toString(),
      senderId: row.sender_id.toString(),
      content: row.content,
      contentType: row.content_type as MessageContentType,
      isEdited: row.is_edited,
      editedAt: row.edited_at,
      createdAt: row.created_at,
      replyToMessageId: row.reply_to_message_id?.toString(),
    }));
  }

  async update(messageId: string, content: string, contentType: MessageContentType): Promise<Message> {
    const editedAt = new Date();
    const client = this.db.getClient();

    // Get current message
    const currentMessage = await this.findById(messageId);
    if (!currentMessage) {
      throw new Error('Message not found');
    }

    // Update messages table
    const updateMessagesQuery = `
      UPDATE messages 
      SET content = ?, content_type = ?, is_edited = true, edited_at = ?
      WHERE room_id = ? AND created_at = ? AND message_id = ?
    `;

    // Update messages_by_id table
    const updateByIdQuery = `
      UPDATE messages_by_id 
      SET content = ?, content_type = ?, is_edited = true, edited_at = ?
      WHERE message_id = ?
    `;

    await Promise.all([
      client.execute(updateMessagesQuery, [
        content,
        contentType,
        editedAt,
        CassandraTypes.Uuid.fromString(currentMessage.roomId),
        currentMessage.createdAt,
        CassandraTypes.Uuid.fromString(messageId),
      ], { prepare: true }),
      client.execute(updateByIdQuery, [
        content,
        contentType,
        editedAt,
        CassandraTypes.Uuid.fromString(messageId),
      ], { prepare: true }),
    ]);

    return {
      ...currentMessage,
      content,
      contentType,
      isEdited: true,
      editedAt,
    };
  }

  async addEditHistory(history: MessageEditHistory): Promise<void> {
    const query = `
      INSERT INTO message_edit_history (message_id, version, content, content_type, edited_at)
      VALUES (?, ?, ?, ?, ?)
    `;

    await this.db.execute(query, [
      CassandraTypes.Uuid.fromString(history.messageId),
      history.version,
      history.content,
      history.contentType,
      history.editedAt,
    ], { prepare: true });
  }

  async getEditHistory(messageId: string): Promise<MessageEditHistory[]> {
    const query = `SELECT * FROM message_edit_history WHERE message_id = ?`;
    const result = await this.db.execute(query, [CassandraTypes.Uuid.fromString(messageId)], { prepare: true });

    return result.rows.map((row: any) => ({
      messageId: row.message_id.toString(),
      content: row.content,
      contentType: row.content_type as MessageContentType,
      editedAt: row.edited_at,
      version: row.version,
    }));
  }

  async markAsRead(messageId: string, userId: string): Promise<void> {
    const client = this.db.getClient();
    const readAt = new Date();

    // Insert read record
    const insertQuery = `
      INSERT INTO message_reads (message_id, user_id, read_at)
      VALUES (?, ?, ?)
    `;

    // Increment read counter
    const counterQuery = `
      UPDATE message_read_counts 
      SET read_count = read_count + 1
      WHERE message_id = ?
    `;

    await Promise.all([
      client.execute(insertQuery, [
        CassandraTypes.Uuid.fromString(messageId),
        CassandraTypes.Uuid.fromString(userId),
        readAt,
      ], { prepare: true }),
      client.execute(counterQuery, [CassandraTypes.Uuid.fromString(messageId)], { prepare: true }),
    ]);
  }

  async getReadCount(messageId: string): Promise<number> {
    const query = `SELECT read_count FROM message_read_counts WHERE message_id = ?`;
    const result = await this.db.execute(query, [CassandraTypes.Uuid.fromString(messageId)], { prepare: true });

    if (result.rows.length === 0) return 0;
    return result.rows[0].read_count?.toInt() || 0;
  }

  async getReadStatus(messageId: string): Promise<MessageRead[]> {
    const query = `SELECT * FROM message_reads WHERE message_id = ?`;
    const result = await this.db.execute(query, [CassandraTypes.Uuid.fromString(messageId)], { prepare: true });

    return result.rows.map((row: any) => ({
      messageId: row.message_id.toString(),
      userId: row.user_id.toString(),
      readAt: row.read_at,
    }));
  }

  // New method: Update user's last read message in a room
  async updateLastReadMessage(roomId: string, userId: string, messageId: string, messageTimestamp: Date): Promise<void> {
    const query = `
      INSERT INTO user_last_read (room_id, user_id, last_read_message_id, last_read_at)
      VALUES (?, ?, ?, ?)
    `;

    await this.db.execute(query, [
      CassandraTypes.Uuid.fromString(roomId),
      CassandraTypes.Uuid.fromString(userId),
      CassandraTypes.Uuid.fromString(messageId),
      messageTimestamp, // Use the message's timestamp, not current time
    ], { prepare: true });
  }

  // New method: Get all users' last read messages for a room
  async getLastReadMessages(roomId: string): Promise<Array<{ userId: string; lastReadMessageId: string; lastReadAt: Date }>> {
    const query = `SELECT user_id, last_read_message_id, last_read_at FROM user_last_read WHERE room_id = ?`;
    const result = await this.db.execute(query, [CassandraTypes.Uuid.fromString(roomId)], { prepare: true });

    return result.rows.map((row: any) => ({
      userId: row.user_id.toString(),
      lastReadMessageId: row.last_read_message_id.toString(),
      lastReadAt: row.last_read_at,
    }));
  }

  // New method: Calculate read count for a message based on last read
  async calculateReadCount(roomId: string, messageId: string, messageCreatedAt: Date): Promise<number> {
    // Get the message to know who sent it
    const message = await this.findById(messageId);
    if (!message) return 0;
    
    const lastReadData = await this.getLastReadMessages(roomId);
    
    console.log('=== Calculate Read Count Debug ===');
    console.log('Message ID:', messageId);
    console.log('Message Created At:', messageCreatedAt, '(', messageCreatedAt.getTime(), 'ms)');
    console.log('Message Sender:', message.senderId);
    console.log('Last Read Data:');
    lastReadData.forEach(d => {
      console.log('  User:', d.userId);
      console.log('    lastReadAt:', d.lastReadAt, '(', d.lastReadAt.getTime(), 'ms)');
      console.log('    messageCreatedAt:', messageCreatedAt.getTime(), 'ms');
      console.log('    Comparison (>=):', d.lastReadAt.getTime() >= messageCreatedAt.getTime());
    });
    
    // For each user (excluding the sender), check if their last read timestamp is >= this message's timestamp
    let readCount = 0;
    
    for (const userData of lastReadData) {
      // Don't count the sender
      if (userData.userId === message.senderId) {
        console.log('Skipping sender:', userData.userId);
        continue;
      }
      
      // Compare the user's last_read_at timestamp with this message's timestamp
      // If they read a message at or after this message's time, they've read this message
      if (userData.lastReadAt >= messageCreatedAt) {
        console.log('✓ User', userData.userId, 'HAS READ - lastReadAt:', userData.lastReadAt.getTime(), '>= messageCreatedAt:', messageCreatedAt.getTime());
        readCount++;
      } else {
        console.log('✗ User', userData.userId, 'NOT READ - lastReadAt:', userData.lastReadAt.getTime(), '< messageCreatedAt:', messageCreatedAt.getTime());
      }
    }
    
    console.log('Final Read Count:', readCount);
    console.log('=================================');
    
    return readCount;
  }
}
