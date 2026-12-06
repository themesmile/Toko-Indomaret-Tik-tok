import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  TikTokLiveConnection,
  WebcastEvent,
  ControlEvent,
} from 'tiktok-live-connector';
import {
  PRODUCT_LIST,
  parseChatOrder,
  type ClientToServerEvent,
  type ServerToClientEvent,
  type TikTokConnectionState,
} from './src/shared/catalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json());

let activeConnection: TikTokLiveConnection | null = null;
let currentStatus: TikTokConnectionState = 'disconnected';
let currentUniqueId = '';
let currentRoomId = '';
let statusMessage = 'Belum terhubung ke TikTok Live.';
let allowPlainKeywords = true;
let eventSeq = 0;

function nextId(prefix: string): string {
  eventSeq += 1;
  return `${prefix}_${Date.now()}_${eventSeq}`;
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(payload: ServerToClientEvent): void {
  const serialized = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  }
}

function sendTo(client: WebSocket, payload: ServerToClientEvent): void {
  if (client.readyState === WebSocket.OPEN) {
    client.send(JSON.stringify(payload));
  }
}

function setStatus(
  status: TikTokConnectionState,
  uniqueId: string,
  message?: string,
  roomId?: string,
): void {
  currentStatus = status;
  currentUniqueId = uniqueId;
  if (roomId !== undefined) currentRoomId = roomId;
  if (message !== undefined) statusMessage = message;

  broadcast({
    type: 'tiktok:status',
    status: currentStatus,
    uniqueId: currentUniqueId,
    roomId: currentRoomId || undefined,
    message: statusMessage,
  });
}

async function disconnectTikTok(reason?: string): Promise<void> {
  if (activeConnection) {
    const conn = activeConnection;
    activeConnection = null;
    try {
      await conn.disconnect();
    } catch {
      // Ignore cleanup errors
    }
  }
  currentRoomId = '';
  setStatus('disconnected', currentUniqueId, reason ?? 'Koneksi TikTok Live diputus.');
}

function extractUserHandle(user: {
  displayId?: string;
  nickname?: string;
  id?: string;
} | undefined): { username: string; nickname: string } {
  const handle = user?.displayId?.trim() || user?.nickname?.trim() || 'TamuLive';
  const nickname = user?.nickname?.trim() || handle;
  return {
    username: handle.startsWith('@') ? handle.slice(1) : handle,
    nickname,
  };
}

