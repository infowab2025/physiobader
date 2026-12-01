/* Realtime layer: minimal Server-Sent Events registry (no external dependency).
 *
 * The backend keeps an in-memory map of open SSE connections per user id.
 * Any service (messages, notifications, appointments, ...) can push an event
 * to a connected user with `emitToUser(userId, event, payload)`.
 *
 * The frontend consumes the stream at GET /api/events/stream?token=<jwt>.
 */

const clients = new Map(); // userId (string) -> Set<res>

const HEARTBEAT_INTERVAL_MS = Number(process.env.REALTIME_HEARTBEAT_MS || 25000);

let heartbeatTimer = null;

const startHeartbeat = () => {
  if (heartbeatTimer) return;
  heartbeatTimer = setInterval(() => {
    if (clients.size === 0) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
      return;
    }
    for (const res of clients.values()) {
      for (const connection of res) {
        try {
          connection.write(': ping\n\n');
        } catch (error) {
          // The close handler will clean up the dead connection.
        }
      }
    }
  }, HEARTBEAT_INTERVAL_MS);
  if (heartbeatTimer.unref) heartbeatTimer.unref();
};

const addClient = (userId, res) => {
  const key = String(userId);
  if (!clients.has(key)) {
    clients.set(key, new Set());
  }
  clients.get(key).add(res);
  startHeartbeat();
};

const removeClient = (userId, res) => {
  const key = String(userId);
  const set = clients.get(key);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) {
    clients.delete(key);
  }
};

const writeEvent = (res, event, data) => {
  try {
    if (event) res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
    return true;
  } catch (error) {
    return false;
  }
};

const emitToUser = (userId, event, data) => {
  if (!userId) return 0;
  const set = clients.get(String(userId));
  if (!set || set.size === 0) return 0;
  let delivered = 0;
  for (const res of set) {
    if (writeEvent(res, event, data)) delivered += 1;
  }
  return delivered;
};

const emitToUsers = (userIds, event, data) => {
  if (!Array.isArray(userIds)) return 0;
  return userIds.reduce((total, id) => total + emitToUser(id, event, data), 0);
};

const connectedUserIds = () => Array.from(clients.keys());

const isOnline = (userId) => Boolean(clients.get(String(userId))?.size);

module.exports = {
  addClient,
  removeClient,
  emitToUser,
  emitToUsers,
  connectedUserIds,
  isOnline
};
