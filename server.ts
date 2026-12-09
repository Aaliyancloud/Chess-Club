import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI } from '@google/genai';
import { Chess } from 'chess.js';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { stockfishService } from './server/stockfishEngine.ts';
import { calculateGlicko2Update } from './server/glicko2.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin solely for stateless ID token verification (zero IAM required)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || '';
const aiClient = GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface TimeControlConfig {
  category: 'bullet' | 'blitz' | 'rapid' | 'classical' | 'custom';
  label: string;
  initialSec: number;
  incrementSec: number;
  delaySec: number;
}

interface PlayerInfo {
  uid: string;
  displayName: string;
  elo: number;
  rd: number;
  vol: number;
  grade: string;
}

interface ChessRoom {
  roomCode: string;
  visibility: 'open' | 'private';
  rated: boolean;
  timeControl: TimeControlConfig;
  white: PlayerInfo | null;
  black: PlayerInfo | null;
  preferredHostColor: 'w' | 'b' | 'random';
  hostUid: string;
  fen: string;
  pgn: string;
  moves: string[];
  lastMove: { from: string; to: string } | null;
  status: 'waiting' | 'active' | 'finished';
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  reason: string | null;
  whiteTimeMs: number;
  blackTimeMs: number;
  lastTurnStartedAt: number | null;
  drawOfferedBy: 'w' | 'b' | null;
  rematchRequestedBy: Set<string>;
  ratingDeltas: {
    white?: { newRating: number; newRd: number; newVol: number; delta: number };
    black?: { newRating: number; newRd: number; newVol: number; delta: number };
  } | null;
  createdAt: number;
}

interface AuthedSocket extends WebSocket {
  uid?: string;
  user?: PlayerInfo;
  isAlive?: boolean;
}