async function connectToTikTok(rawUniqueId: string): Promise<void> {
  const cleanId = rawUniqueId.trim().replace(/^@+/, '');
  if (!cleanId) {
    setStatus('error', '', 'Masukkan username TikTok yang valid terlebih dahulu.');
    return;
  }

  await disconnectTikTok();
  setStatus('connecting', cleanId, `Menghubungkan ke live @${cleanId}...`);

  const connection = new TikTokLiveConnection(cleanId, {
    processInitialData: false,
    enableExtendedGiftInfo: false,
    fetchRoomInfoOnConnect: true,
  });

  activeConnection = connection;

  connection.on(ControlEvent.CONNECTED, (state) => {
    if (activeConnection !== connection) return;
    setStatus(
      'connected',
      cleanId,
      `Terhubung ke TikTok Live @${cleanId}`,
      state.roomId || '',
    );
  });

  connection.on(ControlEvent.DISCONNECTED, (ev) => {
    if (activeConnection !== connection) return;
    activeConnection = null;
    setStatus(
      'disconnected',
      cleanId,
      ev?.reason ? `Terputus: ${ev.reason}` : 'Koneksi TikTok Live terputus.',
    );
  });

  connection.on(ControlEvent.ERROR, (err) => {
    if (activeConnection !== connection) return;
    const msg = err instanceof Error ? err.message : String(err || 'Terjadi kendala koneksi TikTok.');
    console.warn('[TikTokLive Error]', msg);
  });

  connection.on(WebcastEvent.STREAM_END, () => {
    if (activeConnection !== connection) return;
    void disconnectTikTok(`Siaran langsung @${cleanId} telah berakhir.`);
  });

  connection.on(WebcastEvent.CHAT, (data) => {
    if (activeConnection !== connection) return;
    const text = data.content || '';
    const { username, nickname } = extractUserHandle(data.user);
    const parsed = parseChatOrder(text, allowPlainKeywords);
    if (parsed) {
      broadcast({
        type: 'tiktok:order',
        id: nextId('ord'),
        username,
        nickname,
        productId: parsed.product.id,
        rawComment: text,
        matchedToken: parsed.matchedToken,
        timestamp: Date.now(),
      });
    }
  });

  connection.on(WebcastEvent.GIFT, (data) => {
    if (activeConnection !== connection) return;
    const isComboInProgress = Boolean(data.gift?.combo) && data.repeatEnd === 0;
    if (isComboInProgress) return;

    const { username, nickname } = extractUserHandle(data.user);
    const giftName = data.gift?.name || 'Gift Spesial';
    const diamondCount = Math.max(1, data.gift?.diamondCount || 1);
    const repeatCount = Math.max(1, data.repeatCount || 1);
    const randomProduct = PRODUCT_LIST[Math.floor(Math.random() * PRODUCT_LIST.length)];

    broadcast({
      type: 'tiktok:gift',
      id: nextId('gift'),
      username,
      nickname,
      giftName,
      diamondCount: diamondCount * repeatCount,
      repeatCount,
      productId: randomProduct.id,
      timestamp: Date.now(),
    });
  });

  connection.on(WebcastEvent.LIKE, (data) => {
    if (activeConnection !== connection) return;
    const { username } = extractUserHandle(data.user);
    broadcast({
      type: 'tiktok:like',
      username,
      count: Math.max(1, data.count || 1),
      totalLikes: Number(data.total || 0),
      timestamp: Date.now(),
    });
  });

  connection.on(WebcastEvent.MEMBER, (data) => {
    if (activeConnection !== connection) return;
    const { username, nickname } = extractUserHandle(data.user);
    broadcast({
      type: 'tiktok:join',
      username,
      nickname,
      timestamp: Date.now(),
    });
  });

  connection.on(WebcastEvent.SOCIAL, (data) => {
    if (activeConnection !== connection) return;
    const { username } = extractUserHandle(data.user);
    const actionStr = (data.action || '').toLowerCase();
    const action: 'follow' | 'share' = actionStr.includes('share') ? 'share' : 'follow';
    broadcast({
      type: 'tiktok:social',
      username,
      action,
      timestamp: Date.now(),
    });
  });

  connection.on(WebcastEvent.ROOM_USER, (data) => {
    if (activeConnection !== connection) return;
    const viewerCount = Number(data.total || 0);
    if (!Number.isNaN(viewerCount)) {
      broadcast({
        type: 'tiktok:stats',
        viewerCount,
      });
    }
  });

  try {
    const state = await connection.connect();
    if (activeConnection === connection) {
      setStatus(
        'connected',
        cleanId,
        `Terhubung ke TikTok Live @${cleanId}`,
        state.roomId || '',
      );
    }
  } catch (err) {
    if (activeConnection !== connection) return;
    activeConnection = null;
    const rawMsg = err instanceof Error ? err.message : String(err);
    const friendly = /offline|isn't online|not live/i.test(rawMsg)
      ? `Akun @${cleanId} sedang tidak live. Gunakan Mode Uji Coba atau pastikan akun sedang siaran.`
      : `Gagal terhubung ke @${cleanId}: ${rawMsg}`;
    setStatus('error', cleanId, friendly);
  }
}

wss.on('connection', (socket) => {
  sendTo(socket, {
    type: 'tiktok:status',
    status: currentStatus,
    uniqueId: currentUniqueId,
    roomId: currentRoomId || undefined,
    message: statusMessage,
  });

  socket.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as ClientToServerEvent;
      if (msg.type === 'tiktok:connect') {
        if (typeof msg.allowPlainKeywords === 'boolean') {
          allowPlainKeywords = msg.allowPlainKeywords;
        }
        void connectToTikTok(msg.uniqueId);
      } else if (msg.type === 'tiktok:disconnect') {
        void disconnectTikTok('Koneksi TikTok Live dihentikan.');
      } else if (msg.type === 'tiktok:config') {
        allowPlainKeywords = Boolean(msg.allowPlainKeywords);
      }
    } catch {
      // Ignore malformed client messages
    }
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    tiktokStatus: currentStatus,
    uniqueId: currentUniqueId,
    roomId: currentRoomId,
  });
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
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

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Kasir Minimarket Live server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
