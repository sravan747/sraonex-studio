import crypto from 'node:crypto';
import type http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

type RoomRole = 'host' | 'editor' | 'viewer';

interface PeerRecord {
  id: string;
  name: string;
  color: string;
  role: RoomRole;
  micOn: boolean;
  camOn: boolean;
  editRequested: boolean;
  joinedAt: number;
  ws: WebSocket;
  rateWindow: number[];
  chatWindow: number[];
  alive: boolean;
}

interface ChatRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  ts: number;
  system?: boolean;
}

interface RoomRecord {
  id: string;
  hostTokenHash: string;
  passcodeSalt: string | null;
  passcodeHash: string | null;
  locked: boolean;
  project: Record<string, unknown>;
  currentTime: number;
  activeCameraId: string | null;
  peers: Map<string, PeerRecord>;
  chat: ChatRecord[];
  createdAt: number;
  emptyTimer: NodeJS.Timeout | null;
}

const ROOM_ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_COLORS = ['#E07A2E', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6'];
const MAX_ROOMS = 100;
const MAX_PEERS_PER_ROOM = 12;
const MAX_CHAT_HISTORY = 60;
const MAX_PROJECT_JSON_BYTES = 180_000;
const EMPTY_ROOM_TTL_MS = 2 * 60 * 1000;

const rooms = new Map<string, RoomRecord>();

function generateRoomId(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(8);
    let out = '';
    for (let i = 0; i < 8; i++) {
      out += ROOM_ID_CHARS[bytes[i] % ROOM_ID_CHARS.length];
    }
    if (!rooms.has(out)) return out;
  }
  return crypto.randomBytes(5).toString('hex').toUpperCase().slice(0, 8);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 32).toString('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function cleanText(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  return cleaned.slice(0, maxLen) || fallback;
}

function cleanRoomId(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12);
}

function sanitizeProjectSnapshot(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  if (!Array.isArray(p.elements) || !Array.isArray(p.walls) || !Array.isArray(p.roads) || !Array.isArray(p.keyframes)) {
    return null;
  }
  let serialized = '';
  try {
    serialized = JSON.stringify(raw);
  } catch {
    return null;
  }
  if (serialized.length > MAX_PROJECT_JSON_BYTES) return null;
  const clampedTime = typeof p.duration === 'number' && Number.isFinite(p.duration)
    ? Math.max(1, Math.min(600, p.duration))
    : 8;
  return {
    id: cleanText(p.id, 'room-project', 64),
    name: cleanText(p.name, 'Shared Studio Scene', 80),
    fps: p.fps === 24 || p.fps === 25 || p.fps === 30 ? p.fps : 24,
    duration: clampedTime,
    environment: typeof p.environment === 'string' ? p.environment : 'soundstage',
    floorMaterial: typeof p.floorMaterial === 'string' ? p.floorMaterial : 'concrete',
    ambientLight:
      typeof p.ambientLight === 'number' && Number.isFinite(p.ambientLight)
        ? Math.max(0.05, Math.min(2, p.ambientLight))
        : 0.6,
    elements: p.elements.slice(0, 200),
    walls: p.walls.slice(0, 160),
    roads: p.roads.slice(0, 80),
    keyframes: p.keyframes.slice(0, 600),
    updatedAt: Date.now(),
  };
}

function serializePeers(room: RoomRecord) {
  return Array.from(room.peers.values()).map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    role: p.role,
    micOn: p.micOn,
    camOn: p.camOn,
    editRequested: p.editRequested,
    joinedAt: p.joinedAt,
  }));
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(room: RoomRecord, payload: Record<string, unknown>, excludePeerId?: string) {
  const encoded = JSON.stringify(payload);
  for (const peer of room.peers.values()) {
    if (excludePeerId && peer.id === excludePeerId) continue;
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(encoded);
    }
  }
}

function pushSystemMessage(room: RoomRecord, text: string) {
  const msg: ChatRecord = {
    id: `sys-${crypto.randomBytes(6).toString('hex')}`,
    senderId: 'system',
    senderName: 'Room',
    senderColor: '#E07A2E',
    text: text.slice(0, 200),
    ts: Date.now(),
    system: true,
  };
  room.chat.push(msg);
  if (room.chat.length > MAX_CHAT_HISTORY) {
    room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
  }
  broadcast(room, { type: 'chat:message', message: msg });
}

