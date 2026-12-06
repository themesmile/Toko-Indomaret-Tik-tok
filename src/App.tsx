import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crown,
  Eye,
  Flame,
  PanelRightOpen,
  ShoppingBag,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { StudioPanel } from './components/StudioPanel';
import { soundSynth } from './game/audio';
import {
  MinimarketGameEngine,
  type EngineHudSnapshot,
  type ProjectedLabel,
} from './game/engine';
import {
  type ClientToServerEvent,
  type ServerToClientEvent,
  type TikTokConnectionState,
} from './shared/catalog';

interface TickerFeedItem {
  id: string;
  user: string;
  text: string;
  accentHex: string;
  isVip?: boolean;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MinimarketGameEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [cleanMode, setCleanMode] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const [tiktokStatus, setTiktokStatus] = useState<TikTokConnectionState>('connecting');
  const [tiktokUsername, setTiktokUsername] = useState('bluepitox');
  const [statusMessage, setStatusMessage] = useState(
    'Menghubungkan otomatis ke TikTok Live @bluepitox...',
  );
  const [viewerCount, setViewerCount] = useState(0);

  const [muted, setMuted] = useState(false);
  const [zoom, setZoom] = useState(1.0);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [hud, setHud] = useState<EngineHudSnapshot>({
    revenue: 0,
    ordersServed: 0,
    queueCount: 0,
    visitorCount: 0,
    rushMeter: 0,
    rushActive: false,
    rushSecondsLeft: 0,
    activeWorkerTask: 'Siap melayani!',
  });

  const [feed, setFeed] = useState<TickerFeedItem[]>([
    {
      id: 'ready_1',
      user: 'TOKO LIVE 24',
      text: 'Menunggu pengunjung & pesanan @namabarang dari live...',
      accentHex: '#38bdf8',
    },
  ]);

  const pushFeed = useCallback((item: TickerFeedItem) => {
    setFeed((prev) => [item, ...prev].slice(0, 3));
  }, []);

