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
  PRODUCT_CATALOG,
  formatRupiah,
  parseChatOrder,
  type ClientToServerEvent,
  type ProductId,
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

  const [started, setStarted] = useState(false);
  const [titleUsername, setTitleUsername] = useState('');
  const [cleanMode, setCleanMode] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  const [tiktokStatus, setTiktokStatus] = useState<TikTokConnectionState>('disconnected');
  const [tiktokUsername, setTiktokUsername] = useState('');
  const [statusMessage, setStatusMessage] = useState(
    'Siap dihubungkan ke akun TikTok yang sedang Live, atau langsung main dengan Mode Uji Coba.',
  );
  const [allowPlainKeywords, setAllowPlainKeywords] = useState(true);
  const [viewerCount, setViewerCount] = useState(0);

  const [muted, setMuted] = useState(false);
  const [zoom, setZoom] = useState(1.0);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [hud, setHud] = useState<EngineHudSnapshot>({
    revenue: 0,
    ordersServed: 0,
    queueCount: 0,
    visitorCount: 2,
    rushMeter: 0,
    rushActive: false,
    rushSecondsLeft: 0,
    activeWorkerTask: 'Siap melayani!',
  });

  const [feed, setFeed] = useState<TickerFeedItem[]>([
    {
      id: 'welcome_1',
      user: 'TOKO LIVE 24',
      text: 'Ketik @rokok, @kopi, @mie, @minuman di chat!',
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
      onOrderCompleted: (order, earned) => {
        const prod = PRODUCT_CATALOG[order.productId];
        pushFeed({
          id: `done_${order.id}`,
          user: `@${order.username}`,
          text: `dilayani ${prod.shortLabel} (+${formatRupiah(earned)})`,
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
            const prod = PRODUCT_CATALOG[msg.productId];
            pushFeed({
              id: msg.id,
              user: `@${msg.username}`,
              text: `pesan ${prod.command}`,
              accentHex: prod.accentHex,
            });
            engine?.enqueueOrder({
              id: msg.id,
              username: msg.username,
              nickname: msg.nickname,
              productId: msg.productId,
              isVip: false,
            });
          } else if (msg.type === 'tiktok:gift') {
            const prod = PRODUCT_CATALOG[msg.productId];
            pushFeed({
              id: msg.id,
              user: `@${msg.username}`,
              text: `kirim ${msg.giftName} x${msg.repeatCount} (VIP ${prod.shortLabel})`,
              accentHex: '#facc15',
              isVip: true,
            });
            engine?.enqueueOrder({
              id: msg.id,
              username: msg.username,
              nickname: msg.nickname,
              productId: msg.productId,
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
              user: `@${msg.username}`,
              text: 'masuk ke minimarket',
              accentHex: '#38bdf8',
            });
          } else if (msg.type === 'tiktok:social') {
            engine?.handleLikes(msg.action === 'share' ? 12 : 6);
            pushFeed({
              id: `soc_${msg.timestamp}_${msg.username}`,
              user: `@${msg.username}`,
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
        allowPlainKeywords,
      });
    },
    [allowPlainKeywords, sendWs],
  );

  const handleDisconnectTikTok = useCallback(() => {
    sendWs({ type: 'tiktok:disconnect' });
  }, [sendWs]);

  const handleTogglePlainKeywords = useCallback(
    (enabled: boolean) => {
      setAllowPlainKeywords(enabled);
      sendWs({ type: 'tiktok:config', allowPlainKeywords: enabled });
    },
    [sendWs],
  );

  const handleStartGame = useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();
      soundSynth.unlock();
      setStarted(true);
      engineRef.current?.setGameStarted(true);
      if (titleUsername.trim()) {
        handleConnectTikTok(titleUsername);
      }
    },
    [handleConnectTikTok, titleUsername],
  );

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

  // Keyboard shortcuts: Enter/Space to start on Title Screen, M to mute, H for Clean Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA';
      if (isInput) return;

      if (!started && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleStartGame();
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      } else if (e.key === 'h' || e.key === 'H') {
        setCleanMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStartGame, handleToggleMute, started]);

  // Simulation handlers for Streamer Studio Testing
  const handleSimulateChat = useCallback(
    (username: string, comment: string) => {
      soundSynth.unlock();
      if (!started) {
        setStarted(true);
        engineRef.current?.setGameStarted(true);
      }
      const parsed = parseChatOrder(comment, true);
      if (!parsed) {
        pushFeed({
          id: `sim_msg_${Date.now()}`,
          user: `@${username}`,
          text: comment,
          accentHex: '#64748b',
        });
        return;
      }
      pushFeed({
        id: `sim_ord_${Date.now()}`,
        user: `@${username}`,
        text: `pesan ${parsed.product.command}`,
        accentHex: parsed.product.accentHex,
      });
      engineRef.current?.enqueueOrder({
        id: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        username,
        nickname: username,
        productId: parsed.product.id,
        isVip: false,
      });
    },
    [pushFeed, started],
  );

  const handleSimulateProduct = useCallback(
    (username: string, productId: ProductId) => {
      soundSynth.unlock();
      if (!started) {
        setStarted(true);
        engineRef.current?.setGameStarted(true);
      }
      const prod = PRODUCT_CATALOG[productId];
      pushFeed({
        id: `sim_prod_${Date.now()}`,
        user: `@${username}`,
        text: `pesan ${prod.command}`,
        accentHex: prod.accentHex,
      });
      engineRef.current?.enqueueOrder({
        id: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        username,
        nickname: username,
        productId,
        isVip: false,
      });
    },
    [pushFeed, started],
  );

  const handleSimulateJoin = useCallback(
    (username: string) => {
      soundSynth.unlock();
      engineRef.current?.handleViewerJoin(username, username);
      pushFeed({
        id: `sim_join_${Date.now()}`,
        user: `@${username}`,
        text: 'masuk ke minimarket',
        accentHex: '#38bdf8',
      });
    },
    [pushFeed],
  );

  const handleSimulateLike = useCallback((count: number) => {
    soundSynth.unlock();
    engineRef.current?.handleLikes(count);
  }, []);

  const handleSimulateGift = useCallback(
    (username: string, giftName: string, diamonds: number) => {
      soundSynth.unlock();
      if (!started) {
        setStarted(true);
        engineRef.current?.setGameStarted(true);
      }
      const keys = Object.keys(PRODUCT_CATALOG) as ProductId[];
      const randomProd = PRODUCT_CATALOG[keys[Math.floor(Math.random() * keys.length)]];
      pushFeed({
        id: `sim_gift_${Date.now()}`,
        user: `@${username}`,
        text: `kirim ${giftName} (VIP ${randomProd.shortLabel})`,
        accentHex: '#facc15',
        isVip: true,
      });
      engineRef.current?.enqueueOrder({
        id: `vip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        username,
        nickname: username,
        productId: randomProd.id,
        isVip: true,
        giftName,
        diamondCount: diamonds,
      });
    },
    [pushFeed, started],
  );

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
                  className={`whitespace-nowrap rounded-md border bg-slate-950/92 px-2 py-0.5 text-[10px] font-bold shadow-md ${
                    label.isVip
                      ? 'text-amber-300'
                      : label.isWorker
                        ? 'text-sky-200'
                        : 'text-white'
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
        {started && (
          <header className="pointer-events-none relative z-10 flex flex-col gap-1.5 p-2.5">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/88 px-3 py-2 shadow-lg">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-600 text-xs font-extrabold text-white">
                  24
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-xs font-bold tracking-tight text-white">
                      TOKO LIVE 24
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                        tiktokStatus === 'connected'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {tiktokStatus === 'connected' ? `LIVE @${tiktokUsername}` : 'STUDIO'}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2.5 text-[10px] font-semibold text-slate-300">
                    <span className="flex items-center gap-1 tabular-nums">
                      <ShoppingBag className="h-3 w-3 text-emerald-400" />
                      {hud.ordersServed} Terjual
                    </span>
                    <span className="flex items-center gap-1 tabular-nums">
                      <Users className="h-3 w-3 text-sky-400" />
                      {viewerCount > 0 ? viewerCount : hud.visitorCount} Tamu
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Omzet Kasir
                </div>
                <div className="font-display text-sm font-extrabold text-amber-300 tabular-nums">
                  {formatRupiah(hud.revenue)}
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
        )}

        {/* Spacer keeping >85% center viewport completely open */}
        <div className="pointer-events-none flex-1" />

        {/* BOTTOM CHAT ORDER TICKER & QUICK ACTION STRIP */}
        {started && (
          <footer className="relative z-10 flex flex-col gap-1.5 p-2.5">
            <div className="pointer-events-none flex flex-col gap-1">
              {feed.map((entry, idx) => (
                <div
                  key={entry.id}
                  style={{ opacity: idx === 0 ? 1 : idx === 1 ? 0.8 : 0.6 }}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-800/90 bg-slate-950/88 px-2.5 py-1 text-[11px] shadow"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-sm"
                    style={{ backgroundColor: entry.accentHex }}
                  />
                  <span className="truncate font-bold text-white">{entry.user}</span>
                  <span className="truncate text-slate-300">{entry.text}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/92 px-2.5 py-1.5">
              <span className="truncate text-[10px] font-semibold text-amber-300">
                Ketik: @rokok @kopi @mie @minuman @snack @roti @es @baterai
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
        )}

        {/* TITLE SCREEN OVERLAY (Atmospheric Orbiting Minimarket behind it) */}
        {!started && (
          <div className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-b from-slate-950/88 via-slate-950/25 to-slate-950/95 p-5">
            {/* Custom SVG Title Lockup in calm upper area */}
            <div className="mt-4 flex flex-col items-center text-center">
              <svg
                viewBox="0 0 320 112"
                className="w-full max-w-[300px] drop-shadow-[0_6px_18px_rgba(0,0,0,0.6)]"
                aria-label="Kasir Minimarket Live"
              >
                <rect x="8" y="8" width="304" height="96" rx="18" fill="#0f172a" stroke="#334155" strokeWidth="2.5" />
                <rect x="8" y="8" width="304" height="12" rx="6" fill="#e11d48" />
                <rect x="8" y="20" width="304" height="8" fill="#1d4ed8" />
                <rect x="8" y="28" width="304" height="5" fill="#facc15" />
                <text
                  x="160"
                  y="62"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontFamily="Space Grotesk, sans-serif"
                  fontWeight="800"
                  fontSize="24"
                  letterSpacing="0.5"
                >
                  KASIR MINIMARKET
                </text>
                <rect x="96" y="72" width="128" height="22" rx="6" fill="#e11d48" />
                <text
                  x="160"
                  y="87"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight="800"
                  fontSize="12"
                  letterSpacing="1.6"
                >
                  TIKTOK LIVE 3D
                </text>
              </svg>
              <p className="mt-2.5 max-w-[270px] rounded-lg bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-slate-200">
                Penjaga toko AI mengambilkan pesanan chat penonton secara real-time.
              </p>
            </div>

            {/* Bottom Start & Optional @username Live Connect */}
            <form
              onSubmit={handleStartGame}
              className="flex flex-col gap-2.5 rounded-2xl border border-slate-700/90 bg-slate-950/92 p-4 shadow-2xl"
            >
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Username TikTok Live (Opsional)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                  @
                </span>
                <input
                  type="text"
                  value={titleUsername}
                  onChange={(e) => setTitleUsername(e.target.value)}
                  placeholder="username_kamu (kosongkan untuk uji coba)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 pl-7 pr-3 text-xs font-semibold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-amber-400 py-3 font-display text-sm font-extrabold tracking-wide text-slate-950 shadow-lg transition hover:bg-amber-300 active:scale-[0.99]"
              >
                BUKA TOKO &amp; MULAI LIVE
              </button>

              <p className="text-center text-[10px] font-medium text-slate-400">
                Enter Mulai · Ketik @rokok/@kopi/@mie di Chat · M Suara · H Mode Bersih
              </p>
            </form>
          </div>
        )}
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
            allowPlainKeywords={allowPlainKeywords}
            muted={muted}
            zoom={zoom}
            onConnect={handleConnectTikTok}
            onDisconnect={handleDisconnectTikTok}
            onTogglePlainKeywords={handleTogglePlainKeywords}
            onToggleMute={handleToggleMute}
            onChangeZoom={handleZoomChange}
            onToggleCleanMode={() => {
              setCleanMode(true);
              setMobilePanelOpen(false);
            }}
            onSimulateChat={handleSimulateChat}
            onSimulateProduct={handleSimulateProduct}
            onSimulateJoin={handleSimulateJoin}
            onSimulateLike={handleSimulateLike}
            onSimulateGift={handleSimulateGift}
          />
        </div>
      )}
    </div>
  );
}
