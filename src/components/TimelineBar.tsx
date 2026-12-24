import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Diamond,
  Film,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { EasingType, Keyframe, SceneElement } from '../types/previs';
import { formatTimecode } from '../utils/interpolation';

interface TimelineBarProps {
  currentTime: number;
  duration: number;
  fps: number;
  isPlaying: boolean;
  isLooping: boolean;
  selectedElement: SceneElement | null;
  keyframes: Keyframe[];
  easing: EasingType;
  keyframeNotice: string | null;
  onSeek: (time: number) => void;
  onTogglePlay: () => void;
  onToggleLoop: () => void;
  onResetTime: () => void;
  onChangeDuration: (dur: number) => void;
  onChangeEasing: (e: EasingType) => void;
  onAddKeyframe: () => void;
  onDeleteKeyframe: (id: string) => void;
  onOpenVideoStudio: () => void;
}

export const TimelineBar: React.FC<TimelineBarProps> = ({
  currentTime,
  duration,
  fps,
  isPlaying,
  isLooping,
  selectedElement,
  keyframes,
  easing,
  keyframeNotice,
  onSeek,
  onTogglePlay,
  onToggleLoop,
  onResetTime,
  onChangeDuration,
  onChangeEasing,
  onAddKeyframe,
  onDeleteKeyframe,
  onOpenVideoStudio,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [durDraft, setDurDraft] = useState(String(duration));

  useEffect(() => {
    setDurDraft(String(duration));
  }, [duration]);

  const commitDuration = (raw: string) => {
    const parsed = parseInt(raw, 10);
    if (!Number.isFinite(parsed)) {
      setDurDraft(String(duration));
      return;
    }
    const clamped = Math.max(1, Math.min(600, parsed));
    setDurDraft(String(clamped));
    if (clamped !== duration) onChangeDuration(clamped);
  };

  const ticks = useMemo(() => {
    const step =
      duration <= 20
        ? 1
        : duration <= 40
        ? 2
        : duration <= 120
        ? 5
        : duration <= 240
        ? 10
        : 30;
    const list: number[] = [];
    for (let s = 0; s <= duration; s += step) {
      list.push(s);
    }
    if (list[list.length - 1] !== duration) {
      list.push(duration);
    }
    return list;
  }, [duration]);

  const formatTick = (sec: number) => {
    if (duration < 60 && sec < 60) return `${sec}s`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const selectedKeyframes = selectedElement
    ? keyframes
        .filter((k) => k.elementId === selectedElement.id)
        .sort((a, b) => a.time - b.time)
    : [];

  const allTimes = Array.from(new Set(keyframes.map((k) => Number(k.time.toFixed(2)))));

  const seekFromClientX = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(Number((pct * duration).toFixed(2)));
  };

  const handlePointerDownTrack = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    seekFromClientX(e.clientX);
  };

  const handlePointerMoveTrack = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    seekFromClientX(e.clientX);
  };

  const playheadPct = Math.max(0, Math.min(100, (currentTime / duration) * 100));

  return (
    <div className="st-panel border-t px-3 py-1.5 flex flex-col gap-1.5 select-none">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onResetTime}
            className="st-tile rounded-lg p-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            title="Return to 00:00:00"
            aria-label="Rewind to start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onSeek(Math.max(0, Number((currentTime - 0.5).toFixed(2))))}
            className="st-tile rounded-lg p-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            title="Step Back 0.5s"
            aria-label="Step back"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onTogglePlay}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
              isPlaying
                ? 'st-pill-active'
                : 'st-tile text-zinc-800 dark:text-zinc-100'
            }`}
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            onClick={() => onSeek(Math.min(duration, Number((currentTime + 0.5).toFixed(2))))}
            className="st-tile rounded-lg p-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            title="Step Forward 0.5s"
            aria-label="Step forward"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggleLoop}
            className={`rounded-lg p-1 cursor-pointer ${
              isLooping
                ? 'st-pill-active'
                : 'st-tile text-zinc-500 dark:text-zinc-400'
            }`}
            title="Loop Timeline"
            aria-label="Toggle loop"
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <span className="st-well ml-0.5 rounded-lg px-2 py-0.5 text-[11px] font-mono-tabular text-zinc-800 dark:text-zinc-100">
            {formatTimecode(currentTime, fps)}{' '}
            <span className="text-zinc-400">/ {duration}s</span>
          </span>

          {keyframeNotice && (
            <span className="hidden sm:inline-block rounded-lg bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-[#C85A17] dark:text-[#E07A2E]">
              {keyframeNotice}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={easing}
            onChange={(e) => onChangeEasing(e.target.value as EasingType)}
            className="st-well rounded-lg px-1.5 py-1 text-[10px] text-zinc-700 dark:text-zinc-300"
            title="Interpolation curve"
          >
            <option value="easeInOut">Ease In-Out</option>
            <option value="linear">Linear</option>
            <option value="easeIn">Ease In</option>
            <option value="easeOut">Ease Out</option>
          </select>

          <button
            onClick={onAddKeyframe}
            disabled={!selectedElement}
            className="st-tile flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            title="Set keyframe at current time (Shortcut: K)"
          >
            <Diamond className="w-3 h-3 fill-[#E07A2E] text-[#E07A2E]" />
            Key (K)
          </button>

          {selectedKeyframes.length > 0 && (() => {
            const activeKf = selectedKeyframes.find(
              (k) => Math.abs(k.time - currentTime) < 0.12
            );
            return (
              <div className="flex items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                <span className="font-mono-tabular">{selectedKeyframes.length}k</span>
                {activeKf && (
                  <button
                    type="button"
                    onClick={() => onDeleteKeyframe(activeKf.id)}
                    className="flex items-center gap-0.5 rounded-lg bg-red-500/15 px-1.5 py-0.5 text-[10px] font-medium text-red-600 dark:text-red-400 hover:bg-red-500/25 cursor-pointer whitespace-nowrap"
                    title={`Delete keyframe @ ${activeKf.time.toFixed(2)}s`}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Del</span>
                  </button>
                )}
              </div>
            );
          })()}

          <div className="st-well flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[10px] font-mono-tabular text-zinc-700 dark:text-zinc-300" title="Custom Timeline Duration (1 to 600 seconds)">
            <button
              type="button"
              onClick={() => onChangeDuration(Math.max(1, duration - 5))}
              className="px-1 hover:text-[#E07A2E] cursor-pointer"
              aria-label="Shorten timeline by 5 seconds"
            >
              -
            </button>
            <input
              type="number"
              min={1}
              max={600}
              step={1}
              value={durDraft}
              onChange={(e) => setDurDraft(e.target.value)}
              onBlur={() => commitDuration(durDraft)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitDuration(durDraft);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="w-10 bg-transparent text-center focus:outline-none text-[10px]"
              aria-label="Timeline duration in seconds"
            />
            <span className="text-zinc-400">s</span>
            <button
              type="button"
              onClick={() => onChangeDuration(Math.min(600, duration + 5))}
              className="px-1 hover:text-[#E07A2E] cursor-pointer"
              aria-label="Extend timeline by 5 seconds"
            >
              +
            </button>
            <select
              value=""
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (Number.isFinite(v)) onChangeDuration(v);
              }}
              className="w-4 bg-transparent text-zinc-500 cursor-pointer focus:outline-none"
              aria-label="Quick duration presets"
              title="Quick duration presets"
            >
              <option value="" disabled>
                Presets
              </option>
              {[8, 15, 30, 60, 120, 300, 600].map((v) => (
                <option key={v} value={v}>
                  {v >= 60 ? `${v / 60}m (${v}s)` : `${v}s`}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={onOpenVideoStudio}
            className="st-pill-active flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            title="Camera Motion Presets & HD Video Export"
          >
            <Film className="w-3 h-3" />
            Make Video
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        onPointerDown={handlePointerDownTrack}
        onPointerMove={handlePointerMoveTrack}
        className="st-well relative h-6 rounded-lg cursor-pointer overflow-hidden"
      >
        {ticks.map((sec) => {
          const leftPct = (sec / duration) * 100;
          return (
            <div
              key={sec}
              className="absolute top-0 bottom-0 border-l border-[#cfd4dc] dark:border-[#262930] pointer-events-none"
              style={{ left: `${leftPct}%` }}
            >
              <span className="ml-1 text-[9px] font-mono-tabular text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                {formatTick(sec)}
              </span>
            </div>
          );
        })}

        {allTimes.map((t) => (
          <div
            key={`all-${t}`}
            className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-600 -translate-x-1/2 pointer-events-none"
            style={{ left: `${(t / duration) * 100}%` }}
          />
        ))}

        {selectedKeyframes.map((k) => {
          const isNearPlayhead = Math.abs(k.time - currentTime) < 0.12;
          return (
            <button
              key={k.id}
              type="button"
              onPointerDown={(e) => {
                // Prevent trackRef setPointerCapture from swallowing click/dblclick
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSeek(k.time);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onDeleteKeyframe(k.id);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDeleteKeyframe(k.id);
              }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 p-1.5 cursor-pointer group"
              style={{ left: `${(k.time / duration) * 100}%` }}
              title={`Keyframe @ ${k.time.toFixed(2)}s (Click to jump · Double-click or Right-click to remove)`}
              aria-label={`Keyframe at ${k.time.toFixed(2)} seconds`}
            >
              <span
                className={`block rotate-45 border transition-transform ${
                  isNearPlayhead
                    ? 'w-3 h-3 bg-white dark:bg-[#fff7ed] border-[#E07A2E] ring-2 ring-[#E07A2E]/60 scale-110'
                    : 'w-2.5 h-2.5 bg-[#E07A2E] border-white dark:border-[#16171a] group-hover:scale-125'
                }`}
              />
            </button>
          );
        })}

        <div
          className="absolute top-0 bottom-0 w-0.5 bg-[#E07A2E] z-20 pointer-events-none"
          style={{ left: `${playheadPct}%` }}
        >
          <div className="w-2.5 h-2.5 bg-[#E07A2E] -translate-x-[4px] rounded-b-sm" />
        </div>
      </div>
    </div>
  );
};