function broadcastRoomState(room: RoomRecord) {
  broadcast(room, {
    type: 'room:state',
    roomId: room.id,
    locked: room.locked,
    hasPasscode: Boolean(room.passcodeHash),
    peers: serializePeers(room),
  });
}

function checkRateLimit(windowArr: number[], maxCount: number, windowMs: number): boolean {
  const now = Date.now();
  while (windowArr.length > 0 && now - windowArr[0] > windowMs) {
    windowArr.shift();
  }
  if (windowArr.length >= maxCount) return false;
  windowArr.push(now);
  return true;
}

function removePeerFromRoom(room: RoomRecord, peerId: string, reason?: string) {
  const peer = room.peers.get(peerId);
  if (!peer) return;
  room.peers.delete(peerId);

  if (room.peers.size === 0) {
    if (room.emptyTimer) clearTimeout(room.emptyTimer);
    room.emptyTimer = setTimeout(() => {
      if (rooms.get(room.id)?.peers.size === 0) {
        rooms.delete(room.id);
      }
    }, EMPTY_ROOM_TTL_MS);
    return;
  }

  // Promote a new host if the host explicitly left
  if (peer.role === 'host') {
    const remaining = Array.from(room.peers.values());
    const nextHost =
      remaining.find((p) => p.role === 'editor') ?? remaining[0];
    if (nextHost) {
      nextHost.role = 'host';
      nextHost.editRequested = false;
      sendJson(nextHost.ws, {
        type: 'edit:updated',
        selfRole: 'host',
        peerId: nextHost.id,
        role: 'host',
        message: 'You are now the room host.',
      });
      pushSystemMessage(room, `${nextHost.name} is now the host.`);
    }
  }

  pushSystemMessage(room, reason ? `${peer.name} ${reason}.` : `${peer.name} left the room.`);
  broadcastRoomState(room);
}

export function getCollabRoomStats() {
  return {
    activeRooms: rooms.size,
  };
}

function normalizeHost(raw: string): string {
  return raw.trim().toLowerCase().replace(/:(80|443)$/, '');
}

function getAllowedOrigins(): Set<string> {
  const raw = process.env.COLLAB_ALLOWED_ORIGINS || '';
  const set = new Set<string>();
  for (const entry of raw.split(',')) {
    const trimmed = entry.trim().replace(/\/+$/, '');
    if (trimmed) set.add(trimmed.toLowerCase());
  }
  return set;
}

function isOriginAllowed(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // Non-browser or same-origin tools

  const normalizedOrigin = origin.trim().replace(/\/+$/, '').toLowerCase();
  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.has(normalizedOrigin)) {
    return true;
  }

  const hostHeader = normalizeHost(
    String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0]
  );
  if (!hostHeader) return false;
  try {
    return normalizeHost(new URL(origin).host) === hostHeader;
  } catch {
    return false;
  }
}

