-- ScyllaDB Schema for Chat Messages
-- Run this using cqlsh or cassandra-driver

CREATE KEYSPACE IF NOT EXISTS chat_keyspace
    WITH replication = {'class': 'NetworkTopologyStrategy', 'datacenter1': 3}
    AND durable_writes = true;

USE chat_keyspace;

-- Messages table (optimized for write-heavy workload)
CREATE TABLE IF NOT EXISTS messages (
    room_id UUID,
    created_at TIMESTAMP,
    message_id UUID,
    sender_id UUID,
    content TEXT,
    content_type TEXT,
    is_edited BOOLEAN,
    edited_at TIMESTAMP,
    reply_to_message_id UUID,
    PRIMARY KEY ((room_id), created_at, message_id)
) WITH CLUSTERING ORDER BY (created_at DESC, message_id DESC)
    AND compaction = {'class': 'TimeWindowCompactionStrategy', 'compaction_window_size': 1, 'compaction_window_unit': 'DAYS'}
    AND gc_grace_seconds = 864000;

-- Message by ID lookup (for edits and replies)
CREATE TABLE IF NOT EXISTS messages_by_id (
    message_id UUID PRIMARY KEY,
    room_id UUID,
    sender_id UUID,
    content TEXT,
    content_type TEXT,
    is_edited BOOLEAN,
    edited_at TIMESTAMP,
    created_at TIMESTAMP,
    reply_to_message_id UUID
);

-- Message edit history
CREATE TABLE IF NOT EXISTS message_edit_history (
    message_id UUID,
    version INT,
    content TEXT,
    content_type TEXT,
    edited_at TIMESTAMP,
    PRIMARY KEY (message_id, version)
) WITH CLUSTERING ORDER BY (version DESC);

-- Message reads (track who read what)
CREATE TABLE IF NOT EXISTS message_reads (
    message_id UUID,
    user_id UUID,
    read_at TIMESTAMP,
    PRIMARY KEY (message_id, user_id)
);

-- Message read count (for quick count queries)
CREATE TABLE IF NOT EXISTS message_read_counts (
    message_id UUID PRIMARY KEY,
    read_count COUNTER
);

-- User last read message per room (NEW - better approach for read receipts)
CREATE TABLE IF NOT EXISTS user_last_read (
    room_id UUID,
    user_id UUID,
    last_read_message_id UUID,
    last_read_at TIMESTAMP,
    PRIMARY KEY ((room_id), user_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_by_id_room ON messages_by_id (room_id);
