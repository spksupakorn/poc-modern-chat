# Quick Start Guide

## 🚀 Getting Started in 5 Minutes

### 1. Prerequisites
Ensure you have installed:
- Node.js 20+
- Docker Desktop (for running databases)

### 2. Clone and Setup

\`\`\`bash
cd poc-modern-chat
\`\`\`

### 3. Start Infrastructure

\`\`\`bash
# Start all required services (PostgreSQL, Redis, ScyllaDB, Kafka)
docker-compose up -d postgres redis scylladb zookeeper kafka
\`\`\`

Wait 30 seconds for services to fully start.

### 4. Initialize Databases

**PostgreSQL:**
\`\`\`bash
# Create database and run migrations
docker exec -i chat-postgres psql -U postgres -c "CREATE DATABASE chat_db;"
docker exec -i chat-postgres psql -U postgres -d chat_db < backend/infrastructure/database/migrations/postgres/001_init.sql
\`\`\`

**ScyllaDB:**
\`\`\`bash
# Wait for ScyllaDB to be ready (about 1 minute)
sleep 60

# Create keyspace and tables
docker exec -i chat-scylladb cqlsh < backend/infrastructure/database/migrations/scylla/001_init.cql
\`\`\`

### 5. Install Dependencies

\`\`\`bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
\`\`\`

### 6. Configure Environment

\`\`\`bash
# Backend
cd backend
cp .env.example .env
\`\`\`

The default .env.example values work with Docker Compose setup!

### 7. Start Application

**Terminal 1 - Backend:**
\`\`\`bash
cd backend
npm run dev
\`\`\`

**Terminal 2 - Frontend:**
\`\`\`bash
cd frontend
npm run dev
\`\`\`

### 8. Access Application

Open your browser and go to: **http://localhost:3000**

## 🧪 Test the System

### Create Test Users

1. **Register User 1:**
   - Username: alice
   - Email: alice@example.com
   - Password: password123
   - Display Name: Alice

2. **Open in Incognito/Private Window and Register User 2:**
   - Username: bob
   - Email: bob@example.com
   - Password: password123
   - Display Name: Bob

### Test Features

1. **Create a Room** (as Alice):
   - Click "New Chat"
   - Name: "General Chat"
   - Create

2. **Send Messages:**
   - Try different content types (Text, Markdown, HTML)
   - See real-time delivery

3. **Multi-Device Support:**
   - Open Alice's account in another tab
   - Send message from one tab
   - See it appear in both tabs instantly

4. **Edit Messages:**
   - Click "Edit" on your message
   - Modify content
   - See "(edited)" marker
   - Click "History" to view edit history

5. **Typing Indicators:**
   - Start typing in one window
   - See "typing..." indicator in other window

6. **Online Status:**
   - Watch online user count update as users login/logout

## 🔧 Troubleshooting

### Database Connection Issues

\`\`\`bash
# Check if services are running
docker-compose ps

# View logs
docker-compose logs postgres
docker-compose logs scylladb
docker-compose logs redis
\`\`\`

### ScyllaDB Not Ready

ScyllaDB takes time to initialize. If you see connection errors:

\`\`\`bash
# Wait and check status
docker-compose logs scylladb | grep "Starting listening"
\`\`\`

Wait until you see "Starting listening for CQL clients..."

### Port Conflicts

If ports 3000 or 3001 are in use:

**Backend** - Edit \`backend/.env\`:
\`\`\`
PORT=3002
\`\`\`

**Frontend** - Run on different port:
\`\`\`bash
PORT=3010 npm run dev
\`\`\`

## 📊 Production Deployment

### Using Docker Compose (Full Stack)

\`\`\`bash
# Build and start everything including 2 backend instances + Nginx
docker-compose up -d

# Access via Nginx load balancer
# Application: http://localhost
# Backend API: http://localhost/api
\`\`\`

### Environment Variables for Production

Update \`backend/.env\`:

\`\`\`env
NODE_ENV=production
JWT_SECRET=your-super-secret-production-key-min-32-chars
POSTGRES_PASSWORD=strong-production-password
REDIS_PASSWORD=strong-redis-password
\`\`\`

## 🔍 Architecture Overview

\`\`\`
Frontend (Next.js) → Nginx → Backend Instances (Fastify + Socket.IO)
                                    ↓
                              Redis Adapter
                                    ↓
                    ┌───────────────┴───────────────┐
                    ↓               ↓               ↓
                PostgreSQL      ScyllaDB        Redis
                (Users,         (Messages)      (Sessions,
                 Rooms)                         Presence)
\`\`\`

## 📝 Key Features Implemented

✅ **Multi-Device Support**: Same user can be online from multiple tabs/devices  
✅ **Message Acknowledgements**: 5-second retry logic  
✅ **Optimistic UI**: Instant feedback with "Sending..." status  
✅ **Message Editing**: Full edit history tracking  
✅ **Rich Content**: Text, Markdown, HTML support  
✅ **Online Presence**: Real-time online user count  
✅ **Read Receipts**: Track who read each message  
✅ **Typing Indicators**: See when users are typing  
✅ **Connection Recovery**: Automatic reconnection with state recovery  
✅ **Horizontal Scaling**: Redis adapter for multiple backend instances  
✅ **Clean Architecture**: Domain, Application, Infrastructure, Presentation layers  
✅ **Dependency Injection**: InversifyJS for better testability  
✅ **Background Processing**: Kafka for push notifications  

## 🛠️ Development Tools

\`\`\`bash
# View logs in real-time
docker-compose logs -f

# Stop all services
docker-compose down

# Reset everything (WARNING: deletes all data)
docker-compose down -v

# Rebuild backend container
docker-compose up -d --build backend-1 backend-2
\`\`\`

## 📚 API Documentation

See [README.md](README.md) for complete API and Socket.IO event documentation.

## 🤝 Need Help?

Check the logs:
- Backend: Check terminal running \`npm run dev\`
- Frontend: Check browser console (F12)
- Docker: \`docker-compose logs [service-name]\`

Common issues are usually:
1. Services not fully started (wait 1-2 minutes)
2. Database migrations not run
3. Port conflicts