// Rate limiter for AI coach endpoint
const coachRateLimit = new Map<string, number[]>();
function checkRateLimit(key: string, maxRequests = 15, windowMs = 60_000): boolean {
  const now = Date.now();
  const timestamps = (coachRateLimit.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    coachRateLimit.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  coachRateLimit.set(key, timestamps);
  return true;
}

const FIRESTORE_DB_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodeURIComponent(FIRESTORE_DB_ID)}/documents`;
const PRIMARY_ADMIN_EMAIL = 'aaliyanawan.56@gmail.com';

interface FirestoreDoc {
  name: string;
  fields?: Record<string, any>;
}

async function fetchFirestoreDoc(docPath: string, idToken: string): Promise<FirestoreDoc | null> {
  try {
    const res = await fetch(`${FIRESTORE_BASE}/${docPath}`, {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as FirestoreDoc;
  } catch {
    return null;
  }
}

function fsString(fields: Record<string, any> | undefined, key: string, fallback = ''): string {
  const val = fields?.[key];
  if (val && typeof val.stringValue === 'string') return val.stringValue;
  return fallback;
}

function fsNumber(fields: Record<string, any> | undefined, key: string, fallback: number): number {
  const val = fields?.[key];
  if (!val) return fallback;
  if (typeof val.doubleValue === 'number' && Number.isFinite(val.doubleValue)) return val.doubleValue;
  if (typeof val.integerValue === 'string' || typeof val.integerValue === 'number') {
    const parsed = Number(val.integerValue);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

async function verifyBearerToken(authHeader?: string) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return { decoded, token };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Active multiplayer state
  const onlineUsers = new Map<string, { info: PlayerInfo; sockets: Set<AuthedSocket> }>();
  const rooms = new Map<string, ChessRoom>();

  function broadcastPresence() {
    const list = Array.from(onlineUsers.values()).map((entry) => entry.info);
    const payload = JSON.stringify({ type: 'presence:list', users: list });
    for (const entry of onlineUsers.values()) {
      for (const sock of entry.sockets) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(payload);
        }
      }
    }
  }

  function broadcastOpenRooms() {
    const open = Array.from(rooms.values())
      .filter((r) => r.status === 'waiting' && r.visibility === 'open')
      .map((r) => ({
        roomCode: r.roomCode,
        hostName: (r.white || r.black)?.displayName || 'Club Member',
        hostElo: (r.white || r.black)?.elo || 1200,
        timeControl: r.timeControl,
        rated: r.rated,
        createdAt: r.createdAt,
      }));
    const payload = JSON.stringify({ type: 'rooms:list', rooms: open });
    for (const entry of onlineUsers.values()) {
      for (const sock of entry.sockets) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(payload);
        }
      }
    }
  }

  function sendToUser(uid: string, data: unknown) {
    const entry = onlineUsers.get(uid);
    if (!entry) return;
    const msg = JSON.stringify(data);
    for (const sock of entry.sockets) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(msg);
      }
    }
  }

  function serializeRoom(room: ChessRoom) {
    const now = Date.now();
    let liveWhiteMs = room.whiteTimeMs;
    let liveBlackMs = room.blackTimeMs;
    const chess = new Chess(room.fen);
    if (room.status === 'active' && room.lastTurnStartedAt && room.moves.length >= 2) {
      const elapsed = Math.max(0, now - room.lastTurnStartedAt);
      const delayMs = (room.timeControl.delaySec || 0) * 1000;
      const chargeable = Math.max(0, elapsed - delayMs);
      if (chess.turn() === 'w') {
        liveWhiteMs = Math.max(0, room.whiteTimeMs - chargeable);
      } else {
        liveBlackMs = Math.max(0, room.blackTimeMs - chargeable);
      }
    }

    return {
      roomCode: room.roomCode,
      visibility: room.visibility,
      rated: room.rated,
      timeControl: room.timeControl,
      white: room.white,
      black: room.black,
      fen: room.fen,
      pgn: room.pgn,
      moves: room.moves,
      lastMove: room.lastMove,
      status: room.status,
      result: room.result,
      reason: room.reason,
      whiteTimeMs: liveWhiteMs,
      blackTimeMs: liveBlackMs,
      serverTimestamp: now,
      drawOfferedBy: room.drawOfferedBy,
      rematchRequestedBy: Array.from(room.rematchRequestedBy),
      ratingDeltas: room.ratingDeltas,
    };
  }

  function broadcastRoom(room: ChessRoom, eventType = 'room:state') {
    const payload = { type: eventType, room: serializeRoom(room) };
    if (room.white) sendToUser(room.white.uid, payload);
    if (room.black) sendToUser(room.black.uid, payload);
  }

  function finalizeGame(room: ChessRoom, result: '1-0' | '0-1' | '1/2-1/2', reason: string) {
    if (room.status === 'finished') return;
    room.status = 'finished';
    room.result = result;
    room.reason = reason;
    room.drawOfferedBy = null;

    if (room.rated && room.white && room.black) {
      const whiteScore: 1 | 0.5 | 0 = result === '1-0' ? 1 : result === '1/2-1/2' ? 0.5 : 0;
      const blackScore: 1 | 0.5 | 0 = result === '0-1' ? 1 : result === '1/2-1/2' ? 0.5 : 0;
      const wUpdate = calculateGlicko2Update(
        { rating: room.white.elo, rd: room.white.rd, vol: room.white.vol },
        { rating: room.black.elo, rd: room.black.rd, vol: room.black.vol },
        whiteScore
      );
      const bUpdate = calculateGlicko2Update(
        { rating: room.black.elo, rd: room.black.rd, vol: room.black.vol },
        { rating: room.white.elo, rd: room.white.rd, vol: room.white.vol },
        blackScore
      );
      room.ratingDeltas = {
        white: {
          newRating: wUpdate.rating,
          newRd: wUpdate.rd,
          newVol: wUpdate.vol,
          delta: wUpdate.delta,
        },
        black: {
          newRating: bUpdate.rating,
          newRd: bUpdate.rd,
          newVol: bUpdate.vol,
          delta: bUpdate.delta,
        },
      };
    }

    broadcastRoom(room, 'room:state');
  }

  // Authoritative server clock monitor (runs every 500ms)
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.status !== 'active' || !room.lastTurnStartedAt || room.moves.length < 2) continue;
      const chess = new Chess(room.fen);
      const elapsed = Math.max(0, now - room.lastTurnStartedAt);
      const delayMs = (room.timeControl.delaySec || 0) * 1000;
      const chargeable = Math.max(0, elapsed - delayMs);
      if (chess.turn() === 'w') {
        const remaining = room.whiteTimeMs - chargeable;
        if (remaining <= 0) {
          room.whiteTimeMs = 0;
          finalizeGame(room, '0-1', 'Timeout on clock');
        }
      } else {
        const remaining = room.blackTimeMs - chargeable;
        if (remaining <= 0) {
          room.blackTimeMs = 0;
          finalizeGame(room, '1-0', 'Timeout on clock');
        }
      }
    }
  }, 500);

  function generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'IBA-';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return rooms.has(code) ? generateRoomCode() : code;
  }

  wss.on('connection', (ws: AuthedSocket) => {
    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', async (raw) => {
      let msg: any;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'auth') {
        try {
          const token = String(msg.token || '').trim();
          if (!token) {
            ws.send(JSON.stringify({ type: 'auth:error', error: 'Missing authentication token.' }));
            return;
          }
          const decoded = await adminAuth.verifyIdToken(token);
          const isPrimaryAdmin =
            decoded.email === PRIMARY_ADMIN_EMAIL && decoded.email_verified === true;

          if (!decoded.email_verified) {
            ws.send(JSON.stringify({ type: 'auth:error', error: 'Verified school Google account required.' }));
            return;
          }

          const memberDoc = await fetchFirestoreDoc(`members/${encodeURIComponent(decoded.uid)}`, token);
          if (memberDoc) {
            const memberStatus = fsString(memberDoc.fields, 'status');
            if (memberStatus !== 'approved') {
              ws.send(JSON.stringify({ type: 'auth:error', error: 'Approved club membership required for live multiplayer.' }));
              return;
            }
          } else if (!isPrimaryAdmin) {
            ws.send(JSON.stringify({ type: 'auth:error', error: 'Approved club membership required for live multiplayer.' }));
            return;
          }

          const userInfo: PlayerInfo = memberDoc
            ? {
                uid: decoded.uid,
                displayName: fsString(memberDoc.fields, 'displayName', decoded.name || 'Club Student').slice(0, 60),
                elo: fsNumber(memberDoc.fields, 'elo', 1200),
                rd: fsNumber(memberDoc.fields, 'ratingRd', 350),
                vol: fsNumber(memberDoc.fields, 'ratingVol', 0.06),
                grade: fsString(memberDoc.fields, 'grade', 'Student').slice(0, 32),
              }
            : {
                uid: decoded.uid,
                displayName: String(decoded.name || 'Aaliyan Awan').slice(0, 60),
                elo: 1500,
                rd: 200,
                vol: 0.06,
                grade: 'President',
              };

          ws.uid = decoded.uid;
          ws.user = userInfo;

          let entry = onlineUsers.get(decoded.uid);
          if (!entry) {
            entry = { info: userInfo, sockets: new Set() };
            onlineUsers.set(decoded.uid, entry);
          } else {
            entry.info = userInfo;
          }
          entry.sockets.add(ws);

          ws.send(JSON.stringify({ type: 'auth:ok', uid: decoded.uid }));
          broadcastPresence();
          broadcastOpenRooms();
        } catch {
          ws.send(JSON.stringify({ type: 'auth:error', error: 'Invalid session token.' }));
        }
        return;
      }

      if (!ws.uid || !ws.user) {
        ws.send(JSON.stringify({ type: 'error', error: 'Sign in with your approved school account first.' }));
        return;
      }

      const uid = ws.uid;
      const user = ws.user;

      if (msg.type === 'create_room') {
        const tc: TimeControlConfig = {
          category: msg.timeControl?.category || 'rapid',
          label: String(msg.timeControl?.label || '10+0 Rapid').slice(0, 40),
          initialSec: Math.min(Math.max(Number(msg.timeControl?.initialSec) || 600, 30), 7200),
          incrementSec: Math.min(Math.max(Number(msg.timeControl?.incrementSec) || 0, 0), 120),
          delaySec: Math.min(Math.max(Number(msg.timeControl?.delaySec) || 0, 0), 30),
        };
        const pref: 'w' | 'b' | 'random' = msg.preferredColor === 'w' || msg.preferredColor === 'b' ? msg.preferredColor : 'random';
        const assignedWhite = pref === 'w' || (pref === 'random' && Math.random() < 0.5);
        const code = generateRoomCode();
        const chess = new Chess();

        const room: ChessRoom = {
          roomCode: code,
          visibility: msg.visibility === 'private' ? 'private' : 'open',
          rated: Boolean(msg.rated),
          timeControl: tc,
          white: assignedWhite ? user : null,
          black: assignedWhite ? null : user,
          preferredHostColor: pref,
          hostUid: uid,
          fen: chess.fen(),
          pgn: '',
          moves: [],
          lastMove: null,
          status: 'waiting',
          result: null,
          reason: null,
          whiteTimeMs: tc.initialSec * 1000,
          blackTimeMs: tc.initialSec * 1000,
          lastTurnStartedAt: null,
          drawOfferedBy: null,
          rematchRequestedBy: new Set(),
          ratingDeltas: null,
          createdAt: Date.now(),
        };

        rooms.set(code, room);
        broadcastRoom(room, 'room:created');
        broadcastOpenRooms();
        return;
      }

      if (msg.type === 'join_room') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'error', error: `Room ${code} was not found.` }));
          return;
        }
        if (room.white?.uid === uid || room.black?.uid === uid) {
          ws.send(JSON.stringify({ type: 'room:state', room: serializeRoom(room) }));
          return;
        }
        if (room.status !== 'waiting') {
          ws.send(JSON.stringify({ type: 'error', error: 'This match is already full or finished.' }));
          return;
        }
        if (!room.white) room.white = user;
        else if (!room.black) room.black = user;

        room.status = 'active';
        room.lastTurnStartedAt = Date.now();
        broadcastRoom(room, 'room:state');
        broadcastOpenRooms();
        return;
      }

      if (msg.type === 'challenge_friend') {
        const targetUid = String(msg.targetUid || '');
        if (!targetUid || targetUid === uid) return;
        const targetOnline = onlineUsers.get(targetUid);
        if (!targetOnline) {
          ws.send(JSON.stringify({ type: 'error', error: 'That club member is currently offline.' }));
          return;
        }
        const tc: TimeControlConfig = {
          category: msg.timeControl?.category || 'rapid',
          label: String(msg.timeControl?.label || '10+0 Rapid').slice(0, 40),
          initialSec: Math.min(Math.max(Number(msg.timeControl?.initialSec) || 600, 30), 7200),
          incrementSec: Math.min(Math.max(Number(msg.timeControl?.incrementSec) || 0, 0), 120),
          delaySec: Math.min(Math.max(Number(msg.timeControl?.delaySec) || 0, 0), 30),
        };
        const code = generateRoomCode();
        const chess = new Chess();
        const hostWhite = Math.random() < 0.5;
        const room: ChessRoom = {
          roomCode: code,
          visibility: 'private',
          rated: Boolean(msg.rated),
          timeControl: tc,
          white: hostWhite ? user : null,
          black: hostWhite ? null : user,
          preferredHostColor: hostWhite ? 'w' : 'b',
          hostUid: uid,
          fen: chess.fen(),
          pgn: '',
          moves: [],
          lastMove: null,
          status: 'waiting',
          result: null,
          reason: null,
          whiteTimeMs: tc.initialSec * 1000,
          blackTimeMs: tc.initialSec * 1000,
          lastTurnStartedAt: null,
          drawOfferedBy: null,
          rematchRequestedBy: new Set(),
          ratingDeltas: null,
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        broadcastRoom(room, 'room:created');
        sendToUser(targetUid, {
          type: 'match:invite',
          roomCode: code,
          fromUid: uid,
          fromName: user.displayName,
          fromElo: user.elo,
          timeControl: tc,
          rated: room.rated,
        });
        return;
      }

      if (msg.type === 'sync_room') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (room) {
          ws.send(JSON.stringify({ type: 'room:state', room: serializeRoom(room) }));
        }
        return;
      }

      if (msg.type === 'make_move') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room || room.status !== 'active') return;

        const chess = new Chess(room.fen);
        const turn = chess.turn();
        const expectedUid = turn === 'w' ? room.white?.uid : room.black?.uid;
        if (expectedUid !== uid) {
          ws.send(JSON.stringify({ type: 'error', error: 'Not your turn.' }));
          return;
        }

        const now = Date.now();
        // Deduct authoritative server clock after first two half-moves
        if (room.lastTurnStartedAt && room.moves.length >= 2) {
          const elapsed = Math.max(0, now - room.lastTurnStartedAt);
          const delayMs = (room.timeControl.delaySec || 0) * 1000;
          const chargeable = Math.max(0, elapsed - delayMs);
          if (turn === 'w') {
            room.whiteTimeMs = Math.max(0, room.whiteTimeMs - chargeable);
            if (room.whiteTimeMs <= 0) {
              finalizeGame(room, '0-1', 'Timeout on clock');
              return;
            }
          } else {
            room.blackTimeMs = Math.max(0, room.blackTimeMs - chargeable);
            if (room.blackTimeMs <= 0) {
              finalizeGame(room, '1-0', 'Timeout on clock');
              return;
            }
          }
        }

        let moveResult;
        try {
          moveResult = chess.move({
            from: String(msg.from),
            to: String(msg.to),
            promotion: msg.promotion ? String(msg.promotion) : undefined,
          });
        } catch {
          moveResult = null;
        }

        if (!moveResult) {
          ws.send(JSON.stringify({ type: 'error', error: 'Illegal chess move.' }));
          return;
        }

        // Apply increment after valid move (once game clock has started)
        const incMs = (room.timeControl.incrementSec || 0) * 1000;
        if (room.moves.length >= 2 && incMs > 0) {
          if (turn === 'w') room.whiteTimeMs += incMs;
          else room.blackTimeMs += incMs;
        }

        room.fen = chess.fen();
        room.moves.push(moveResult.san);
        room.pgn = chess.pgn();
        room.lastMove = { from: moveResult.from, to: moveResult.to };
        room.lastTurnStartedAt = now;
        room.drawOfferedBy = null;

        if (chess.isCheckmate()) {
          finalizeGame(room, turn === 'w' ? '1-0' : '0-1', 'Checkmate');
          return;
        }
        if (chess.isStalemate()) {
          finalizeGame(room, '1/2-1/2', 'Stalemate');
          return;
        }
        if (chess.isInsufficientMaterial()) {
          finalizeGame(room, '1/2-1/2', 'Insufficient material');
          return;
        }
        if (chess.isThreefoldRepetition()) {
          finalizeGame(room, '1/2-1/2', 'Threefold repetition');
          return;
        }
        if (chess.isDraw()) {
          finalizeGame(room, '1/2-1/2', 'Draw rule');
          return;
        }

        broadcastRoom(room, 'room:state');
        return;
      }

      if (msg.type === 'resign') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room || room.status !== 'active') return;
        if (room.white?.uid !== uid && room.black?.uid !== uid) return;
        const winner = room.white?.uid === uid ? '0-1' : '1-0';
        finalizeGame(room, winner, 'Resignation');
        return;
      }

      if (msg.type === 'offer_draw') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room || room.status !== 'active') return;
        const side = room.white?.uid === uid ? 'w' : room.black?.uid === uid ? 'b' : null;
        if (!side) return;
        room.drawOfferedBy = side;
        broadcastRoom(room, 'room:state');
        return;
      }

      if (msg.type === 'accept_draw') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room || room.status !== 'active' || !room.drawOfferedBy) return;
        const side = room.white?.uid === uid ? 'w' : room.black?.uid === uid ? 'b' : null;
        if (!side || side === room.drawOfferedBy) return;
        finalizeGame(room, '1/2-1/2', 'Draw agreed');
        return;
      }

      if (msg.type === 'decline_draw') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room || room.status !== 'active') return;
        room.drawOfferedBy = null;
        broadcastRoom(room, 'room:state');
        return;
      }

      if (msg.type === 'request_rematch') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room || room.status !== 'finished') return;
        if (room.white?.uid !== uid && room.black?.uid !== uid) return;
        room.rematchRequestedBy.add(uid);
        if (room.white && room.black && room.rematchRequestedBy.has(room.white.uid) && room.rematchRequestedBy.has(room.black.uid)) {
          const newCode = generateRoomCode();
          const chess = new Chess();
          const rematchRoom: ChessRoom = {
            roomCode: newCode,
            visibility: room.visibility,
            rated: room.rated,
            timeControl: room.timeControl,
            white: room.black, // swap colors
            black: room.white,
            preferredHostColor: 'w',
            hostUid: room.black.uid,
            fen: chess.fen(),
            pgn: '',
            moves: [],
            lastMove: null,
            status: 'active',
            result: null,
            reason: null,
            whiteTimeMs: room.timeControl.initialSec * 1000,
            blackTimeMs: room.timeControl.initialSec * 1000,
            lastTurnStartedAt: Date.now(),
            drawOfferedBy: null,
            rematchRequestedBy: new Set(),
            ratingDeltas: null,
            createdAt: Date.now(),
          };
          rooms.set(newCode, rematchRoom);
          broadcastRoom(rematchRoom, 'room:rematch_ready');
        } else {
          broadcastRoom(room, 'room:state');
        }
        return;
      }
    });

    ws.on('close', () => {
      if (ws.uid) {
        const entry = onlineUsers.get(ws.uid);
        if (entry) {
          entry.sockets.delete(ws);
          if (entry.sockets.size === 0) {
            onlineUsers.delete(ws.uid);
          }
          broadcastPresence();
        }
      }
    });
  });

  // Keepalive ping for WebSockets
  setInterval(() => {
    wss.clients.forEach((client) => {
      const sock = client as AuthedSocket;
      if (sock.isAlive === false) return sock.terminate();
      sock.isAlive = false;
      sock.ping();
    });
  }, 30_000);

  // REST API Routes

  // 1. AI Coach configuration status (never leaks key)
  app.get('/api/coach/status', (_req, res) => {
    res.json({
      geminiConfigured: Boolean(aiClient),
      stockfishReady: true,
      model: 'gemini-4-hydrogen',
    });
  });

  // 2. Stockfish + Gemini AI Chess Coach analysis
  app.post('/api/coach/analyze', async (req, res) => {
    try {
      const authResult = await verifyBearerToken(req.headers.authorization);
      const rateKey = authResult?.decoded.uid || req.ip || 'anonymous';
      const limit = authResult ? 20 : 8;
      if (!checkRateLimit(rateKey, limit, 60_000)) {
        res.status(429).json({
          error: 'Rate limit reached. Please wait a moment before asking the AI Coach again.',
        });
        return;
      }

      const fen = typeof req.body?.fen === 'string' ? req.body.fen.trim() : '';
      const question = typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 400) : '';
      const skillLevel = ['beginner', 'intermediate', 'advanced'].includes(req.body?.skillLevel)
        ? req.body.skillLevel
        : 'beginner';

      if (!fen) {
        res.status(400).json({ error: 'A valid FEN position is required.' });
        return;
      }

      let chess: Chess;
      try {
        chess = new Chess(fen);
      } catch {
        res.status(400).json({ error: 'Invalid FEN string provided.' });
        return;
      }

      // Run authentic Stockfish 19 analysis
      const engineAnalysis = await stockfishService.analyzePosition(chess.fen(), 12);

      if (!aiClient) {
        res.json({
          configured: false,
          engineAnalysis,
          explanation: null,
          setupMessage:
            'AI Coach explanations require GEMINI_API_KEY to be configured in server environment secrets. Real Stockfish 19 engine evaluation is shown below.',
        });
        return;
      }

      const turnName = engineAnalysis.turn === 'w' ? 'White' : 'Black';
      const topLinesSummary = engineAnalysis.lines
        .map((l, idx) => {
          const scoreStr =
            l.scoreType === 'mate' && l.mateIn !== null
              ? `Mate in ${Math.abs(l.mateIn)}`
              : l.whiteCentipawns !== null
              ? `${(l.whiteCentipawns / 100).toFixed(2)} (White perspective)`
              : '0.00';
          return `Candidate ${idx + 1}: ${l.bestMoveSan} (Eval: ${scoreStr}) | Line: ${l.pvSan.join(' ')}`;
        })
        .join('\n');

      const systemInstruction = `You are the official AI Chess Coach for IBA Public School Sukkur | Evening Chess Club.
