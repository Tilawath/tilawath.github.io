import React, { useCallback, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Loader2,
} from 'lucide-react';
import { AudioMode, Reciter, RepeatMode, Surah, TranslationEdition } from '../types';
import { formatTime, padSurah2 } from '../utils/formatTime';

interface FloatingMiniPlayerProps {
  surah: Surah;
  reciter: Reciter | null;
  effectiveAudioMode?: AudioMode;
  currentTranslation?: TranslationEdition | null;
  coverImageUrl?: string | null;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  onTogglePlayPause: () => void;
  onSeekTo: (seconds: number) => void;
  onPreviousSurah: () => void;
  onNextSurah: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

export const FloatingMiniPlayer: React.FC<FloatingMiniPlayerProps> = ({
  surah,
  reciter,
  effectiveAudioMode = 'arabic',
  currentTranslation = null,
  coverImageUrl,
  isPlaying,
  isBuffering,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  onTogglePlayPause,
  onSeekTo,
  onPreviousSurah,
  onNextSurah,
  onToggleShuffle,
  onCycleRepeat,
}) => {
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const progressRatio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const thumbSrc = coverImageUrl || `${import.meta.env.BASE_URL}icons/icon-192.png`;

  const seekFromClientX = useCallback(
    (clientX: number) => {
      if (!sliderRef.current || duration <= 0) return;
      const rect = sliderRef.current.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      onSeekTo(ratio * duration);
    },
    [duration, onSeekTo]
  );

  const repeatBadge =
    repeatMode === '1x'
      ? '1x'
      : repeatMode === '2x'
        ? '2x'
        : repeatMode === 'infinity'
          ? '∞'
          : null;

  return (
    <div className="min-h-screen w-full bg-[#F7F5F0] text-[#141414] p-3.5 flex flex-col justify-between select-none">
      {/* Top Info Row */}
      <div className="flex items-center gap-3.5">
        <img
          src={thumbSrc}
          alt={surah.nameEn}
          className="w-14 h-14 rounded-xl object-cover shadow-md border border-black/10 shrink-0"
        />

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-[0.06em] text-[#141414]/55 truncate">
            Surah {padSurah2(surah.number)} · {surah.revelationType}
            {effectiveAudioMode !== 'arabic' && currentTranslation
              ? ` · ${currentTranslation.languageCode.toUpperCase()} ${effectiveAudioMode === 'bilingual' ? 'Arabic+Trans' : 'Translation'}`
              : ''}
          </p>
          <h2 className="text-lg font-extrabold uppercase tracking-tight leading-tight truncate">
            {surah.nameEn}
          </h2>
          <p className="text-xs text-[#141414]/70 truncate flex items-center gap-1.5 mt-0.5">
            <span className="font-arabic text-sm leading-none">{surah.nameAr}</span>
            <span className="text-[#141414]/35">•</span>
            <span className="truncate">
              {effectiveAudioMode !== 'arabic' && currentTranslation
                ? currentTranslation.reciterName || currentTranslation.translator
                : reciter?.name || 'Saad Al Ghamdi'}
            </span>
          </p>
        </div>

        <span className="font-mono text-[11px] tabular-nums text-[#141414]/65 shrink-0 self-start">
          {formatTime(currentTime)} / {duration > 0 ? formatTime(duration) : '00:00'}
        </span>
      </div>

      {/* Scrubber Slider */}
      <div
        ref={sliderRef}
        role="slider"
        tabIndex={0}
        aria-label="Mini player progress"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration || 0)}
        aria-valuenow={Math.round(currentTime)}
        onPointerDown={(e) => {
          if (duration <= 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setIsDragging(true);
          seekFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (isDragging) seekFromClientX(e.clientX);
        }}
        onPointerUp={() => setIsDragging(false)}
        onPointerCancel={() => setIsDragging(false)}
        className="relative h-5 flex items-center cursor-pointer group touch-none my-1"
      >
        <div className="w-full h-[4px] rounded-full bg-[#141414]/[0.12] overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              width: `${progressRatio * 100}%`,
              backgroundColor: 'var(--accent-color)',
            }}
          />
        </div>
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white accent-glow"
          style={{
            left: `${progressRatio * 100}%`,
            backgroundColor: 'var(--accent-color)',
          }}
        />
      </div>

      {/* Full Controls Row */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onToggleShuffle}
          title={shuffle ? 'Shuffle: On' : 'Shuffle: Off'}
          className={`p-2 rounded-full transition-colors ${
            shuffle ? 'bg-white shadow-sm' : 'text-[#141414]/55 hover:bg-white/60'
          }`}
          style={shuffle ? { color: 'var(--accent-color)' } : undefined}
        >
          <Shuffle className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onPreviousSurah}
            title="Previous Surah"
            className="p-2 rounded-full text-[#141414]/75 hover:bg-white/70"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-11 h-11 rounded-full text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-transform"
            style={{ backgroundColor: 'var(--accent-color)' }}
          >
            {isBuffering ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4 fill-white" />
            ) : (
              <Play className="w-4 h-4 fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextSurah}
            title="Next Surah"
            className="p-2 rounded-full text-[#141414]/75 hover:bg-white/70"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>
        </div>

        <button
          type="button"
          onClick={onCycleRepeat}
          title={`Repeat: ${repeatMode}`}
          className={`relative p-2 rounded-full transition-colors ${
            repeatMode !== 'off' ? 'bg-white shadow-sm' : 'text-[#141414]/55 hover:bg-white/60'
          }`}
          style={repeatMode !== 'off' ? { color: 'var(--accent-color)' } : undefined}
        >
          <Repeat className="w-4 h-4" />
          {repeatBadge && (
            <span
              className="absolute -top-0.5 -right-1 min-w-[16px] h-[14px] px-1 rounded-full text-[9px] font-bold text-white flex items-center justify-center leading-none"
              style={{ backgroundColor: 'var(--accent-color)' }}
            >
              {repeatBadge}
            </span>
          )}
        </button>
      </div>
    </div>
  );
};