export function attachCollabWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 220 * 1024,
  });

  server.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');
      if (reqUrl.pathname !== '/ws/room') return;
      if (!isOriginAllowed(req)) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const peer of room.peers.values()) {
        if (!peer.alive) {
          peer.ws.terminate();
          removePeerFromRoom(room, peer.id, 'disconnected');
          continue;
        }
        peer.alive = false;
        peer.ws.ping();
      }
    }
  }, 25_000);

  wss.on('close', () => clearInterval(heartbeat));
  server.on('close', () => {
    clearInterval(heartbeat);
    wss.close();
  });

  wss.on('connection', (ws) => {
    let activeRoom: RoomRecord | null = null;
    let activePeer: PeerRecord | null = null;
    const authAttempts: number[] = [];

    ws.on('pong', () => {
      if (activePeer) activePeer.alive = true;
    });

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data)) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'room:error', message: 'Invalid message format.' });
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'ping') {
        if (activePeer) activePeer.alive = true;
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (type === 'room:create') {
        if (!checkRateLimit(authAttempts, 8, 15_000)) {
          sendJson(ws, { type: 'room:error', message: 'Too many room requests. Please wait a moment.' });
          return;
        }
        if (rooms.size >= MAX_ROOMS) {
          sendJson(ws, { type: 'room:error', message: 'Server room limit reached. Try again soon.' });
          return;
        }
        const project = sanitizeProjectSnapshot(msg.project);
        if (!project) {
          sendJson(ws, { type: 'room:error', message: 'Could not read scene data for the room.' });
          return;
        }

        // Clean up any previous room membership on this socket
        if (activeRoom && activePeer) {
          removePeerFromRoom(activeRoom, activePeer.id);
          activeRoom = null;
          activePeer = null;
        }

        const roomId = generateRoomId();
        const hostToken = crypto.randomBytes(24).toString('base64url');
        const rawPasscode = typeof msg.passcode === 'string' ? msg.passcode.trim().slice(0, 32) : '';
        const passcodeSalt = rawPasscode ? crypto.randomBytes(16).toString('hex') : null;
        const passcodeHash = rawPasscode && passcodeSalt ? hashPasscode(rawPasscode, passcodeSalt) : null;

        const peerId = `p-${crypto.randomBytes(6).toString('hex')}`;
        const name = cleanText(msg.name, 'Director', 24);
        const peer: PeerRecord = {
          id: peerId,
          name,
          color: PEER_COLORS[0],
          role: 'host',
          micOn: false,
          camOn: false,
          editRequested: false,
          joinedAt: Date.now(),
          ws,
          rateWindow: [],
          chatWindow: [],
          alive: true,
        };

        const room: RoomRecord = {
          id: roomId,
          hostTokenHash: hashToken(hostToken),
          passcodeSalt,
          passcodeHash,
          locked: false,
          project,
          currentTime:
            typeof msg.currentTime === 'number' && Number.isFinite(msg.currentTime)
              ? Math.max(0, Math.min(600, msg.currentTime))
              : 0,
          activeCameraId: typeof msg.activeCameraId === 'string' ? msg.activeCameraId.slice(0, 64) : null,
          peers: new Map([[peerId, peer]]),
          chat: [],
          createdAt: Date.now(),
          emptyTimer: null,
        };

        rooms.set(roomId, room);
        activeRoom = room;
        activePeer = peer;

        sendJson(ws, {
          type: 'room:joined',
          roomId: room.id,
          selfId: peer.id,
          role: peer.role,
          hostToken,
          locked: room.locked,
          hasPasscode: Boolean(room.passcodeHash),
          peers: serializePeers(room),
          chat: room.chat,
          project: room.project,
          currentTime: room.currentTime,
          activeCameraId: room.activeCameraId,
        });
        pushSystemMessage(room, `${peer.name} created the room.`);
        return;
      }

      if (type === 'room:join') {
        if (!checkRateLimit(authAttempts, 8, 15_000)) {
          sendJson(ws, { type: 'room:error', message: 'Too many join attempts. Please wait 15 seconds.' });
          return;
        }
        const roomId = cleanRoomId(msg.roomId);
        const room = rooms.get(roomId);
        if (!room) {
          sendJson(ws, { type: 'room:error', code: 'NOT_FOUND', message: 'Room not found or has expired.' });
          return;
        }
        if (room.peers.size >= MAX_PEERS_PER_ROOM) {
          sendJson(ws, { type: 'room:error', message: 'This room is full (max 12 people).' });
          return;
        }

        const providedHostToken = typeof msg.hostToken === 'string' ? msg.hostToken : '';
        const isRejoiningHost =
          Boolean(providedHostToken) &&
          safeEqualHex(hashToken(providedHostToken), room.hostTokenHash);

        if (room.locked && !isRejoiningHost) {
          sendJson(ws, { type: 'room:error', code: 'LOCKED', message: 'This room is locked by the host.' });
          return;
        }

        if (room.passcodeHash && room.passcodeSalt && !isRejoiningHost) {
          const rawPasscode = typeof msg.passcode === 'string' ? msg.passcode.trim().slice(0, 32) : '';
          if (!rawPasscode || !safeEqualHex(hashPasscode(rawPasscode, room.passcodeSalt), room.passcodeHash)) {
            sendJson(ws, { type: 'room:error', code: 'BAD_PASSCODE', message: 'Incorrect room passcode.' });
            return;
          }
        }

        if (activeRoom && activePeer) {
          removePeerFromRoom(activeRoom, activePeer.id);
          activeRoom = null;
          activePeer = null;
        }

        if (room.emptyTimer) {
          clearTimeout(room.emptyTimer);
          room.emptyTimer = null;
        }

        const peerId = `p-${crypto.randomBytes(6).toString('hex')}`;
        const name = cleanText(msg.name, `Guest ${room.peers.size + 1}`, 24);
        const role: RoomRole = isRejoiningHost ? 'host' : 'viewer';
        const peer: PeerRecord = {
          id: peerId,
          name,
          color: PEER_COLORS[room.peers.size % PEER_COLORS.length],
          role,
          micOn: false,
          camOn: false,
          editRequested: false,
          joinedAt: Date.now(),
          ws,
          rateWindow: [],
          chatWindow: [],
          alive: true,
        };

        room.peers.set(peerId, peer);
        activeRoom = room;
        activePeer = peer;

        sendJson(ws, {
          type: 'room:joined',
          roomId: room.id,
          selfId: peer.id,
          role: peer.role,
          ...(isRejoiningHost ? { hostToken: providedHostToken } : {}),
          locked: room.locked,
          hasPasscode: Boolean(room.passcodeHash),
          peers: serializePeers(room),
          chat: room.chat,
          project: room.project,
          currentTime: room.currentTime,
          activeCameraId: room.activeCameraId,
        });

        pushSystemMessage(room, `${peer.name} joined as ${role}.`);
        broadcastRoomState(room);
        return;
      }

      // All actions below require an active room session
      if (!activeRoom || !activePeer) {
        sendJson(ws, { type: 'room:error', message: 'Join or create a room first.' });
        return;
      }

      const room = activeRoom;
      const peer = activePeer;

      if (type === 'room:leave') {
        removePeerFromRoom(room, peer.id);
        activeRoom = null;
        activePeer = null;
        return;
      }

      if (type === 'scene:sync') {
        if (peer.role === 'viewer') {
          sendJson(ws, { type: 'room:error', message: 'View-only mode. Request edit access from the host.' });
          return;
        }
        if (!checkRateLimit(peer.rateWindow, 25, 1000)) return;
        const sanitized = sanitizeProjectSnapshot(msg.project);
        if (!sanitized) return;

        room.project = sanitized;
        if (typeof msg.currentTime === 'number' && Number.isFinite(msg.currentTime)) {
          room.currentTime = Math.max(0, Math.min(600, msg.currentTime));
        }
        if (typeof msg.activeCameraId === 'string' || msg.activeCameraId === null) {
          room.activeCameraId = typeof msg.activeCameraId === 'string' ? msg.activeCameraId.slice(0, 64) : null;
        }

        broadcast(
          room,
          {
            type: 'scene:remote',
            project: room.project,
            currentTime: room.currentTime,
            activeCameraId: room.activeCameraId,
            byId: peer.id,
            byName: peer.name,
          },
          peer.id
        );
        return;
      }

      if (type === 'scene:camera') {
        if (peer.role === 'viewer') return;
        if (!checkRateLimit(peer.rateWindow, 30, 1000)) return;
        if (typeof msg.currentTime === 'number' && Number.isFinite(msg.currentTime)) {
          room.currentTime = Math.max(0, Math.min(600, msg.currentTime));
        }
        if (typeof msg.activeCameraId === 'string' || msg.activeCameraId === null) {
          room.activeCameraId = typeof msg.activeCameraId === 'string' ? msg.activeCameraId.slice(0, 64) : null;
        }
        broadcast(
          room,
          {
            type: 'scene:camera',
            activeCameraId: room.activeCameraId,
            currentTime: room.currentTime,
            byId: peer.id,
          },
          peer.id
        );
        return;
      }

      if (type === 'edit:request') {
        if (peer.role !== 'viewer') return;
        if (peer.editRequested) return;
        peer.editRequested = true;
        pushSystemMessage(room, `${peer.name} requested edit access.`);
        broadcastRoomState(room);
        for (const p of room.peers.values()) {
          if (p.role === 'host') {
            sendJson(p.ws, {
              type: 'edit:requested',
              peerId: peer.id,
              peerName: peer.name,
            });
          }
        }
        return;
      }

      if (type === 'edit:respond') {
        if (peer.role !== 'host') {
          sendJson(ws, { type: 'room:error', message: 'Only the host can approve edit requests.' });
          return;
        }
        const targetId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId : '';
        const approve = Boolean(msg.approve);
        const target = room.peers.get(targetId);
        if (!target || target.role === 'host') return;

        target.editRequested = false;
        target.role = approve ? 'editor' : 'viewer';
        sendJson(target.ws, {
          type: 'edit:updated',
          selfRole: target.role,
          peerId: target.id,
          role: target.role,
          message: approve
            ? 'Edit access approved by host.'
            : 'Host kept your access as View Only.',
        });
        pushSystemMessage(
          room,
          approve
            ? `${peer.name} approved edit access for ${target.name}.`
            : `${peer.name} declined edit access for ${target.name}.`
        );
        broadcastRoomState(room);
        return;
      }

      if (type === 'edit:revoke') {
        if (peer.role !== 'host') return;
        const targetId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId : '';
        const target = room.peers.get(targetId);
        if (!target || target.role !== 'editor') return;

        target.role = 'viewer';
        target.editRequested = false;
        sendJson(target.ws, {
          type: 'edit:updated',
          selfRole: 'viewer',
          peerId: target.id,
          role: 'viewer',
          message: 'Host switched your access back to View Only.',
        });
        pushSystemMessage(room, `${target.name} was switched to View Only.`);
        broadcastRoomState(room);
        return;
      }

      if (type === 'room:lock') {
        if (peer.role !== 'host') return;
        room.locked = Boolean(msg.locked);
        pushSystemMessage(room, room.locked ? 'Room locked by host.' : 'Room unlocked by host.');
        broadcastRoomState(room);
        return;
      }

      if (type === 'peer:kick') {
        if (peer.role !== 'host') return;
        const targetId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId : '';
        const target = room.peers.get(targetId);
        if (!target || target.id === peer.id) return;
        sendJson(target.ws, { type: 'room:kicked', reason: 'Removed by the room host.' });
        target.ws.close();
        removePeerFromRoom(room, target.id, 'was removed by the host');
        return;
      }

      if (type === 'chat:send') {
        if (!checkRateLimit(peer.chatWindow, 6, 5000)) {
          sendJson(ws, { type: 'room:error', message: 'Slow down—too many messages.' });
          return;
        }
        const text = cleanText(msg.text, '', 400);
        if (!text) return;
        const chatMsg: ChatRecord = {
          id: `c-${crypto.randomBytes(6).toString('hex')}`,
          senderId: peer.id,
          senderName: peer.name,
          senderColor: peer.color,
          text,
          ts: Date.now(),
        };
        room.chat.push(chatMsg);
        if (room.chat.length > MAX_CHAT_HISTORY) {
          room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
        }
        broadcast(room, { type: 'chat:message', message: chatMsg });
        return;
      }

      if (type === 'media:state') {
        peer.micOn = Boolean(msg.micOn);
        peer.camOn = Boolean(msg.camOn);
        broadcast(room, {
          type: 'media:updated',
          peerId: peer.id,
          micOn: peer.micOn,
          camOn: peer.camOn,
        });
        return;
      }

      if (type === 'webrtc:signal') {
        const targetId = typeof msg.targetPeerId === 'string' ? msg.targetPeerId : '';
        const signalType = msg.signalType;
        if (signalType !== 'offer' && signalType !== 'answer' && signalType !== 'ice') return;
        const target = room.peers.get(targetId);
        if (!target || target.id === peer.id) return;
        if (!checkRateLimit(peer.rateWindow, 60, 1000)) return;
        sendJson(target.ws, {
          type: 'webrtc:signal',
          fromPeerId: peer.id,
          fromName: peer.name,
          signalType,
          data: msg.data,
        });
      }
    });

    ws.on('close', () => {
      if (activeRoom && activePeer) {
        removePeerFromRoom(activeRoom, activePeer.id);
        activeRoom = null;
        activePeer = null;
      }
    });
  });
}
