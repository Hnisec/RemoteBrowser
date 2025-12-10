# Multi-Session Support - Testing Guide (Phase 1)

This document describes how to test the multi-session support features in Steel Browser.

## Overview

Steel Browser now supports multiple concurrent browser sessions, allowing multiple users to use the browser simultaneously.

## Environment Variables

Create a `.env` file with the following configuration:

```bash
# Maximum number of concurrent sessions (default: 10)
MAX_CONCURRENT_SESSIONS=10

# Idle session timeout in milliseconds (default: 30 minutes)
SESSION_IDLE_TIMEOUT_MS=1800000

# Session store type: memory (Phase 1) or redis (Phase 2)
SESSION_STORE_TYPE=memory

# For Phase 2 (future):
# REDIS_URL=redis://localhost:6379
# NODE_ID=steel-1
```

## API Testing

### 1. Start the Server

```bash
cd api
npm run dev
```

### 2. Create Multiple Sessions

**Session 1:**
```bash
curl -X POST http://localhost:3000/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{}'
```

Response:
```json
{
  "id": "abc-123",
  "status": "live",
  "websocketUrl": "ws://localhost:3000",
  "debugUrl": "http://localhost:3000/v1/sessions/debug?sessionId=abc-123",
  ...
}
```

**Session 2:**
```bash
curl -X POST http://localhost:3000/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{}'
```

Response:
```json
{
  "id": "def-456",
  "status": "live",
  ...
}
```

### 3. List All Active Sessions

```bash
curl http://localhost:3000/v1/sessions
```

Response:
```json
{
  "sessions": [
    {
      "id": "abc-123",
      "status": "live",
      "duration": 12345,
      ...
    },
    {
      "id": "def-456",
      "status": "live",
      "duration": 6789,
      ...
    }
  ]
}
```

### 4. Get Specific Session Details

```bash
curl http://localhost:3000/v1/sessions/abc-123
```

### 5. Get Session Metrics (Monitoring)

```bash
curl http://localhost:3000/v1/sessions/metrics
```

Response:
```json
{
  "activeSessions": 2,
  "maxSessions": 10,
  "utilizationPercent": 20,
  "memoryUsage": {
    "rss": 123456789,
    "heapTotal": 45678901,
    "heapUsed": 34567890,
    ...
  },
  "pastSessionsCount": 0
}
```

### 6. End a Specific Session

```bash
curl -X POST http://localhost:3000/v1/sessions/abc-123/release
```

Response:
```json
{
  "success": true,
  "id": "abc-123",
  "status": "released",
  "duration": 45678,
  ...
}
```

### 7. Test Concurrent Limit

Try to create more sessions than `MAX_CONCURRENT_SESSIONS`:

```bash
# Assuming MAX_CONCURRENT_SESSIONS=2
# After creating 2 sessions, try creating a 3rd:

curl -X POST http://localhost:3000/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{}'
```

Expected Response (HTTP 500):
```json
{
  "success": false,
  "message": "Maximum concurrent sessions (2) reached. Please release an existing session or increase the limit."
}
```

## Testing Idle Session Cleanup

1. Create a session
2. Wait for the idle timeout period (default 30 minutes, or set `SESSION_IDLE_TIMEOUT_MS` to a lower value like 60000 for 1 minute)
3. Check the logs - you should see:
   ```
   [SessionService] Found idle sessions, cleaning up
   [SessionService] Cleaned up idle session
   ```

## Automated Testing Script

Create a test script `test-multi-session.sh`:

