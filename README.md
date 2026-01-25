# Production Modern Chat System

A production-ready, scalable enterprise chat system built with modern technologies and clean architecture principles.

## � Table of Contents
- [Overview](#overview)
- [System Architecture](#system-architecture)
- [System Flow Diagrams](#system-flow-diagrams)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [API Documentation](#api-documentation)
- [Deployment](#deployment)

## 🎯 Overview

Modern Chat is an enterprise-grade messaging platform designed for high scalability and reliability. It supports real-time communication across multiple devices and tabs, with features like message editing, read receipts, typing indicators, and offline message delivery.

**Key Characteristics:**
- **Horizontally Scalable**: Supports multiple backend instances with load balancing
- **Multi-Device Sync**: Real-time synchronization across all user devices
- **High Availability**: Graceful degradation and connection recovery
- **Clean Architecture**: Separation of concerns with dependency injection
- **Production Ready**: Comprehensive error handling, logging, and monitoring

## 🏗️ System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Layer                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │   Browser 1  │  │   Browser 2  │  │  Mobile App  │          │
│  │  (Tab 1,2,3) │  │  (Tab 1,2)   │  │              │          │
│  └──────┬───────┘  │──────┬───────┘  └──────┬───────┘          │
└─────────┼──────────┼──────┼─────────────────┼──────────────────┘
          │          │      │                  │
          └──────────┴──────┴──────────────────┘
                          │
                   ┌──────▼──────┐
                   │    Nginx    │ (Load Balancer)
                   │  (Port 80)  │
                   └──────┬──────┘
                          │
        ┌─────────────────┼─────────────────┐
        │                 │                 │
   ┌────▼────┐       ┌────▼────┐      ┌────▼────┐
   │Backend 1│       │Backend 2│ ...  │Backend N│
   │Fastify  │       │Fastify  │      │Fastify  │
   │Socket.IO│       │Socket.IO│      │Socket.IO│
   └────┬────┘       └────┬────┘      └────┬────┘
        │                 │                 │
        └─────────────────┼─────────────────┘
                          │
              ┌───────────▼───────────┐
              │   Redis Adapter       │
              │ (Pub/Sub for Socket)  │
              └───────────┬───────────┘
                          │
        ┌─────────────────┼─────────────────┐
        │                 │                 │
   ┌────▼────┐       ┌────▼────┐      ┌────▼────┐
   │PostgreSQL│      │ScyllaDB │      │  Redis  │
   │         │       │         │      │         │
   │ Users   │       │Messages │      │Sessions │
   │ Rooms   │       │Edit Hist│      │Presence │
   │ Members │       │         │      │         │
   └─────────┘       └─────────┘      └────┬────┘
                                            │
                                       ┌────▼────┐
                                       │  Kafka  │
                                       │ (Async) │
                                       └─────────┘
```

### Component Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    Backend Application                        │
│                                                               │
│  ┌────────────────────────────────────────────────────────┐  │
│  │            Presentation Layer                          │  │
│  │  ┌──────────────┐         ┌──────────────┐            │  │
│  │  │HTTP Controllers│       │Socket.IO     │            │  │
│  │  │(REST API)     │        │Controller    │            │  │
│  │  └──────┬────────┘        └──────┬───────┘            │  │
│  └─────────┼────────────────────────┼────────────────────┘  │
│            │                        │                        │
│  ┌─────────▼────────────────────────▼────────────────────┐  │
│  │            Application Layer                          │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐            │  │
│  │  │Use Cases │  │Services  │  │DTOs      │            │  │
│  │  └──────┬───┘  └────┬─────┘  └──────────┘            │  │
│  └─────────┼───────────┼────────────────────────────────┘  │
│            │           │                                    │
│  ┌─────────▼───────────▼────────────────────────────────┐  │
│  │            Domain Layer                               │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐            │  │
│  │  │Entities  │  │Repository│  │Domain    │            │  │
│  │  │          │  │Interfaces│  │Services  │            │  │
│  │  └──────────┘  └────┬─────┘  └──────────┘            │  │
│  └────────────────────┼────────────────────────────────┘  │
│                       │                                    │
│  ┌────────────────────▼────────────────────────────────┐  │
│  │         Infrastructure Layer                        │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐          │  │
│  │  │PostgreSQL│  │ScyllaDB  │  │Redis     │          │  │
│  │  │Repository│  │Repository│  │Repository│          │  │
│  │  └──────────┘  └──────────┘  └──────────┘          │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐          │  │
│  │  │Socket.IO │  │Kafka     │  │Logger    │          │  │
│  │  │Service   │  │Producer  │  │          │          │  │
│  │  └──────────┘  └──────────┘  └──────────┘          │  │
│  └─────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

## 🔄 System Flow Diagrams

### 1. User Authentication Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant N as Nginx
    participant B as Backend
    participant P as PostgreSQL
    participant R as Redis

    C->>N: POST /api/auth/login
    N->>B: Forward request
    B->>P: Query user by email
    P-->>B: User data
    B->>B: Verify password (bcrypt)
    B->>B: Generate JWT token
    B-->>N: Return token + user
    N-->>C: 200 OK + token
    C->>C: Store token in localStorage
    C->>N: Connect Socket.IO (with token)
    N->>B: WebSocket upgrade
    B->>B: Verify JWT token
    B->>R: Set user online
    B-->>C: Connection established
    B->>C: Emit online count update
```

### 2. Message Send Flow (Multi-Instance)

```mermaid
sequenceDiagram
    participant C1 as Client 1 (Tab 1)
    participant C2 as Client 1 (Tab 2)
    participant C3 as Client 2 (In Room)
    participant C4 as Client 3 (On Inbox)
    participant N as Nginx
    participant B1 as Backend 1
    participant B2 as Backend 2
    participant R as Redis Adapter
    participant S as ScyllaDB
    participant K as Kafka

    C1->>N: Socket: message:send
    N->>B1: Route to Backend 1
    B1->>S: Insert message
    S-->>B1: Message created (timestamp: T1)
    B1->>S: Calculate initial readCount
    S-->>B1: readCount: 0
    B1->>R: Publish to room channel
    B1-->>C1: ACK (message + readCount: 0)
    
    R->>B1: Broadcast to local sockets
    R->>B2: Broadcast to Backend 2
    
    Note over C1,C3: Only users IN the room receive message:new
    B1->>C1: Emit message:new (sender)
    B1->>C2: Emit message:new (sender Tab 2)
    B2->>C3: Emit message:new (readCount: 0)
    
    Note over C4: Inbox user receives inbox:update only
    B1->>C4: Emit inbox:update {roomId, latestMessage}
    C4->>C4: Update inbox list (move room to top)
    
    Note over C3,S: Auto-mark as read when in room
    C3->>B2: Socket: message:read {messageId, roomId}
    B2->>S: UPDATE user_last_read SET last_read_at = T1
    B2->>S: Calculate readCount for ALL messages <= T1
    S-->>B2: readCount for each message
    B2->>R: Broadcast readCount updates
    R->>B1: Forward to Backend 1
    B1->>C1: Emit message:read {readCount: 1}
    
    Note over B1,K: Push Notification (if offline)
    B1->>R: Check if user online
    R-->>B1: User offline
    B1->>K: Queue push notification
```

### 3. Message Edit Flow with History

```mermaid
sequenceDiagram
    participant C as Client
    participant B as Backend
    participant S as ScyllaDB

    C->>B: Socket: message:edit
    B->>S: Get original message
    S-->>B: Original message
    B->>B: Verify user is sender
    B->>S: Get edit history count
    S-->>B: Version number
    B->>S: Insert to edit_history
    B->>S: Update message (2 tables)
    S-->>B: Message updated
    B->>B: Broadcast via Redis
    B-->>C: ACK + updated message
    B->>C: Emit message:edited
```

### 4. Multi-Device Synchronization Flow

```mermaid
sequenceDiagram
    participant T1 as Tab 1 (Server A)
    participant T2 as Tab 2 (Server B)
    participant M as Mobile (Server A)
    participant SA as Server A
    participant SB as Server B
    participant R as Redis Adapter

    T1->>SA: Send message
    SA->>R: Publish to room:123
    
    par Broadcast to all instances
        R->>SA: Notify local sockets
        R->>SB: Notify remote sockets
    end
    
    par Update all devices
        SA->>T1: message:new (optimistic already shown)
        SA->>M: message:new
        SB->>T2: message:new
    end
    
    Note over T1,T2: All devices synchronized in real-time
```

### 5. Connection Recovery Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant B as Backend
    participant R as Redis

    C->>B: Connected (socketId: abc123)
    B->>R: Set user online + socketId
    
    Note over C,B: Network interruption
    
    C->>B: Disconnect (brief)
    B->>R: Keep session (recovery buffer)
    
    Note over C,B: Auto-reconnect (within 2 min)
    
    C->>B: Reconnect (same socketId)
    B->>R: Verify session exists
    R-->>B: Session found
    B->>C: Restore connection state
    B->>C: Send missed messages
    C->>C: Update UI with missed messages
```

### 6. Typing Indicator Flow

```mermaid
sequenceDiagram
    participant UA as User A
    participant B as Backend
    participant UB as User B (Room member)

    UA->>B: typing:start (roomId: 123)
    B->>B: Broadcast to room:123 (except sender)
    B->>UB: typing:start (userId: A)
    UB->>UB: Show "User A is typing..."
    
    Note over UA: 2 seconds of inactivity
    
    UA->>B: typing:stop (roomId: 123)
    B->>UB: typing:stop (userId: A)
    UB->>UB: Hide typing indicator
```

### 7. Read Receipt Flow

```mermaid
sequenceDiagram
    participant S as Sender (In Room)
    participant B as Backend
    participant R1 as Reader 1 (In Room)
    participant R2 as Reader 2 (On Inbox)
    participant DB as ScyllaDB

    Note over S,DB: User sends message
    S->>B: Send message (timestamp: T1)
    B->>DB: Store message
    B->>DB: Calculate initial readCount
    DB-->>B: readCount: 0
    B->>S: message:new (readCount: 0)
    B->>R1: message:new (readCount: 0)
    B->>R2: inbox:update (NOT message:new)
    
    Note over R1,DB: Reader 1 auto-marks as read (in room)
    R1->>B: message:read (messageId, roomId)
    B->>DB: UPDATE user_last_read<br/>SET last_read_at = T1 (message timestamp)
    B->>DB: Calculate readCount for ALL messages <= T1
    DB-->>B: readCount: 1
    B->>S: message:read (messageId, readCount: 1)
    B->>R1: message:read (messageId, readCount: 1)
    S->>S: Update UI: ✓✓ (blue checkmarks)
    
    Note over R2,DB: Reader 2 stays on inbox (NOT counted)
    R2->>R2: See inbox update, doesn't enter room
    Note over R2: readCount stays 1 (R2 not counted)
    
    Note over R2,DB: Reader 2 enters room later
    R2->>B: Load room + messages
    R2->>B: message:read (latest messageId, roomId)
    B->>DB: UPDATE user_last_read SET last_read_at = T1
    B->>DB: Calculate readCount for ALL messages <= T1
    DB-->>B: readCount: 2 (R1 + R2)
    B->>S: message:read (messageId, readCount: 2)
    S->>S: Update UI: "Read by 2"
```

### 8. Real-Time Inbox Update Flow

```mermaid
sequenceDiagram
    participant UA as User A (In Room)
    participant UB as User B (On Inbox)
    participant UC as User C (Offline)
    participant B as Backend
    participant R as Redis
    participant K as Kafka

    Note over UA,K: User A sends message
    UA->>B: Socket: message:send
    B->>B: Store message in ScyllaDB
    
    Note over B,UB: Emit inbox:update to all room members
    B->>UB: inbox:update {roomId, latestMessage, senderName, createdAt}
    UB->>UB: Update room in list (new message preview)
    UB->>UB: Sort rooms by updatedAt (move to top)
    
    Note over B,UC: Handle offline user
    B->>R: Check if User C online
    R-->>B: User C offline
    B->>K: Queue push notification
    
    Note over UC: User C comes online later
    UC->>B: Connect + load inbox
    B->>UC: Return rooms with latest messages
    UC->>UC: Display updated inbox
```

### 9. Room Join/Leave Flow (Socket.IO Rooms)

```mermaid
sequenceDiagram
    participant U as User
    participant B as Backend
    participant S as Socket.IO Room
    participant R as Redis Adapter

    Note over U,R: User enters chat room
    U->>B: Load room page
    U->>B: Socket: room:join {roomId}
    B->>S: socket.join("room:roomId")
    B->>U: ACK (joined)
    U->>U: Setup event listeners (message:new, etc.)
    
    Note over U,R: User receives messages
    B->>S: emitToRoom("room:roomId", "message:new")
    S->>U: message:new event
    U->>B: message:read (auto-mark)
    
    Note over U,R: User leaves room (navigates to inbox)
    U->>U: Cleanup: Remove event listeners
    U->>B: Socket: room:leave {roomId}
    B->>S: socket.leave("room:roomId")
    B-->>U: User left room
    
    Note over U,R: User no longer receives room messages
    B->>S: emitToRoom("room:roomId", "message:new")
    Note over U: User NOT in room, doesn't receive event
    Note over U: readCount NOT incremented for this user
```

### 10. Offline Message Delivery Flow

```mermaid
sequenceDiagram
    participant S as Sender (Online)
    participant B as Backend
    participant R as Redis
    participant K as Kafka
    participant DB as ScyllaDB
    participant OFF as Offline User

    S->>B: Send message to room
    B->>DB: Store message
    B->>R: Check room members
    R-->>B: User X is offline
    
    B->>K: Publish push notification event
    K->>K: Queue for processing
    
    Note over OFF: Later, user comes online
    
    OFF->>B: Connect + join room
    B->>DB: Get last 50 messages
    DB-->>B: Messages (including missed)
    B->>OFF: Send message history
    OFF->>OFF: Display all messages
```
## 🗄️ Database Schema

### PostgreSQL Schema (Relational Data)

#### Users Table
```sql
CREATE TABLE users (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username          VARCHAR(50) UNIQUE NOT NULL,
    email             VARCHAR(255) UNIQUE NOT NULL,
    password_hash     VARCHAR(255) NOT NULL,
    display_name      VARCHAR(100) NOT NULL,
    avatar_url        TEXT,
    created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
```

**Purpose**: Store user account information and authentication credentials

**Key Points**:
- UUID primary key for distributed system compatibility
- Unique constraints on username and email
- Passwords hashed with bcrypt (never stored in plain text)
- Automatic timestamp management via triggers

#### Rooms Table
```sql
CREATE TABLE rooms (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) NOT NULL,
    type        VARCHAR(20) NOT NULL CHECK (type IN ('individual', 'group')),
    creator_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    avatar_url  TEXT,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_rooms_creator_id ON rooms(creator_id);
CREATE INDEX idx_rooms_type ON rooms(type);
```

**Purpose**: Store chat room/conversation metadata

**Key Points**:
- Support for both individual (1-on-1) and group chats
- Foreign key to creator with cascade delete
- Type checking via CHECK constraint

#### Room Members Table
```sql
CREATE TABLE room_members (
    room_id     UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role        VARCHAR(20) NOT NULL CHECK (role IN ('owner', 'admin', 'member')) DEFAULT 'member',
    joined_at   TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (room_id, user_id)
);

-- Indexes
CREATE INDEX idx_room_members_user_id ON room_members(user_id);
```

**Purpose**: Many-to-many relationship between users and rooms

**Key Points**:
- Composite primary key (room_id, user_id)
- Role-based access control (owner, admin, member)
- Cascade delete when room or user is removed
- Fast lookups for "rooms by user" queries

### PostgreSQL ER Diagram

```
┌─────────────────┐
│     users       │
├─────────────────┤
│ id (PK)         │──┐
│ username        │  │
│ email           │  │
│ password_hash   │  │
│ display_name    │  │
│ avatar_url      │  │
│ created_at      │  │
│ updated_at      │  │
└─────────────────┘  │
                     │
        ┌────────────┼────────────┐
        │            │            │
        │            │            │
┌───────▼──────┐     │     ┌──────▼──────────┐
│    rooms     │     │     │  room_members   │
├──────────────┤     │     ├─────────────────┤
│ id (PK)      │──┐  │     │ room_id (PK,FK) │
│ name         │  │  │     │ user_id (PK,FK) │
│ type         │  │  └─────│                 │
│ creator_id   │──┘        │ role            │
│ avatar_url   │           │ joined_at       │
│ created_at   │           └─────────────────┘
│ updated_at   │
└──────────────┘
```

---

### ScyllaDB Schema (Time-Series Message Data)

#### Messages Table (Partitioned by Room)
```cql
CREATE TABLE messages (
    room_id             UUID,
    created_at          TIMESTAMP,
    message_id          UUID,
    sender_id           UUID,
    content             TEXT,
    content_type        TEXT,
    is_edited           BOOLEAN,
    edited_at           TIMESTAMP,
    reply_to_message_id UUID,
    PRIMARY KEY ((room_id), created_at, message_id)
) WITH CLUSTERING ORDER BY (created_at DESC, message_id DESC)
  AND compaction = {
    'class': 'TimeWindowCompactionStrategy',
    'compaction_window_size': 1,
    'compaction_window_unit': 'DAYS'
  }
  AND gc_grace_seconds = 864000;

-- Index
CREATE INDEX idx_messages_sender ON messages (sender_id);
```

**Purpose**: Store chat messages with time-series optimization

**Key Points**:
- **Partition Key**: `room_id` - All messages for a room stored together
- **Clustering Keys**: `created_at DESC, message_id DESC` - Newest messages first
- **Time-Window Compaction**: Optimized for recent data access
- **Write-Optimized**: ScyllaDB excels at high write throughput
- **content_type**: Supports text, hypertext, markdown, html

#### Messages By ID Table (Lookup Table)
```cql
CREATE TABLE messages_by_id (
    message_id          UUID PRIMARY KEY,
    room_id             UUID,
    sender_id           UUID,
    content             TEXT,
    content_type        TEXT,
    is_edited           BOOLEAN,
    edited_at           TIMESTAMP,
    created_at          TIMESTAMP,
    reply_to_message_id UUID
);

-- Index
CREATE INDEX idx_messages_by_id_room ON messages_by_id (room_id);
```

**Purpose**: Fast message lookup by ID (for edits, replies, deletes)

**Key Points**:
- Simple primary key on message_id
- Duplicates data from messages table (denormalization)
- Enables O(1) lookups by message ID

#### Message Edit History Table
```cql
CREATE TABLE message_edit_history (
    message_id   UUID,
    version      INT,
    content      TEXT,
    content_type TEXT,
    edited_at    TIMESTAMP,
    PRIMARY KEY (message_id, version)
) WITH CLUSTERING ORDER BY (version DESC);
```

**Purpose**: Track complete edit history for messages

**Key Points**:
- Each edit creates a new version
- Immutable history (cannot be deleted)
- Ordered by version DESC (newest first)
- Allows audit trail of all changes

#### Message Reads Table
```cql
CREATE TABLE message_reads (
    message_id UUID,
    user_id    UUID,
    read_at    TIMESTAMP,
    PRIMARY KEY (message_id, user_id)
);
```

**Purpose**: Track which users have read which messages

**Key Points**:
- Composite primary key prevents duplicate reads
- Used for read receipts
- Fast lookup of read status per message

#### Message Read Counts Table (Counter)
```cql
CREATE TABLE message_read_counts (
    message_id UUID PRIMARY KEY,
    read_count COUNTER
);
```

**Purpose**: Maintain total read count per message

**Key Points**:
- Uses ScyllaDB COUNTER type (atomic increments)
- O(1) read performance for displaying read count
- Automatically handles concurrent increments

### ScyllaDB Data Model Diagram

```
Messages Table (Partitioned by room_id)
┌─────────────────────────────────────────────────────┐
│ Partition: room_id = "abc-123"                      │
├─────────────────────────────────────────────────────┤
│ created_at: 2026-01-20 10:00:00 | message_id: m1   │
│ created_at: 2026-01-20 09:55:00 | message_id: m2   │
│ created_at: 2026-01-20 09:50:00 | message_id: m3   │
└─────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────┐
│ Partition: room_id = "def-456"                      │
├─────────────────────────────────────────────────────┤
│ created_at: 2026-01-20 11:00:00 | message_id: m4   │
│ created_at: 2026-01-20 10:30:00 | message_id: m5   │
└─────────────────────────────────────────────────────┘

Each partition = One room's complete message history
Clustering = Sorted by time (newest first)
```

---

### Redis Schema (In-Memory Hot Data)

#### Key-Value Structure

#### 1. User Presence
```
Key Pattern: presence:{userId}
Type: Hash
TTL: 3600 seconds (1 hour)

Fields:
  status    → "online" | "offline" | "away"
  lastSeen  → ISO timestamp

Example:
  presence:user-123 {
    "status": "online",
    "lastSeen": "2026-01-20T10:30:00Z"
  }
```

**Purpose**: Track user online/offline status

**Key Points**:
- Hash data structure for multiple fields
- Auto-expires after 1 hour of inactivity
- Updated on every connection/disconnection

#### 2. User Socket IDs
```
Key Pattern: user_sockets:{userId}
Type: Set
TTL: 3600 seconds (1 hour)

Members: ["socketId1", "socketId2", "socketId3"]

Example:
  user_sockets:user-123 → {"abc123", "def456", "ghi789"}
```

**Purpose**: Track all active socket connections per user (multi-device)

**Key Points**:
- Set data structure (unique socket IDs)
- One user can have multiple sockets (tabs/devices)
- Used to broadcast to all user's devices

#### 3. Online Users Set
```
Key Pattern: online_users
Type: Set
No TTL (persistent)

Members: ["userId1", "userId2", "userId3"]

Example:
  online_users → {"user-123", "user-456", "user-789"}
```

**Purpose**: Fast lookup of all currently online users

**Key Points**:
- Global set of online user IDs
- O(1) count operation for "X users online"
- O(1) membership check for "is user online?"

#### 4. Session Data (Optional - if using Redis sessions)
```
Key Pattern: session:{sessionId}
Type: Hash
TTL: 604800 seconds (7 days)

Fields:
  userId       → UUID
  email        → string
  username     → string
  createdAt    → ISO timestamp
  lastActivity → ISO timestamp

Example:
  session:sess_abc123 {
    "userId": "user-123",
    "email": "user@example.com",
    "username": "johndoe",
    "createdAt": "2026-01-20T10:00:00Z",
    "lastActivity": "2026-01-20T10:30:00Z"
  }
```

**Purpose**: Store user session data (alternative to JWT-only approach)

#### 5. Redis Pub/Sub Channels (Socket.IO Adapter)
```
Channels:
  socket.io#/#                    → Global broadcasts
  socket.io#/room:{roomId}#       → Room-specific messages
  socket.io#/user:{userId}#       → User-specific messages

Message Format (JSON):
{
  "type": "message",
  "data": {...},
  "nsp": "/",
  "rooms": ["room:abc-123"]
}
```

**Purpose**: Inter-server communication for Socket.IO clustering

**Key Points**:
- Automatic pub/sub by Socket.IO Redis adapter
- Enables message broadcast across server instances
- Handles room joins/leaves across cluster

### Redis Data Structure Overview

```
┌──────────────────────────────────────────────────┐
│                 Redis Memory                      │
├──────────────────────────────────────────────────┤
│                                                   │
│  Hashes (User Presence)                          │
│  ├─ presence:user-123 → {status, lastSeen}      │
│  ├─ presence:user-456 → {status, lastSeen}      │
│  └─ presence:user-789 → {status, lastSeen}      │
│                                                   │
│  Sets (Socket Management)                        │
│  ├─ user_sockets:user-123 → [sock1, sock2]     │
│  ├─ user_sockets:user-456 → [sock3]            │
│  └─ online_users → [user-123, user-456, ...]   │
│                                                   │
│  Pub/Sub (Socket.IO Clustering)                  │
│  ├─ socket.io#/room:abc-123#                    │
│  └─ socket.io#/user:user-456#                   │
│                                                   │
└──────────────────────────────────────────────────┘
```

---

### Database Strategy Summary

| Database | Data Type | Characteristics | Access Pattern |
|----------|-----------|-----------------|----------------|
| **PostgreSQL** | Users, Rooms, Members | Relational, ACID | Complex queries, joins, transactions |
| **ScyllaDB** | Messages, History | Time-series, Write-heavy | Sequential reads, time-range queries |
| **Redis** | Sessions, Presence | In-memory, TTL | Key-value lookups, pub/sub |

### Data Flow Example

**Sending a Message**:
1. Client → Backend: Send message via Socket.IO
2. Backend → PostgreSQL: Verify user is room member
3. Backend → ScyllaDB: Insert message (2 tables)
4. Backend → Redis: Publish to room channel
5. Redis → All Backend Instances: Broadcast event
6. All Backends → Clients: Emit to connected sockets

**Getting Chat History**:
1. Client → Backend: Request last 50 messages
2. Backend → PostgreSQL: Verify room access
3. Backend → ScyllaDB: Query messages partitioned by room_id
4. ScyllaDB: Return messages sorted by created_at DESC
5. Backend → Client: Return message array

**Checking Online Status**:
1. Client → Backend: Request online users
2. Backend → Redis: SCARD online_users (O(1))
3. Redis: Return count
4. Backend → Client: Return count

---

## 📡 Complete Socket.IO Chat Flow (Step-by-Step)

### Phase 1: Initial Connection & Authentication

```
┌─────────┐                    ┌─────────┐                    ┌──────────┐
│ Client  │                    │ Backend │                    │   Redis  │
└────┬────┘                    └────┬────┘                    └────┬─────┘
     │                              │                              │
     │ 1. Login via HTTP POST       │                              │
     │ { username, password }       │                              │
     │────────────────────────────>│                              │
     │                              │                              │
     │                              │ 2. Validate credentials      │
     │                              │    (PostgreSQL)              │
     │                              │                              │
     │                              │ 3. Generate JWT token        │
     │                              │                              │
     │ 4. Return JWT token          │                              │
     │<────────────────────────────│                              │
     │                              │                              │
     │ 5. Connect Socket.IO         │                              │
     │    with auth: { token }      │                              │
     │=============================>│                              │
     │                              │                              │
     │                              │ 6. Verify JWT in middleware  │
     │                              │                              │
     │                              │ 7. Add socket to Redis       │
     │                              │    user_sockets:{userId}     │
     │                              │───────────────────────────>│
     │                              │                              │
     │                              │ 8. Set user presence         │
     │                              │    presence:{userId}         │
     │                              │───────────────────────────>│
     │                              │                              │
     │                              │ 9. Add to online_users set   │
     │                              │───────────────────────────>│
     │                              │                              │
     │ 10. Emit 'connected' event   │                              │
     │<============================│                              │
     │                              │                              │
     │ 11. Emit 'presence:updated'  │                              │
     │     to all online users      │                              │
     │<============================│                              │
```

**Step Details**:

1. **HTTP Login**: Client sends username/password to `/api/auth/login`
2. **Credential Validation**: Backend queries PostgreSQL users table, verifies bcrypt hash
3. **JWT Generation**: Backend creates JWT with payload `{ userId, email, username }`
4. **Token Response**: Client receives `{ token, user: {...} }` and stores in memory/localStorage
5. **WebSocket Connection**: Client initiates Socket.IO connection with `auth: { token }`
6. **JWT Verification**: Socket.IO middleware decodes JWT, attaches `userId` to socket
7. **Socket Registration**: Backend adds socket ID to Redis Set `user_sockets:{userId}`
8. **Presence Update**: Backend sets `presence:{userId}` to `{ status: 'online', lastSeen: now }`
9. **Online Set**: Backend adds userId to global `online_users` Redis Set
10. **Connection Confirmation**: Backend emits `connected` event to client
11. **Broadcast Presence**: Backend broadcasts `presence:updated` to notify all users

---

### Phase 2: Joining a Chat Room

```
┌─────────┐        ┌─────────┐        ┌──────────┐        ┌──────────┐
│ Client  │        │ Backend │        │PostgreSQL│        │   Redis  │
└────┬────┘        └────┬────┘        └────┬─────┘        └────┬─────┘
     │                  │                   │                   │
     │ 1. Emit 'room:join'                  │                   │
     │    { roomId }                        │                   │
     │─────────────────>│                   │                   │
     │                  │                   │                   │
     │                  │ 2. Verify membership                  │
     │                  │    (room_members)                     │
     │                  │──────────────────>│                   │
     │                  │<──────────────────│                   │
     │                  │                   │                   │
     │                  │ 3. Join Socket.IO room                │
     │                  │    socket.join(roomId)                │
     │                  │                                       │
     │                  │ 4. Publish join event                 │
     │                  │    to Redis channel                   │
     │                  │──────────────────────────────────────>│
     │                  │                                       │
     │                  │ 5. Other instances receive            │
     │                  │    via Redis Pub/Sub                  │
     │                  │<──────────────────────────────────────│
     │                  │                                       │
     │ 6. Emit 'room:joined'                                    │
     │    { roomId, members }                                   │
     │<─────────────────│                                       │
     │                  │                                       │
     │ 7. Broadcast 'user:joined'                               │
     │    to all room members                                   │
     │<═════════════════│                                       │
```

**Step Details**:

1. **Join Request**: Client emits `room:join` with `roomId`
2. **Authorization Check**: Backend queries `room_members` table to verify user has access
3. **Socket.IO Room Join**: Backend calls `socket.join(roomId)` to add socket to room
4. **Redis Broadcast**: Backend publishes join event to Redis channel `socket.io#/room:{roomId}#`
5. **Multi-Instance Sync**: All backend instances receive event and update their Socket.IO rooms
6. **Join Confirmation**: Backend emits `room:joined` with room metadata to requesting client
7. **Member Notification**: Backend broadcasts `user:joined` event to all sockets in the room

---

### Phase 3: Sending a Message (Complete Flow)

```
┌─────────┐    ┌─────────┐    ┌──────────┐    ┌─────────┐    ┌─────────┐
│Client A │    │Backend 1│    │ScyllaDB  │    │  Redis  │    │Backend 2│
└────┬────┘    └────┬────┘    └────┬─────┘    └────┬────┘    └────┬────┘
     │              │              │              │              │
     │ 1. Optimistic UI update     │              │              │
     │    (temp ID, "Sending...")  │              │              │
     │              │              │              │              │
     │ 2. Emit 'message:send'      │              │              │
     │    { roomId, content, tempId }             │              │
     │─────────────>│              │              │              │
     │              │              │              │              │
     │              │ 3. Verify room access       │              │
     │              │    (PostgreSQL)             │              │
     │              │              │              │              │
     │              │ 4. Insert to messages table │              │
     │              │    (partitioned by roomId)  │              │
     │              │─────────────>│              │              │
     │              │              │              │              │
     │              │ 5. Insert to messages_by_id │              │
     │              │    (lookup table)           │              │
     │              │─────────────>│              │              │
     │              │<─────────────│              │              │
     │              │    Returns real message_id  │              │
     │              │              │              │              │
     │              │ 6. Publish to Redis channel │              │
     │              │    socket.io#/room:{roomId}#               │
     │              │─────────────────────────────>│              │
     │              │              │              │──────────────>│
     │              │              │              │   Broadcast   │
     │              │              │              │   to all      │
     │              │              │              │   instances   │
     │              │              │              │              │
     │ 7. ACK with real ID         │              │              │
     │    { tempId, messageId }    │              │              │
     │<─────────────│              │              │              │
     │              │              │              │              │
     │ 8. Replace temp with real   │              │              │
     │    UI update (optimistic)   │              │              │
     │              │              │              │              │
     │ 9. Receive 'message:new'    │              │              │
     │    from Redis pub/sub       │              │              │
     │<═════════════│              │              │              │
     │              │              │              │              │
     │              │              │              │   ┌─────────┐│
     │              │              │              │   │Client B ││
     │              │              │              │   └────┬────┘│
     │              │              │              │        │     │
     │              │              │              │        │ 10. │
     │              │ Emit 'message:new' to room  │        │Recv │
     │              │═════════════════════════════│========│═════│
     │              │              │              │        │     │
```

**Step Details**:

1. **Optimistic UI**: Client immediately shows message with temporary ID and "Sending..." status
2. **Send Event**: Client emits `message:send` with `{ roomId, content, contentType, tempId }`
3. **Authorization**: Backend verifies sender is room member (PostgreSQL query)
4. **Persist to ScyllaDB (messages)**: Write to primary table partitioned by `(room_id, created_at, message_id)`
5. **Persist to ScyllaDB (messages_by_id)**: Write to lookup table for O(1) ID-based queries
6. **Redis Pub/Sub**: Backend publishes message to all instances via Redis channel
7. **ACK Response**: Backend acknowledges to sender with `{ tempId, messageId }` mapping
8. **UI Update**: Sender's client replaces temp ID with real ID, removes "Sending..." status
9. **Receive Own Message**: Sender receives broadcast from Redis (idempotent, ignored if already shown)
10. **Other Clients Receive**: All other room members receive `message:new` event in real-time

---

### Phase 4: Message Editing with History

```
┌─────────┐        ┌─────────┐        ┌─────────┐
│ Client  │        │ Backend │        │ScyllaDB │
└────┬────┘        └────┬────┘        └────┬────┘
     │                  │                  │
     │ 1. Emit 'message:edit'              │
     │    { messageId, newContent }        │
     │─────────────────>│                  │
     │                  │                  │
     │                  │ 2. Get original  │
     │                  │    from messages_by_id
     │                  │─────────────────>│
     │                  │<─────────────────│
     │                  │                  │
     │                  │ 3. Verify ownership
     │                  │    (sender_id === userId)
     │                  │                  │
     │                  │ 4. Insert edit history
     │                  │    message_edit_history
     │                  │    { messageId, version++, old content }
     │                  │─────────────────>│
     │                  │                  │
     │                  │ 5. Update messages
     │                  │    SET content, is_edited=true, edited_at
     │                  │─────────────────>│
     │                  │                  │
     │                  │ 6. Update messages_by_id
     │                  │─────────────────>│
     │                  │<─────────────────│
     │                  │                  │
     │ 7. Emit 'message:edited'            │
     │    to all room members              │
     │<═════════════════│                  │
     │                  │                  │
     │ 8. UI shows "edited" badge          │
     │    Click to view history            │
```

**Step Details**:

1. **Edit Request**: Client emits `message:edit` with `messageId` and `newContent`
2. **Fetch Original**: Backend queries `messages_by_id` table for current message data
3. **Authorization**: Backend verifies `message.sender_id === socket.userId`
4. **Save History**: Backend inserts old content into `message_edit_history` with incremented version
5. **Update Primary Table**: Backend updates `messages` table with new content, sets `is_edited=true`, `edited_at=now()`
6. **Update Lookup Table**: Backend updates `messages_by_id` table
7. **Broadcast Edit**: Backend emits `message:edited` to all room members via Socket.IO
8. **UI Update**: All clients show "edited" badge, allow clicking to view edit history

---

### Phase 5: Read Receipts

```
┌─────────┐        ┌─────────┐        ┌─────────┐
│ Client  │        │ Backend │        │ScyllaDB │
└────┬────┘        └────┬────┘        └────┬────┘
     │                  │                  │
     │ 1. Message visible in viewport      │
     │    (IntersectionObserver)           │
     │                  │                  │
     │ 2. Emit 'message:read'              │
     │    { messageId }                    │
     │─────────────────>│                  │
     │                  │                  │
     │                  │ 3. Insert read record
     │                  │    message_reads
     │                  │    { messageId, userId, readAt }
     │                  │─────────────────>│
     │                  │                  │
     │                  │ 4. Increment counter
     │                  │    UPDATE message_read_counts
     │                  │    SET read_count = read_count + 1
     │                  │─────────────────>│
     │                  │                  │
     │ 5. Broadcast 'message:read'         │
     │    to room members                  │
     │    { messageId, userId, readCount } │
     │<═════════════════│                  │
     │                  │                  │
     │ 6. Update UI: "Read by 3 people"    │
```

**Step Details**:

1. **Viewport Detection**: Client uses IntersectionObserver to detect when message enters view
2. **Read Event**: Client emits `message:read` with `messageId`
3. **Record Read**: Backend inserts `{ messageId, userId, readAt }` into `message_reads` table
4. **Increment Counter**: Backend atomically increments `read_count` in `message_read_counts`
5. **Broadcast Update**: Backend broadcasts read event to all room members
6. **UI Update**: All clients update read count display (e.g., "Read by 3 people")

---

### Phase 6: Typing Indicators

```
┌─────────┐        ┌─────────┐        ┌─────────┐
│Client A │        │ Backend │        │Client B │
└────┬────┘        └────┬────┘        └────┬────┘
     │                  │                  │
     │ 1. User types in input field        │
     │    (debounced, 300ms)               │
     │                  │                  │
     │ 2. Emit 'typing:start'              │
     │    { roomId }                       │
     │─────────────────>│                  │
     │                  │                  │
     │                  │ 3. Broadcast to room
     │                  │    (except sender)
     │                  │    { roomId, userId, username }
     │                  │═════════════════>│
     │                  │                  │
     │                  │                  │ 4. Show "User is typing..."
     │                  │                  │
     │ 5. Stop typing (3s timeout)         │
     │                  │                  │
     │ 6. Emit 'typing:stop'               │
     │    { roomId }                       │
     │─────────────────>│                  │
     │                  │                  │
     │                  │ 7. Broadcast stop
     │                  │═════════════════>│
     │                  │                  │
     │                  │                  │ 8. Hide "User is typing..."
```

**Step Details**:

1. **Input Detection**: Client detects keystrokes in message input (debounced 300ms)
2. **Typing Start**: Client emits `typing:start` with `roomId`
3. **Broadcast to Others**: Backend broadcasts to all room members except sender
4. **Display Indicator**: Recipients show "User is typing..." below message list
5. **Auto-timeout**: Client sets 3-second timeout to auto-stop if no activity
6. **Typing Stop**: Client emits `typing:stop` when user stops or sends message
7. **Broadcast Stop**: Backend broadcasts stop event to room
8. **Hide Indicator**: Recipients remove typing indicator from UI

---

### Phase 7: Multi-Device Synchronization

```
┌─────────┐  ┌─────────┐  ┌─────────┐     ┌─────────┐     ┌─────────┐
│Device 1 │  │Device 2 │  │Device 3 │     │ Backend │     │  Redis  │
│(Tab 1)  │  │(Tab 2)  │  │(Mobile) │     │         │     │         │
└────┬────┘  └────┬────┘  └────┬────┘     └────┬────┘     └────┬────┘
     │           │           │                  │              │
     │           │           │ All connected    │              │
     │═══════════│═══════════│═════════════════>│              │
     │           │           │                  │              │
     │           │           │                  │ Redis stores:│
     │           │           │                  │ user_sockets:{userId}
     │           │           │                  │ = [sock1, sock2, sock3]
     │           │           │                  │─────────────>│
     │           │           │                  │              │
     │ User sends message from Device 1         │              │
     │──────────────────────────────────────────>│              │
     │                       │                  │              │
     │                       │                  │ Broadcast to │
     │                       │                  │ all sockets  │
     │                       │                  │ in user set  │
     │<══════════════════════│══════════════════│              │
     │           │<══════════│══════════════════│              │
     │           │           │<─────────────────│              │
     │           │           │                  │              │
     │ All devices show same message instantly  │              │
```

**Step Details**:

1. **Multi-Connection**: User connects from multiple tabs/devices, each gets unique socket ID
2. **Socket Tracking**: Backend stores all socket IDs in Redis Set `user_sockets:{userId}`
3. **Message Send**: User sends message from one device
4. **Broadcast to All**: Backend retrieves all socket IDs for user and emits to each
5. **Instant Sync**: All user's devices receive and display the message simultaneously

---

### Phase 8: Connection Recovery (Brief Disconnect)

```
┌─────────┐                    ┌─────────┐
│ Client  │                    │ Backend │
└────┬────┘                    └────┬────┘
     │                              │
     │ 1. Network interruption       │
     │    (WiFi switch, tunnel)      │
     │ ✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖✖│
     │                              │
     │                              │ 2. Backend buffers missed
     │                              │    events for 2 minutes
     │                              │    (connection state recovery)
     │                              │
     │ 3. Connection restored        │
     │==============================>│
     │    (includes last offset)     │
     │                              │
     │                              │ 4. Check if < 2 minutes
     │                              │    Send buffered events
     │                              │
     │ 5. Receive all missed events  │
     │<==============================│
     │    (messages, typing, reads)  │
     │                              │
     │ 6. UI caught up               │
     │    No manual refresh needed   │
```

**Step Details**:

1. **Disconnect**: Network interruption (WiFi switch, going through tunnel, etc.)
2. **Server Buffering**: Socket.IO connection state recovery buffers events for up to 2 minutes
3. **Reconnection**: Client reconnects with last known offset
4. **Recovery Check**: Backend checks if disconnect was < 2 minutes
5. **Missed Events**: Backend sends all buffered events (messages, typing indicators, read receipts)
6. **Seamless Recovery**: UI automatically updates with missed events, no user action needed

---

### Phase 9: Offline Message Delivery (Kafka Queue)

```
┌─────────┐    ┌─────────┐    ┌──────────┐    ┌─────────┐
│Client A │    │ Backend │    │ScyllaDB  │    │  Kafka  │
│(Sender) │    │         │    │          │    │         │
└────┬────┘    └────┬────┘    └────┬─────┘    └────┬────┘
     │              │              │              │
     │              │              │              │    ┌─────────┐
     │              │              │              │    │Client B │
     │              │              │              │    │(Offline)│
     │              │              │              │    └─────────┘
     │              │              │              │
     │ 1. Send message              │              │
     │─────────────>│              │              │
     │              │              │              │
     │              │ 2. Save to ScyllaDB         │
     │              │─────────────>│              │
     │              │              │              │
     │              │ 3. Check recipient online   │
     │              │    (Redis: online_users)    │
     │              │              │              │
     │              │ 4. Recipient OFFLINE        │
     │              │    Queue push notification  │
     │              │─────────────────────────────>│
     │              │    Topic: "push-notifications"
     │              │    Payload: { userId, messageId, preview }
     │              │              │              │
     │              │              │              │
     │              │         Kafka Consumer       │
     │              │         processes queue      │
     │              │              │              │
     │              │         5. Send push to mobile/email
     │              │            (Firebase, APNS, SendGrid)
     │              │              │              │
     │              │              │              │
     │              │              │              │  Client B comes online
     │              │              │              │  ════════════════════>
     │              │              │              │
     │              │ 6. Fetch missed messages    │
     │              │<════════════════════════════│
     │              │              │              │
     │              │ 7. Query ScyllaDB           │
     │              │    WHERE room_id AND        │
     │              │    created_at > last_seen   │
     │              │─────────────>│              │
     │              │<─────────────│              │
     │              │              │              │
     │              │ 8. Return messages          │
     │              │═════════════════════════════>│
```

**Step Details**:

1. **Message Sent**: User A sends message while User B is offline
2. **Persist**: Backend saves message to ScyllaDB
3. **Online Check**: Backend checks Redis `online_users` set for User B
4. **Offline Detection**: User B not found in online set
5. **Queue Notification**: Backend publishes to Kafka topic `push-notifications`
6. **Background Processing**: Kafka consumer picks up event, sends push notification (Firebase/APNS) or email
7. **User Returns**: User B comes online, connects Socket.IO
8. **Fetch History**: Backend queries ScyllaDB for messages since User B's `last_seen` timestamp
9. **Sync Complete**: User B receives all missed messages

---

### Phase 10: Disconnection & Cleanup

```
┌─────────┐        ┌─────────┐        ┌─────────┐
│ Client  │        │ Backend │        │  Redis  │
└────┬────┘        └────┬────┘        └────┬────┘
     │                  │                  │
     │ 1. Close browser/tab                │
     │    or network failure               │
     │ ✖────────────────│                  │
     │                  │                  │
     │                  │ 2. 'disconnect' event fired
     │                  │                  │
     │                  │ 3. Remove socket from set
     │                  │    SREM user_sockets:{userId} socketId
     │                  │─────────────────>│
     │                  │                  │
     │                  │ 4. Check remaining sockets
     │                  │    SCARD user_sockets:{userId}
     │                  │<─────────────────│
     │                  │                  │
     │                  │ 5. If count === 0:
     │                  │    - SREM online_users userId
     │                  │    - SET presence:{userId} offline
     │                  │─────────────────>│
     │                  │                  │
     │                  │ 6. Broadcast 'presence:updated'
     │                  │    { userId, status: 'offline' }
     │                  │    to all connected users
     │                  │                  │
     │                  │ 7. Leave all Socket.IO rooms
     │                  │    socket.rooms.forEach(leave)
```

**Step Details**:

1. **Client Disconnect**: User closes tab, loses network, or explicitly disconnects
2. **Disconnect Event**: Backend Socket.IO server receives `disconnect` event
3. **Remove Socket**: Backend removes socket ID from Redis Set `user_sockets:{userId}`
4. **Check Remaining**: Backend checks if user has other active sockets
5. **Last Socket Cleanup**: If no more sockets, mark user offline in `online_users` and `presence:{userId}`
6. **Broadcast Offline**: Backend notifies all users that this user is now offline
7. **Room Cleanup**: Backend removes socket from all Socket.IO rooms

---

## Summary: Complete Message Journey

**End-to-End Timeline (User A sends message to User B)**:

```
00:00.000 - User A types message and clicks send
00:00.001 - Client A shows optimistic UI ("Sending...")
00:00.002 - Client A emits Socket.IO 'message:send' event
00:00.015 - Backend 1 receives event, validates JWT
00:00.020 - Backend 1 queries PostgreSQL (verify room access)
00:00.025 - Backend 1 writes to ScyllaDB (messages + messages_by_id)
00:00.030 - Backend 1 publishes to Redis pub/sub channel
00:00.031 - Redis broadcasts to Backend 1, 2, 3...
00:00.035 - Backend 1 sends ACK to Client A with real message ID
00:00.036 - Client A replaces temp ID, removes "Sending..." status
00:00.037 - Backend 2 (where Client B is connected) receives Redis event
00:00.038 - Backend 2 emits 'message:new' to Client B via Socket.IO
00:00.040 - Client B receives and displays message
00:00.500 - User B scrolls, message enters viewport
00:00.501 - Client B emits 'message:read'
00:00.510 - Backend writes to message_reads, increments read_count
00:00.515 - Backend broadcasts 'message:read' to room
00:00.520 - Client A updates UI: "Read by 1 person"
```

**Total Time: ~520ms from send to read receipt**

---

## 🚀 Features

### Core Functionality
- **Individual & Group Chat**: Support for one-on-one and group conversations
- **Real-time Messaging**: Powered by Socket.IO with Redis adapter for clustering
- **Multi-Tab/Multi-Device Support**: Seamless experience across multiple tabs and devices
- **Message Editing**: Edit messages with full history tracking (marked as "edited")
- **Rich Content Types**: Support for text, hypertext, markdown, and HTML
- **Online Presence**: Track and display total number of online users
- **Read Receipts**: Accurate tracking of who has read messages (see details below)
- **Real-time Inbox Updates**: Live updates when new messages arrive in any room
- **Room Sorting**: Inbox automatically sorted by latest activity
- **Message Acknowledgements**: Retry logic with 5-second timeout

### Read Receipt System (Detailed)
The read receipt system accurately tracks who has read each message:

- **Only In-Room Users Counted**: Users are only counted as "read" when they are actively viewing the room
- **Inbox Users Not Counted**: Users browsing the inbox page do NOT receive `message:new` events and are not counted
- **Socket.IO Room Management**: Users join/leave Socket.IO rooms when entering/exiting chat rooms
- **Event Listener Cleanup**: Proper cleanup when navigating away prevents phantom reads
- **Timestamp-Based Calculation**: Uses `last_read_at` timestamp to determine if a user has read messages
- **Cascading Reads**: Reading a newer message automatically counts as reading all older messages
- **Persistent Storage**: Read status stored in ScyllaDB `user_last_read` table
- **Real-time Broadcast**: Read count updates broadcast to all users in the room

### Real-time Inbox Updates
- **Live Message Previews**: New messages appear instantly in inbox without refresh
- **Room Invitation Alerts**: Instant notification when added to a new room
- **Smart Sorting**: Rooms automatically reorder by latest message time
- **Duplicate Prevention**: Guards against duplicate room entries
- **Sender Information**: Shows who sent the latest message in each room

### Architecture & Scalability
- **Clean Architecture**: Separation of concerns with domain, application, infrastructure, and presentation layers
- **Dependency Injection**: Using InversifyJS for better testability and maintainability
- **Horizontal Scaling**: Multiple Node.js instances with Nginx load balancer
- **Redis Adapter**: Enables message broadcasting across server instances
- **Database Strategy**:
  - **Redis**: Hot data (sessions, presence, online status)
  - **ScyllaDB**: Cold data (messages, optimized for write-heavy workload)
  - **PostgreSQL**: Normal data (users, rooms, relationships)

### Reliability & Connection
- **JWT Authentication**: Secure handshake validation
- **Connection State Recovery**: Buffers missed packets during brief disconnects
- **Heartbeat/Health Check**: Monitor connection health
- **Graceful Shutdown**: Handles server restarts without killing active conversations
- **Offline Queueing**: Push notifications via Kafka when users are offline
- **Optimistic UI**: Immediate feedback with "Sending..." status

## 🛠️ Tech Stack

### Backend
- **Framework**: Fastify (Node.js, TypeScript)
- **Real-time**: Socket.IO with Redis adapter
- **Architecture**: Clean Architecture with 4 layers
- **Databases**:
  - **Redis** (hot data - sessions, presence, cache)
  - **ScyllaDB** (cold data - messages, write-optimized)
  - **PostgreSQL** (relational data - users, rooms, members)
- **Message Queue**: Kafka (async background jobs)
- **DI Container**: InversifyJS (dependency injection)
- **Load Balancer**: Nginx (reverse proxy, sticky sessions)
- **Validation**: Zod (schema validation)
- **Security**: JWT, bcryptjs
- **Logging**: Pino (structured logging)

### Frontend
- **Framework**: Next.js 14 (React 18)
- **State Management**: Zustand
- **Styling**: Tailwind CSS
- **Real-time**: Socket.IO Client
- **HTTP Client**: Axios
- **Markdown**: react-markdown
- **Date Formatting**: date-fns
- **Pages**: Login/Register, Inbox, Chat Room

## 📁 Project Structure

\`\`\`
backend/
├── src/
│   ├── domain/              # Domain entities and interfaces
│   │   ├── entities/        # Business entities
│   │   └── repositories/    # Repository interfaces
│   ├── application/         # Application business logic
│   │   ├── services/        # Business services
│   │   └── use-cases/       # Use case implementations
│   ├── infrastructure/      # External concerns
│   │   ├── database/        # Database clients and repositories
│   │   │   ├── postgres/
│   │   │   ├── redis/
│   │   │   └── scylla/
│   │   ├── messaging/       # Kafka producer/consumer
│   │   ├── socket/          # Socket.IO service
│   │   ├── config/          # Configuration
│   │   └── logging/         # Logger
│   ├── presentation/        # Presentation layer
│   │   ├── http/            # HTTP controllers
│   │   └── socket/          # Socket.IO controllers
│   Quick Start (5 Minutes)

See **[QUICKSTART.md](QUICKSTART.md)** for detailed step-by-step instructions.

### Prerequisites
- Node.js 20+
- Docker Desktop (for databases)
- 8GB RAM minimum
- macOS, Linux, or Windows with WSL2

### Installation

1. **Clone the repository**:
\`\`\`bash
git clone <repository-url>
cd poc-modern-chat
\`\`\`

2. **Start infrastructure**:
\`\`\`bash
docker-compose up -d postgres redis scylladb kafka zookeeper
\`\`\`

3. **Initialize databases** (wait 60 seconds after step 2):
\`\`\`bash
# PostgreSQL
docker exec -i chat-postgres psql -U postgres -c "CREATE DATABASE chat_db;"
docker exec -i chat-postgres psql -U postgres -d chat_db < backend/infrastructure/database/migrations/postgres/001_init.sql

# ScyllaDB
docker exec -i chat-scylladb cqlsh < backend/infrastructure/database/migrations/scylla/001_init.cql
\`\`\`

4. **Install and run backend**:
\`\`\`bash
cd backend
cp .env.example .env  # Use default values for local development
npm install
npm run dev
\`\`\`

5. **Install and run frontend** (new terminal):
\`\`\`bash
cd frontend
npm install
npm run dev
\`\`\`

6. **Access the application**:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001/health

### Production Deployment

For production deployment with horizontal scaling:

\`\`\`bash
# Build and start full stack with load balancer
docker-compose up -d

# This starts:
# - 2 backend instances
# - PostgreSQL database
# - Redis for sessions & pub/sub
# - ScyllaDB for messages
# - Kafka + Zookeeper for async jobs
# - Nginx load balancer (port 80)
\`\`\`

Access via: http://localhost (Nginx will load balance requests)
docker-compose up -d
\`\`\`

This will start:
- 2 backend instances
- PostgreSQL
- Redis
- ScyllaDB
- Kafka + Zookeeper
- Nginx load balancer

## 🔌 API Endpoints

### Authentication
- \`POST /api/auth/register\` - Register new user
- \`POST /api/auth/login\` - Login user
- \`GET /api/auth/me\` - Get current user

### Rooms
- \`POST /api/rooms\` - Create room
- \`GET /api/rooms\` - Get user's rooms
- \`GET /api/rooms/:roomId\` - Get room details
- \`GET /api/rooms/:roomId/members\` - Get room members
- \`POST /api/rooms/:roomId/members\` - Add member to room

### Messages
- \`GET /api/rooms/:roomId/messages\` - Get messages (with pagination)
- \`GET /api/messages/:messageId/history\` - Get edit history
- \`GET /api/messages/:messageId/reads\` - Get read count

### Users
- \`GET /api/users/online\` - Get online users count

## 🔌 Socket.IO Events

### Client → Server
- \`message:send\` - Send new message
- \`message:edit\` - Edit message
- \`message:read\` - Mark message as read
- \`room:join\` - Join room
- \`room:leave\` - Leave room
- \`typing:start\` - Start typing indicator
- \`typing:stop\` - Stop typing indicator

### Server → Client
- \`message:new\` - New message received
- \`message:edited\` - Message was edited
- \`message:read\` - Message read status update
- \`online:count\` - Online users count update
- \`typing:start\` - User started typing
- \`typing:stop\` - User stopped typing

## 🏗️ Architecture Highlights
 Layer**: 
   - Pure business entities (User, Room, Message)
   - Repository interfaces (contracts)
   - No external dependencies

2. **Application Layer**: 
   - Use cases (LoginUseCase, SendMessageUseCase)
   - Business services (AuthService, MessageService)
   - Application-specific business rules

3. **Infrastructure Layer**: 
   - Database implementations (PostgreSQL, ScyllaDB, Redis)
   - External service adapters (Kafka, Socket.IO)
   - Framework-specific code

4. **Presentation Layer**: 
   - HTTP controllers (Fastify routes)
   - Socket.IO event handlers
### Authentication & Authorization
- **JWT Tokens**: Secure, stateless authentication
- **Password Hashing**: bcrypt with salt rounds
- **Token Validation**: On every HTTP request and Socket.IO connection
- **Session Management**: Redis-based with TTL

### Network Security
- **CORS**: Configured origins, credentials support
- **Rate Limiting**: Nginx (100 req/s per IP)
- **Connection Limits**: Max 10 concurrent per IP
- **Input Validation**: Zod schemas for all endpoints

### Data Security
- **SQL Injection**: Parameterized queries only
- **XSS Protection**: Content sanitization for HTML messages
- **Sensitive Data**: Passwords never logged or exposed

## 📊 Monitoring & Logging

### Structured Logging (Pino)
```json
{
  "level": "info",
  "time": 1642680000000,
  "msg": "Message sent",
  "messageId": "uuid",
  "roomId": "uuid",
  "userId": "uuid"
}
```

### Metrics to Monitor
- **Real-time**: Active connections, online users
- **Performance**: Message latency, API response times
- **Resources**: Memory, CPU per instance
- **Database**: Query performance, connection pool
- **Errors**: Failed messages, connection drops

### Log Locations
- **Backend**: Console (dev), stdout (prod)
- **Nginx**: `/var/log/nginx/access.log`, `error.log`
- **Database**: Docker logs (`docker-compose logs [service]`)

## 🧪 Testing

### Run Tests
\`\`\`bash
# Backend unit tests
cd backend
npm test

# Integration tests
npm run test:integration

# Frontend tests
cd frontend
npm test
\`\`\`

### Test Coverage
- Unit tests for services and use cases
- Integration tests for API endpoints
- Socket.IO event handler tests
- Database repository tests

## 🚀 Deployment Guide

### Environment Variables (Production)

\`\`\`env
# Critical: Change these!
NODE_ENV=production
JWT_SECRET=<strong-random-32-char-minimum>
POSTGRES_PASSWORD=<strong-password>
REDIS_PASSWORD=<strong-password>

# Optional: Adjust based on load
CLUSTER_WORKERS=4
SOCKET_PING_TIMEOUT=60000
\`\`\`

### Scaling Considerations

**Horizontal Scaling (Add more backend instances)**:
\`\`\`yaml
# docker-compose.yml
backend-3:
  build: ./backend
  environment:
    - PORT=3001
    # ... same config
\`\`\`

**Database Scaling**:
- **PostgreSQL**: Read replicas for analytics
- **ScyllaDB**: Add nodes to cluster (3+ recommended)
- **Redis**: Redis Cluster for high availability

### Health Checks

- **Backend**: `GET /health` → `{"status":"ok"}`
- **Database**: Connection pool monitoring
- **Nginx**: `GET /` should route to backend

## 📈 Performance Benchmarks

**Expected Performance** (single instance):
- Concurrent connections: 10,000+
- Messages/second: 5,000+
- Message latency: <50ms (p95)
- API response time: <100ms (p95)

**Optimizations Applied**:
- Connection pooling (PostgreSQL: 20, Redis: keepalive)
- ScyllaDB time-window compaction
- Nginx keepalive, gzip compression
- Socket.IO transport optimization

## 🗺️ Roadmap

### Planned Features
- [ ] File/image attachments
- [ ] Voice/video calls (WebRTC)
- [ ] Message reactions
- [ ] Thread replies
- [ ] Search functionality
- [ ] User blocking
- [ ] Message encryption (E2E)
- [ ] Admin dashboard
- [ ] Analytics & insights

### Known Limitations
- Messages cannot be deleted (only edited)
- Maximum file size: 10MB
- No built-in moderation tools
- Single region deployment (no geo-distribution)

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Standards
- TypeScript strict mode
- ESLint configuration
- Prettier formatting
- Clean architecture principles
- Unit tests for new features

## 📝 License

MIT License - see [LICENSE](LICENSE) file for details

## 👥 Authors

Built with ❤️ for production enterprise use

## 📞 Support

- **Documentation**: See [QUICKSTART.md](QUICKSTART.md)
- **Issues**: GitHub Issues
- **Discussions**: GitHub Discussions

---

**⭐ If this project helps you, please star it on GitHub!**
**Data Flow**:
- Write messages → ScyllaDB (fast writes, partitioned by room+time)
- Read presence → Redis (sub-millisecond latency)
- Join rooms → PostgreSQL (transaction safety)

### Reliability Features

| Feature | Implementation | Benefit |
|---------|---------------|---------|
| **Connection Recovery** | Socket.IO state recovery (2 min buffer) | Seamless reconnection after brief disconnects |
| **Message ACKs** | 5-second timeout with retry | Guaranteed delivery to server |
| **Optimistic UI** | Show "sending..." immediately | Better UX, feels instant |
| **Graceful Shutdown** | SIGTERM handler, connection drain | Zero message loss during deploys |
| **Heartbeat** | Socket.IO ping/pong (25s interval) | Detect dead connections |sions
- **Cold Data (ScyllaDB)**: Messages with time-series optimization
- **Relational Data (PostgreSQL)**: Users, rooms, memberships

## 🔒 Security

- JWT-based authentication
- Password hashing with bcrypt
- CORS protection
- Rate limiting via Nginx
- Input validation with Zod

## 📊 Monitoring & Logging

- Structured logging with Pino
- Request/response logging
- Error tracking
- Performance monitoring ready

## 🧪 Testing

\`\`\`bash
npm test
\`\`\`

## 📝 License

MIT

## 🤝 Contributing

Contributions welcome! Please read our contributing guidelines first.