  // Mount isolated Three.js canvas once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new MinimarketGameEngine(mount, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onLabelsUpdate: (nextLabels) => setLabels(nextLabels),
      onOrderCompleted: (order) => {
        pushFeed({
          id: `done_${order.id}`,
          user: order.username.replace(/^@+/, ''),
          text: `menerima ${order.itemLabel}`,
          accentHex: order.isVip ? '#facc15' : '#22c55e',
          isVip: order.isVip,
        });
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushFeed]);

  // WebSocket client connection to Express + tiktok-live-connector backend
  useEffect(() => {
    let active = true;
    let reconnectTimer = 0;

    const connectWs = () => {
      if (!active) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as ServerToClientEvent;
          const engine = engineRef.current;

          if (msg.type === 'tiktok:status') {
            setTiktokStatus(msg.status);
            if (msg.uniqueId) setTiktokUsername(msg.uniqueId);
            if (msg.message) setStatusMessage(msg.message);
          } else if (msg.type === 'tiktok:order') {
            pushFeed({
              id: msg.id,
              user: msg.username.replace(/^@+/, ''),
              text: `pesan ${msg.commandText}`,
              accentHex: msg.accentHex,
            });
            engine?.enqueueOrder({
              id: msg.id,
              username: msg.username,
              nickname: msg.nickname,
              productId: msg.productId,
              itemLabel: msg.itemLabel,
              commandText: msg.commandText,
              price: msg.price,
              accentHex: msg.accentHex,
              isCustom: msg.isCustom,
              isVip: false,
            });
          } else if (msg.type === 'tiktok:gift') {
            pushFeed({
              id: msg.id,
              user: msg.username.replace(/^@+/, ''),
              text: `kirim ${msg.giftName} x${msg.repeatCount} (VIP ${msg.itemLabel})`,
              accentHex: '#facc15',
              isVip: true,
            });
            engine?.enqueueOrder({
              id: msg.id,
              username: msg.username,
              nickname: msg.nickname,
              productId: msg.productId,
              itemLabel: msg.itemLabel,
              commandText: msg.commandText,
              price: msg.price,
              accentHex: msg.accentHex,
              isCustom: false,
              isVip: true,
              giftName: msg.giftName,
              diamondCount: msg.diamondCount,
            });
          } else if (msg.type === 'tiktok:like') {
            engine?.handleLikes(msg.count);
          } else if (msg.type === 'tiktok:join') {
            engine?.handleViewerJoin(msg.username, msg.nickname);
            pushFeed({
              id: `join_${msg.timestamp}_${msg.username}`,
              user: msg.username.replace(/^@+/, ''),
              text: 'masuk ke minimarket',
              accentHex: '#38bdf8',
            });
            pushFeed({
              id: `greet_${msg.timestamp}_${msg.username}`,
              user: 'Penjaga Toko',
              text: 'hai kakak pesan barangmu dengan ketik @namabarang di kolom komentar ya!',
              accentHex: '#1d4ed8',
            });
          } else if (msg.type === 'tiktok:social') {
            engine?.handleLikes(msg.action === 'share' ? 12 : 6);
            pushFeed({
              id: `soc_${msg.timestamp}_${msg.username}`,
              user: msg.username.replace(/^@+/, ''),
              text: msg.action === 'share' ? 'bagikan Live!' : 'ikuti toko!',
              accentHex: '#ec4899',
            });
          } else if (msg.type === 'tiktok:stats') {
            setViewerCount(msg.viewerCount);
          }
        } catch {
          // Ignore malformed ws frame
        }
      };

      socket.onclose = () => {
        if (!active) return;
        reconnectTimer = window.setTimeout(connectWs, 2500);
      };
    };

    connectWs();

    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [pushFeed]);

  const sendWs = useCallback((payload: ClientToServerEvent) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const handleConnectTikTok = useCallback(
    (username: string) => {
      const clean = username.trim().replace(/^@+/, '');
      if (!clean) return;
      setTiktokUsername(clean);
      sendWs({
        type: 'tiktok:connect',
        uniqueId: clean,
      });
    },
    [sendWs],
  );

  const handleDisconnectTikTok = useCallback(() => {
    sendWs({ type: 'tiktok:disconnect' });
  }, [sendWs]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundSynth.setMuted(next);
      return next;
    });
  }, []);

  const handleZoomChange = useCallback((nextZoom: number) => {
    setZoom(nextZoom);
    engineRef.current?.setZoom(nextZoom);
  }, []);

  // Unlock Web Audio on first pointer/key interaction & handle M / H shortcuts
  useEffect(() => {
    const unlockAudio = () => soundSynth.unlock();
    const onKeyDown = (e: KeyboardEvent) => {
      soundSynth.unlock();
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA';
      if (isInput) return;

      if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      } else if (e.key === 'h' || e.key === 'H') {
        setCleanMode((prev) => !prev);
      }
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleToggleMute]);

  return (
    <div className="relative flex h-dvh w-screen items-center justify-center gap-6 overflow-hidden bg-[#070b14] p-0 sm:p-4">
      {/* PORTRAIT 9:16 TIKTOK LIVE STAGE */}
      <div
        className="relative flex h-full w-auto max-w-full aspect-[9/16] flex-col overflow-hidden bg-slate-950 shadow-[0_0_60px_rgba(15,23,42,0.9)] sm:h-[min(96dvh,920px)] sm:rounded-3xl sm:border sm:border-slate-800"
      >
        {/* Isolated 3D WebGL Canvas Mount */}
        <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

        {/* Projected 3D-to-2D Character Labels (No backdrop-filter over WebGL) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {labels.map((label) => (
            <div
              key={label.id}
              style={{
                left: `${label.xPct}%`,
                top: `${label.yPct}%`,
                transform: 'translate(-50%, -100%)',
              }}
              className="absolute flex flex-col items-center gap-0.5 will-change-transform"
            >
              {label.subtitle && (
                <div
                  style={{ borderColor: label.accentHex }}
                  className={`rounded-md border bg-slate-950/92 px-2 py-0.5 text-[10px] font-bold shadow-md ${
                    label.isWorker
                      ? 'max-w-[175px] whitespace-normal text-center leading-tight text-sky-200'
                      : label.isVip
                        ? 'whitespace-nowrap text-amber-300'
                        : 'whitespace-nowrap text-white'
                  }`}
                >
                  {label.isVip && <Crown className="mr-1 inline h-2.5 w-2.5 text-amber-400" />}
                  {label.subtitle}
                </div>
              )}
              <div
                className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[9px] font-bold tracking-tight shadow ${
                  label.isWorker
                    ? 'bg-blue-700 text-white'
                    : label.isVip
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/95 text-slate-900'
                }`}
              >
                {label.title}
              </div>
            </div>
          ))}
        </div>

        {/* TOP HUD (Compact, <= 12% viewport height, static indicators) */}
        <header className="pointer-events-none relative z-10 flex flex-col gap-1.5 p-2.5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/88 px-3 py-2 shadow-lg">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-xs font-extrabold text-white">
                24
              </div>
              <div className="min-w-0">
                <div className="font-display truncate text-xs font-bold tracking-tight text-white">
                  TOKO LIVE 24
                </div>
                <span
                  className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                    tiktokStatus === 'connected'
                      ? 'bg-rose-600 text-white'
                      : tiktokStatus === 'connecting'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {tiktokStatus === 'connected'
                    ? `LIVE @${tiktokUsername}`
                    : tiktokStatus === 'connecting'
                      ? `CONNECTING @${tiktokUsername}`
                      : `@${tiktokUsername || 'bluepitox'}`}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <div className="text-right">
                <div className="flex items-center justify-end gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  <Users className="h-3 w-3 text-sky-400" />
                  <span>Pengunjung</span>
                </div>
                <div className="font-display text-sm font-extrabold text-sky-300 tabular-nums">
                  {viewerCount > 0 ? viewerCount : hud.visitorCount}
                </div>
              </div>
              <div className="h-6 w-px bg-slate-800" />
              <div className="text-right">
                <div className="flex items-center justify-end gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  <ShoppingBag className="h-3 w-3 text-emerald-400" />
                  <span>Terjual</span>
                </div>
                <div className="font-display text-sm font-extrabold text-emerald-300 tabular-nums">
                  {hud.ordersServed}
                </div>
              </div>
            </div>
          </div>

          {/* Rush Boost Bar */}
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/85 px-2.5 py-1">
            <Flame
              className={`h-3.5 w-3.5 shrink-0 ${
                hud.rushActive ? 'text-amber-400' : 'text-rose-400'
              }`}
            />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${hud.rushMeter}%` }}
                className={`h-full transition-all duration-200 ${
                  hud.rushActive ? 'bg-amber-400' : 'bg-rose-500'
                }`}
              />
            </div>
            <span className="text-[10px] font-extrabold tracking-tight text-slate-200 tabular-nums">
              {hud.rushActive ? `RUSH 2x (${hud.rushSecondsLeft}s)` : `LIKE ${hud.rushMeter}%`}
            </span>
          </div>
        </header>

        {/* Spacer keeping >85% center viewport completely open */}
        <div className="pointer-events-none flex-1" />

        {/* BOTTOM CHAT ORDER TICKER & QUICK ACTION STRIP */}
        <footer className="relative z-10 flex flex-col gap-1.5 p-2.5">
          <div className="pointer-events-none flex flex-col gap-1">
            {feed.map((entry, idx) => (
              <div
                key={entry.id}
                style={{ opacity: idx === 0 ? 1 : idx === 1 ? 0.8 : 0.6 }}
                className="flex items-start gap-1.5 rounded-lg border border-slate-800/90 bg-slate-950/88 px-2.5 py-1 text-[11px] shadow"
              >
                <span
                  className="mt-1 h-2 w-2 shrink-0 rounded-sm"
                  style={{ backgroundColor: entry.accentHex }}
                />
                <span className="shrink-0 font-bold text-white">{entry.user}</span>
                <span
                  className={
                    entry.user === 'Penjaga Toko'
                      ? 'leading-snug text-sky-200'
                      : 'truncate text-slate-300'
                  }
                >
                  {entry.text}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/92 px-2.5 py-1.5">
            <span className="truncate text-[10px] font-semibold text-amber-300">
              Pesan di chat live: @namabarang (bebas)
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleToggleMute}
                title="Mute / Unmute (M)"
                className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              {cleanMode ? (
                <button
                  type="button"
                  onClick={() => setCleanMode(false)}
                  title="Tampilkan Panel Studio (H)"
                  className="flex h-6 items-center gap-1 rounded-md bg-slate-800 px-1.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700"
                >
                  <Eye className="h-3 w-3" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMobilePanelOpen((p) => !p)}
                  className="flex h-6 items-center gap-1 rounded-md bg-blue-600 px-2 text-[10px] font-bold text-white lg:hidden"
                >
                  <PanelRightOpen className="h-3 w-3" />
                  <span>Studio</span>
                </button>
              )}
            </div>
          </div>
        </footer>
      </div>

      {/* STREAMER STUDIO PANEL (Outside 9:16 frame on desktop, drawer on mobile) */}
      {!cleanMode && (
        <div
          className={`${
            mobilePanelOpen
              ? 'fixed inset-y-3 right-3 z-40 flex w-[min(360px,92vw)]'
              : 'hidden lg:flex'
          } h-full items-center`}
        >
          <StudioPanel
            tiktokStatus={tiktokStatus}
            tiktokUsername={tiktokUsername}
            statusMessage={statusMessage}
            muted={muted}
            zoom={zoom}
            onConnect={handleConnectTikTok}
            onDisconnect={handleDisconnectTikTok}
            onToggleMute={handleToggleMute}
            onChangeZoom={handleZoomChange}
            onToggleCleanMode={() => {
              setCleanMode(true);
              setMobilePanelOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