```bash
#!/bin/bash

BASE_URL="http://localhost:3000/v1"

echo "=== Testing Multi-Session Support ==="

# Create 3 sessions
echo -e "\n1. Creating 3 sessions..."
SESSION1=$(curl -s -X POST $BASE_URL/sessions -H "Content-Type: application/json" -d '{}' | jq -r '.id')
echo "Session 1 ID: $SESSION1"

SESSION2=$(curl -s -X POST $BASE_URL/sessions -H "Content-Type: application/json" -d '{}' | jq -r '.id')
echo "Session 2 ID: $SESSION2"

SESSION3=$(curl -s -X POST $BASE_URL/sessions -H "Content-Type: application/json" -d '{}' | jq -r '.id')
echo "Session 3 ID: $SESSION3"

# List all sessions
echo -e "\n2. Listing all sessions..."
curl -s $BASE_URL/sessions | jq '.sessions[] | {id, status, duration}'

# Get metrics
echo -e "\n3. Getting metrics..."
curl -s $BASE_URL/sessions/metrics | jq '{activeSessions, maxSessions, utilizationPercent}'

# Get specific session details
echo -e "\n4. Getting details for Session 1..."
curl -s $BASE_URL/sessions/$SESSION1 | jq '{id, status, userAgent}'

# End Session 2
echo -e "\n5. Ending Session 2..."
curl -s -X POST $BASE_URL/sessions/$SESSION2/release | jq '{success, id, status}'

# List sessions again
echo -e "\n6. Listing sessions after ending Session 2..."
curl -s $BASE_URL/sessions | jq '.sessions[] | {id, status}'

# Clean up remaining sessions
echo -e "\n7. Cleaning up remaining sessions..."
curl -s -X POST $BASE_URL/sessions/$SESSION1/release > /dev/null
curl -s -X POST $BASE_URL/sessions/$SESSION3/release > /dev/null

echo -e "\n=== Test Complete ==="
```

Make it executable and run:
```bash
chmod +x test-multi-session.sh
./test-multi-session.sh
```

## Expected Behavior

✅ **Should Work:**
- Creating up to MAX_CONCURRENT_SESSIONS sessions
- Each session gets its own independent browser instance
- Sessions can be managed independently (get details, end session)
- Idle sessions are automatically cleaned up
- Metrics endpoint shows accurate session counts
- Memory usage scales linearly with session count

❌ **Should Fail Gracefully:**
- Creating sessions beyond MAX_CONCURRENT_SESSIONS
- Accessing non-existent session IDs
- Ending already-ended sessions

## Performance Testing

Monitor system resources:

```bash
# Watch metrics in real-time
watch -n 1 'curl -s http://localhost:3000/v1/sessions/metrics | jq'

# Monitor system resources
htop  # or top
```

Expected resource usage per session:
- **CPU**: 0.5-1 core
- **Memory**: 500MB - 1GB

## Troubleshooting

### Issue: Sessions not being created

**Check logs:**
```bash
# In api directory
tail -f logs/app.log
```

Look for errors like:
- Browser launch failures
- Port conflicts
- Permission issues

### Issue: Memory leaks

**Monitor memory over time:**
```bash
# Create, use, and end sessions repeatedly
for i in {1..10}; do
  SID=$(curl -s -X POST http://localhost:3000/v1/sessions -d '{}' | jq -r '.id')
  sleep 5
  curl -s -X POST http://localhost:3000/v1/sessions/$SID/release
  curl -s http://localhost:3000/v1/sessions/metrics | jq '.memoryUsage.heapUsed'
done
```

Heap usage should stabilize after garbage collection.

### Issue: Idle cleanup not working

**Test with short timeout:**
```bash
# Set in .env
SESSION_IDLE_TIMEOUT_MS=60000  # 1 minute

# Create session and wait
SID=$(curl -s -X POST http://localhost:3000/v1/sessions -d '{}' | jq -r '.id')
echo "Created session $SID, waiting 2 minutes..."
sleep 120
curl -s http://localhost:3000/v1/sessions/$SID
# Should return 404
```

## Next Steps (Phase 2)

When scaling to multiple instances:
1. Install Redis: `docker run -d --name redis -p 6379:6379 redis:alpine`
2. Update `.env`:
   ```
   SESSION_STORE_TYPE=redis
   REDIS_URL=redis://localhost:6379
   NODE_ID=steel-1
   ```
3. Deploy multiple instances
4. Configure Nginx load balancer with session affinity
