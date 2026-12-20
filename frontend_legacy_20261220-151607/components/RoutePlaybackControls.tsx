'use client';

import type { RoutePlaybackController } from '@/hooks/useRoutePlayback';

interface RoutePlaybackControlsProps {
  playback: RoutePlaybackController;
  disabled?: boolean;
}

export function RoutePlaybackControls({
  playback,
  disabled = false,
}: RoutePlaybackControlsProps) {
  const showReset = playback.phase !== 'idle' || playback.progress > 0;
  const isDwelling = playback.phase === 'dwell' && playback.dwellingDay !== null;

  return (
    <div className="flex items-center gap-0.5 rounded-full bg-white/10 px-1 py-0.5">
      <button
        type="button"
        disabled={disabled}
        onClick={playback.togglePlay}
        aria-label={playback.playing ? 'Pause route playback' : 'Play route playback'}
        className="rounded-full px-2.5 py-1 transition-colors hover:bg-white/15 disabled:opacity-40"
      >
        {playback.playing ? '⏸ Pause' : '▶ Play'}
      </button>

      {isDwelling && (
        <>
          <div className="mx-0.5 h-3.5 w-px bg-white/20" />
          <div className="flex items-center gap-1.5 px-1">
            <div className="h-1 w-8 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full bg-orange-400 transition-[width] duration-100 ease-linear"
                style={{ width: `${Math.max(0, Math.min(100, (1 - playback.phaseProgress) * 100))}%` }}
              />
            </div>
            <button
              type="button"
              onClick={playback.skipDwell}
              aria-label="Skip destination pause and continue"
              className="rounded-full bg-orange-500/90 px-2 py-0.5 text-[10px] font-bold text-white transition-colors hover:bg-orange-400"
            >
              Continue ›
            </button>
          </div>
        </>
      )}

      <div className="mx-0.5 h-3.5 w-px bg-white/20" />

      <button
        type="button"
        disabled={disabled || playback.speed <= 0.2}
        onClick={() => playback.stepSpeed(-0.2)}
        aria-label="Decrease playback speed"
        className="rounded-full px-1.5 py-1 transition-colors hover:bg-white/15 disabled:opacity-35"
      >
        -0.2x
      </button>
      <span
        aria-label="Playback speed"
        className="min-w-[34px] text-center font-mono text-[10px] text-orange-300"
      >
        {playback.speed.toFixed(1)}x
      </span>
      <button
        type="button"
        disabled={disabled || playback.speed >= 3.0}
        onClick={() => playback.stepSpeed(0.2)}
        aria-label="Increase playback speed"
        className="rounded-full px-1.5 py-1 transition-colors hover:bg-white/15 disabled:opacity-35"
      >
        +0.2x
      </button>

      {showReset && (
        <>
          <div className="mx-0.5 h-3.5 w-px bg-white/20" />
          <button
            type="button"
            onClick={playback.reset}
            aria-label="Reset route playback"
            className="rounded-full px-2 py-1 transition-colors hover:bg-white/15"
          >
            ↺ Reset
          </button>
        </>
      )}
    </div>
  );
}
