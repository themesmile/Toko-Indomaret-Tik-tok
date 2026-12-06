import React, { useEffect, useState } from 'react';
import {
  Radio,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  ZoomIn,
  EyeOff,
} from 'lucide-react';
import type { TikTokConnectionState } from '../shared/catalog';

interface StudioPanelProps {
  tiktokStatus: TikTokConnectionState;
  tiktokUsername: string;
  statusMessage: string;
  muted: boolean;
  zoom: number;
  onConnect: (username: string) => void;
  onDisconnect: () => void;
  onToggleMute: () => void;
  onChangeZoom: (zoom: number) => void;
  onToggleCleanMode: () => void;
}

export const StudioPanel: React.FC<StudioPanelProps> = ({
  tiktokStatus,
  tiktokUsername,
  statusMessage,
  muted,
  zoom,
  onConnect,
  onDisconnect,
  onToggleMute,
  onChangeZoom,
  onToggleCleanMode,
}) => {
  const [inputHandle, setInputHandle] = useState(tiktokUsername || 'bluepitox');

  useEffect(() => {
    if (tiktokUsername) {
      setInputHandle(tiktokUsername);
    }
  }, [tiktokUsername]);

  const isConnected = tiktokStatus === 'connected';
  const isConnecting = tiktokStatus === 'connecting';

  const handleSubmitConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (isConnected) {
      onDisconnect();
    } else {
      onConnect(inputHandle);
    }
  };

  return (
    <aside className="studio-scroll flex h-full w-full flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900/95 p-4 text-slate-100 shadow-2xl lg:w-[360px] lg:max-h-[calc(100dvh-2rem)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h2 className="font-display text-base font-bold tracking-tight text-white">
            Panel TikTok Studio
          </h2>
          <p className="text-xs text-slate-400">
            Koneksi Live Asli &amp; Pengaturan Layar
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Nyalakan Suara (M)' : 'Bisukan Suara (M)'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 transition hover:border-slate-500 hover:bg-slate-700"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
          </button>
          <button
            type="button"
            onClick={onToggleCleanMode}
            title="Mode Bersih OBS / TikTok Studio (H)"
            className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-xs font-semibold text-slate-200 transition hover:border-amber-400 hover:text-amber-300"
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span>Bersih</span>
          </button>
        </div>
      </div>

      {/* 1. TikTok-Live-Connector Panel */}
      <section className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Radio className="h-3.5 w-3.5 text-rose-500" />
            TikTok-Live-Connector
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
              isConnected
                ? 'bg-emerald-500/20 text-emerald-300'
                : isConnecting
                  ? 'bg-amber-500/20 text-amber-300'
                  : tiktokStatus === 'error'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-slate-800 text-slate-400'
            }`}
          >
            {isConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {isConnected
              ? 'LIVE'
              : isConnecting
                ? 'MENGHUBUNGKAN'
                : tiktokStatus === 'error'
                  ? 'GAGAL'
                  : 'SIAGA'}
          </span>
        </div>

        <form onSubmit={handleSubmitConnect} className="flex gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
              @
            </span>
            <input
              type="text"
              value={inputHandle}
              onChange={(e) => setInputHandle(e.target.value)}
              placeholder="username_tiktok"
              disabled={isConnected || isConnecting}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pl-6 pr-2.5 text-xs font-medium text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={isConnecting}
            className={`rounded-lg px-3 py-2 text-xs font-bold text-white transition ${
              isConnected
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-blue-600 hover:bg-blue-500 disabled:opacity-50'
            }`}
          >
            {isConnected ? 'Putus' : isConnecting ? '...' : 'Hubung'}
          </button>
        </form>

        <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
          {statusMessage}
        </p>
      </section>

      {/* 2. Panduan Interaksi Penonton Live */}
      <section className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
        <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          Cara Pesan Penonton Live
        </div>
        <div className="space-y-2 text-[11px] leading-relaxed text-slate-300">
          <p>
            Penjaga toko hanya melayani pengunjung asli dari TikTok Live{' '}
            <span className="font-bold text-white">@{tiktokUsername || 'bluepitox'}</span>.
          </p>
          <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5 text-slate-300">
            <div className="font-bold text-amber-300">Chat Pesanan Bebas:</div>
            <div className="mt-0.5">
              Ketik <span className="font-bold text-white">@namabarang</span> apa saja di chat live
              (contoh: <span className="text-sky-300">@rokok</span>,{' '}
              <span className="text-sky-300">@galon</span>,{' '}
              <span className="text-sky-300">@kopi_susu</span>,{' '}
              <span className="text-sky-300">@beras</span>).
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5 text-slate-300">
            <div className="font-bold text-emerald-300">Event Live Otomatis:</div>
            <div className="mt-0.5">
              Tamu join masuk ke minimarket, Tap Like mengaktifkan Rush 2x, dan Gift mendapat
              prioritas antrean VIP.
            </div>
          </div>
        </div>
      </section>

      {/* 3. Camera Framing for TikTok Live Studio */}
      <section className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-300">
          <span className="flex items-center gap-1.5">
            <ZoomIn className="h-3.5 w-3.5 text-blue-400" />
            Zoom Kamera 9:16
          </span>
          <span className="tabular-nums text-slate-400">{zoom.toFixed(2)}x</span>
        </div>
        <input
          type="range"
          min="0.82"
          max="1.30"
          step="0.02"
          value={zoom}
          onChange={(e) => onChangeZoom(parseFloat(e.target.value))}
          className="w-full accent-blue-500"
        />
        <p className="mt-2 text-[11px] text-slate-400">
          Tip TikTok Live Studio: Tekan tombol <span className="font-bold text-slate-200">Bersih</span> (atau huruf <kbd className="rounded bg-slate-800 px-1 py-0.5 text-[10px]">H</kbd>) untuk menyembunyikan panel ini sebelum Window Capture.
        </p>
      </section>
    </aside>
  );
};