CRITICAL ACCURACY RULES:
1. You MUST base all evaluations, best moves, and variations STRICTLY on the verified Stockfish 19 engine output provided below.
2. NEVER invent centipawn evaluations, mate scores, or moves that are not in the Stockfish lines or legal position.
3. Explain the position clearly for a ${skillLevel} school chess club student in encouraging, structured plain English.
4. Highlight: (a) Who stands better and why based on the Stockfish score, (b) Why the top candidate move (${engineAnalysis.bestMoveSan || 'none'}) works tactically or positionally, and (c) One practical tip or mistake to avoid.`;

      const userPrompt = `FEN: ${engineAnalysis.fen}
Side to move: ${turnName}
In check: ${engineAnalysis.isCheck ? 'Yes' : 'No'}
Stockfish 19 Depth ${engineAnalysis.depth} Evaluation: ${engineAnalysis.evaluationLabel}
Top Stockfish Lines:
${topLinesSummary || 'Game is already over.'}

Student question: ${question || 'Explain this position, the best plan, and what the strongest move achieves.'}`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction,
        },
      });

      res.json({
        configured: true,
        engineAnalysis,
        explanation: response.text || 'Unable to generate explanation.',
      });
    } catch (err: any) {
      const message = err?.message || 'AI Coach analysis failed.';
      const status = message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') ? 403 : 500;
      res.status(status).json({ error: message });
    }
  });

  // 3. Server-side Glicko-2 preview / verification endpoint for rated games
  app.post('/api/ratings/calculate', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const { player, opponent, score } = req.body || {};
    if (
      !player ||
      !opponent ||
      ![0, 0.5, 1].includes(score) ||
      typeof player.rating !== 'number' ||
      typeof opponent.rating !== 'number'
    ) {
      res.status(400).json({ error: 'Invalid rating payload.' });
      return;
    }
    const updated = calculateGlicko2Update(
      { rating: player.rating, rd: player.rd || 350, vol: player.vol || 0.06 },
      { rating: opponent.rating, rd: opponent.rd || 350, vol: opponent.vol || 0.06 },
      score
    );
    res.json(updated);
  });

  // 4. Protected server-side Admin health/RBAC verification route
  app.get('/api/admin/verify', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ authorized: false, error: 'Missing or invalid token.' });
      return;
    }
    const { decoded, token } = authResult;
    const isPrimaryAdmin =
      decoded.email === PRIMARY_ADMIN_EMAIL && decoded.email_verified === true;

    let isAuthorizedAdmin = isPrimaryAdmin;
    if (!isAuthorizedAdmin && decoded.email_verified === true) {
      const [adminDoc, memberDoc] = await Promise.all([
        fetchFirestoreDoc(`admins/${encodeURIComponent(decoded.uid)}`, token),
        fetchFirestoreDoc(`members/${encodeURIComponent(decoded.uid)}`, token),
      ]);
      const memberRole = fsString(memberDoc?.fields, 'role');
      const memberStatus = fsString(memberDoc?.fields, 'status');
      isAuthorizedAdmin =
        Boolean(adminDoc) || (memberRole === 'admin' && memberStatus === 'approved');
    }

    if (!isAuthorizedAdmin) {
      res.status(403).json({ authorized: false, error: 'Admin privileges required.' });
      return;
    }

    res.json({
      authorized: true,
      uid: decoded.uid,
      email: decoded.email,
      isBootstrappedAdmin: isPrimaryAdmin,
      onlineCount: onlineUsers.size,
      activeRoomsCount: Array.from(rooms.values()).filter((r) => r.status === 'active').length,
    });
  });

  // Vite dev middleware vs Production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`IBA Public School Sukkur Evening Chess Club server running on port ${PORT}`);
  });
}

startServer();
