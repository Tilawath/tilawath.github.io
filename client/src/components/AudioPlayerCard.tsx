import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  MoreVertical,
  Loader2,
  PictureInPicture2,
  Share2,
  Check,
  Globe,
  ChevronDown,
} from 'lucide-react';
import { AudioMode, Reciter, RepeatMode, Surah, TranslationEdition } from '../types';
import { padSurah2 } from '../utils/formatTime';
import { WaveformVisualizer } from './WaveformVisualizer';
import { OptionsPopover } from './OptionsPopover';

interface AudioPlayerCardProps {
  surah: Surah;
  reciter: Reciter | null;
  reciters: Reciter[];
  translations: TranslationEdition[];
  audioMode: AudioMode;
  effectiveAudioMode: AudioMode;
  selectedLanguage: string;
  currentTranslation: TranslationEdition | null;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  accentColor: string;
  error: string | null;
  notice: string | null;
  canPopOutMiniPlayer: boolean;
  isMiniPlayerOpen: boolean;
  canPromptInstall: boolean;
  shareCopied: boolean;
  onTogglePlayPause: () => void;
  onSeekTo: (seconds: number) => void;
  onPreviousSurah: () => void;
  onNextSurah: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSelectReciter: (id: string) => void;
  onSelectAudioMode: (mode: AudioMode) => void;
  onSelectTranslationLanguage: (languageCode: string) => void;
  onSelectAccentColor: (hex: string) => void;
  onDismissNotice: () => void;
  onToggleMiniPlayer: () => void;
  onPromptInstall: () => void;
  onShareSurah: () => void;
}

export const AudioPlayerCard: React.FC<AudioPlayerCardProps> = ({
  surah,
  reciter,
  reciters,
  translations,
  audioMode,
  effectiveAudioMode,
  selectedLanguage,
  currentTranslation,
  isPlaying,
  isBuffering,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  accentColor,
  error,
  notice,
  canPopOutMiniPlayer,
  isMiniPlayerOpen,
  canPromptInstall,
  shareCopied,
  onTogglePlayPause,
  onSeekTo,
  onPreviousSurah,
  onNextSurah,
  onToggleShuffle,
  onCycleRepeat,
  onSelectReciter,
  onSelectAudioMode,
  onSelectTranslationLanguage,
  onSelectAccentColor,
  onDismissNotice,
  onToggleMiniPlayer,
  onPromptInstall,
  onShareSurah,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const optionsTriggerRef = useRef<HTMLButtonElement | null>(null);

  const progressRatio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const languageCount = useMemo(
    () => new Set(translations.map((t) => t.languageCode.toLowerCase())).size,
    [translations]
  );

  const seekFromClientX = useCallback(
    (clientX: number) => {
      if (!sliderRef.current || duration <= 0) return;
      const rect = sliderRef.current.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      onSeekTo(ratio * duration);
    },
    [duration, onSeekTo]
  );

  const handleSliderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    seekFromClientX(e.clientX);
  };

  const handleSliderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    seekFromClientX(e.clientX);
  };

  const handleSliderPointerUp = () => {
    setIsDragging(false);
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onSeekTo(Math.min(duration, currentTime + 5));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onSeekTo(Math.max(0, currentTime - 5));
    }
  };

  const repeatBadge =
    repeatMode === '1x'
      ? '1x'
      : repeatMode === '2x'
        ? '2x'
        : repeatMode === 'infinity'
          ? '∞'
          : null;

  const repeatLabel =
    repeatMode === 'off'
      ? 'Repeat: Off'
      : repeatMode === '1x'
        ? 'Repeat: 1x'
        : repeatMode === '2x'
          ? 'Repeat: 2x'
          : 'Repeat: Unlimited';

  return (
    <section
      aria-label="Audio Player"
      className="relative z-30 rounded-3xl glass-player-card p-5 sm:p-6 lg:p-7 transition-shadow duration-300"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 items-center">
        {/* Left Side: 3-Tier Editorial Typography */}
        <div className="md:col-span-5 flex flex-col justify-center min-w-0">
          {/* Top line: Surah number & revelation type */}
          <p className="text-[12px] sm:text-[13px] font-medium tracking-[0.06em] text-[#141414]/55">
            Surah {padSurah2(surah.number)} <span className="mx-1">•</span> {surah.revelationType}
          </p>

          {/* Middle line: Bold, uppercase, large Current Surah Name */}
          <h1
            className="mt-1.5 text-2xl sm:text-[26px] lg:text-[27px] xl:text-[29px] font-extrabold uppercase tracking-[-0.02em] leading-[1.12] text-[#141414] break-words"
            title={surah.nameEn}
          >
            {surah.nameEn}
          </h1>

          {/* Bottom line: Arabic Surah name & current Reciter or Translator */}
          <p className="mt-2 text-[13px] sm:text-sm font-normal text-[#141414]/70 truncate flex items-center gap-1.5">
            <span className="font-arabic text-base sm:text-[17px] leading-none text-[#141414]/85">
              {surah.nameAr}
            </span>
            <span className="text-[#141414]/35">•</span>
            <span className="truncate">
              {effectiveAudioMode !== 'arabic' && currentTranslation
                ? currentTranslation.reciterName || currentTranslation.translator
                : reciter?.name || 'Saad Al Ghamdi'}
            </span>
          </p>

          {/* Always-visible Audio Mode & Multi-Language Pill */}
          <button
            type="button"
            data-options-trigger="true"
            onClick={() => setMenuOpen((prev) => !prev)}
            title="Switch between Arabic recitation and 8 translation languages"
            aria-label="Audio mode and translation languages"
            className="mt-2 self-start inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide bg-white/80 hover:bg-white border border-[#141414]/[0.11] text-[#141414]/80 shadow-sm transition-all"
          >
            {effectiveAudioMode !== 'arabic' && currentTranslation ? (
              <>
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--accent-color)' }}
                />
                <span className="font-mono uppercase text-[10px]">
                  {currentTranslation.languageCode}
                </span>
                <span className="text-[#141414]/35">•</span>
                <span>
                  {effectiveAudioMode === 'bilingual'
                    ? `Arabic + ${currentTranslation.languageName}`
                    : `${currentTranslation.languageName} Only`}
                </span>
              </>
            ) : (
              <>
                <Globe className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-color)' }} />
                <span>
                  Arabic <span className="text-[#141414]/35 mx-0.5">•</span> {languageCount}{' '}
                  Translations
                </span>
              </>
            )}
            <ChevronDown className="w-3 h-3 opacity-55 shrink-0" />
          </button>

          {/* Subtle status / error feedback */}
          {(error || notice) && (
            <div
              onClick={onDismissNotice}
              className={`mt-2.5 text-[11px] leading-snug px-2.5 py-1.5 rounded-xl border cursor-pointer ${
                error
                  ? 'bg-red-50/80 border-red-200/80 text-red-700'
                  : 'bg-white/60 border-[#141414]/10 text-[#141414]/75'
              }`}
            >
              {error || notice}
            </div>
          )}
        </div>

        {/* Right Side: Waveform, Scrubber & Transport Controls */}
        <div className="md:col-span-7 flex flex-col gap-3.5 min-w-0">
          {/* Top: Live/Animated Vertical-Bar Audio Waveform Visualizer */}
          <WaveformVisualizer
            surahNumber={surah.number}
            isPlaying={isPlaying}
            isBuffering={isBuffering}
            progressRatio={progressRatio}
            duration={duration}
            onSeekRatio={(ratio) => duration > 0 && onSeekTo(ratio * duration)}
          />

          {/* Middle: Sleek Horizontal Progress Slider with Glowing Circular Thumb */}
          <div
            ref={sliderRef}
            role="slider"
            tabIndex={0}
            aria-label="Audio playback progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration || 0)}
            aria-valuenow={Math.round(currentTime)}
            onPointerDown={handleSliderPointerDown}
            onPointerMove={handleSliderPointerMove}
            onPointerUp={handleSliderPointerUp}
            onPointerCancel={handleSliderPointerUp}
            onKeyDown={handleSliderKeyDown}
            className="relative h-5 flex items-center cursor-pointer group touch-none focus:outline-none"
          >
            {/* Track background */}
            <div className="w-full h-[4px] rounded-full bg-[#141414]/[0.11] overflow-hidden">
              {/* Filled track */}
              <div
                className="h-full rounded-full transition-[width] duration-75"
                style={{
                  width: `${progressRatio * 100}%`,
                  backgroundColor: 'var(--accent-color)',
                }}
              />
            </div>

            {/* Glowing circular thumb */}
            <div
              className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white accent-glow transition-transform duration-150 ${
                isDragging ? 'scale-125' : 'group-hover:scale-125'
              }`}
              style={{
                left: `${progressRatio * 100}%`,
                backgroundColor: 'var(--accent-color)',
              }}
            />
          </div>

          {/* Bottom: Transport & Utility Controls */}
          <div className="relative flex items-center justify-between pt-0.5">
            {/* Shuffle Toggle */}
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-pressed={shuffle}
              title={shuffle ? 'Shuffle: On' : 'Shuffle: Off'}
              aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
              className={`relative p-1.5 sm:p-2 rounded-full transition-all duration-150 hover:bg-white/65 ${
                shuffle ? 'bg-white/75 shadow-sm' : 'text-[#141414]/55 hover:text-[#141414]'
              }`}
              style={shuffle ? { color: 'var(--accent-color)' } : undefined}
            >
              <Shuffle className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
              {shuffle && (
                <span
                  className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
                  style={{ backgroundColor: 'var(--accent-color)' }}
                />
              )}
            </button>

            {/* Center Transport Cluster */}
            <div className="flex items-center gap-1 sm:gap-2 xl:gap-3">
              {/* Previous Surah */}
              <button
                type="button"
                onClick={onPreviousSurah}
                title="Previous Surah"
                aria-label="Previous Surah"
                className="p-2 rounded-full text-[#141414]/75 hover:text-[#141414] hover:bg-white/65 transition-all active:scale-95"
              >
                <SkipBack className="w-[18px] h-[18px] sm:w-5 sm:h-5 fill-current" />
              </button>

              {/* Prominent Circular Play / Pause Button */}
              <button
                type="button"
                onClick={onTogglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="relative w-12 h-12 sm:w-[50px] sm:h-[50px] rounded-full text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                style={{
                  backgroundColor: 'var(--accent-color)',
                  boxShadow:
                    '0 12px 26px -8px color-mix(in srgb, var(--accent-color) 65%, transparent)',
                }}
              >
                {isBuffering ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 fill-white" />
                ) : (
                  <Play className="w-5 h-5 fill-white ml-0.5" />
                )}
              </button>

              {/* Next Surah */}
              <button
                type="button"
                onClick={onNextSurah}
                title="Next Surah"
                aria-label="Next Surah"
                className="p-2 rounded-full text-[#141414]/75 hover:text-[#141414] hover:bg-white/65 transition-all active:scale-95"
              >
                <SkipForward className="w-[18px] h-[18px] sm:w-5 sm:h-5 fill-current" />
              </button>
            </div>

            {/* Right Utility Cluster: Repeat + Languages + Share + Mini Player + Three-Dot Menu */}
            <div className="flex items-center gap-0 sm:gap-0.5 relative">
              {/* 4-State Repeat Button */}
              <button
                type="button"
                onClick={onCycleRepeat}
                title={repeatLabel}
                aria-label={repeatLabel}
                className={`relative p-1.5 sm:p-2 rounded-full transition-all duration-150 hover:bg-white/65 ${
                  repeatMode !== 'off'
                    ? 'bg-white/75 shadow-sm'
                    : 'text-[#141414]/55 hover:text-[#141414]'
                }`}
                style={repeatMode !== 'off' ? { color: 'var(--accent-color)' } : undefined}
              >
                <Repeat className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
                {repeatBadge && (
                  <span
                    className="absolute -top-0.5 -right-1 min-w-[18px] h-[15px] px-1 rounded-full text-[9px] font-bold text-white flex items-center justify-center shadow-sm leading-none"
                    style={{ backgroundColor: 'var(--accent-color)' }}
                  >
                    {repeatBadge}
                  </span>
                )}
              </button>

              {/* Quick Translation Language Trigger */}
              <button
                type="button"
                data-options-trigger="true"
                onClick={() => setMenuOpen((prev) => !prev)}
                title={`Audio Mode & ${languageCount} Translation Languages`}
                aria-label="Open audio translation languages"
                className={`p-1.5 sm:p-2 rounded-full transition-all duration-150 hover:bg-white/65 ${
                  effectiveAudioMode !== 'arabic'
                    ? 'bg-white/80 shadow-sm'
                    : 'text-[#141414]/55 hover:text-[#141414]'
                }`}
                style={effectiveAudioMode !== 'arabic' ? { color: 'var(--accent-color)' } : undefined}
              >
                <Globe className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
              </button>

              {/* Minimal Share Link Button */}
              <button
                type="button"
                onClick={onShareSurah}
                title="Share Surah link"
                aria-label="Share Surah link"
                className={`p-1.5 sm:p-2 rounded-full transition-all duration-150 hover:bg-white/65 ${
                  shareCopied
                    ? 'bg-white/80 shadow-sm'
                    : 'text-[#141414]/55 hover:text-[#141414]'
                }`}
                style={shareCopied ? { color: 'var(--accent-color)' } : undefined}
              >
                {shareCopied ? (
                  <Check className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
                ) : (
                  <Share2 className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
                )}
              </button>

              {/* Floating Mini-Player Pop-out (Desktop Chrome/Edge) */}
              {canPopOutMiniPlayer && (
                <button
                  type="button"
                  onClick={onToggleMiniPlayer}
                  title={isMiniPlayerOpen ? 'Close Floating Mini Player' : 'Open Floating Mini Player'}
                  aria-label={isMiniPlayerOpen ? 'Close Floating Mini Player' : 'Open Floating Mini Player'}
                  className={`p-1.5 sm:p-2 rounded-full transition-all duration-150 hover:bg-white/65 ${
                    isMiniPlayerOpen
                      ? 'bg-white/80 shadow-sm'
                      : 'text-[#141414]/55 hover:text-[#141414]'
                  }`}
                  style={isMiniPlayerOpen ? { color: 'var(--accent-color)' } : undefined}
                >
                  <PictureInPicture2 className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
                </button>
              )}

              {/* Three-Dot (⋮) Options Menu Button */}
              <button
                ref={optionsTriggerRef}
                type="button"
                data-options-trigger="true"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="dialog"
                title="Reciter & Theme Options"
                aria-label="Reciter and theme options"
                className={`p-1.5 sm:p-2 rounded-full transition-all duration-150 hover:bg-white/65 ${
                  menuOpen
                    ? 'bg-white/85 text-[#141414] shadow-sm'
                    : 'text-[#141414]/65 hover:text-[#141414]'
                }`}
              >
                <MoreVertical className="w-[18px] h-[18px]" />
              </button>

              <OptionsPopover
                isOpen={menuOpen}
                onClose={() => setMenuOpen(false)}
                anchorRef={optionsTriggerRef}
                reciters={reciters}
                selectedReciterId={reciter?.id || ''}
                onSelectReciter={onSelectReciter}
                translations={translations}
                audioMode={audioMode}
                effectiveAudioMode={effectiveAudioMode}
                selectedLanguage={selectedLanguage}
                currentTranslation={currentTranslation}
                onSelectAudioMode={onSelectAudioMode}
                onSelectTranslationLanguage={onSelectTranslationLanguage}
                accentColor={accentColor}
                onSelectAccentColor={onSelectAccentColor}
                canPopOutMiniPlayer={canPopOutMiniPlayer}
                isMiniPlayerOpen={isMiniPlayerOpen}
                onToggleMiniPlayer={onToggleMiniPlayer}
                canPromptInstall={canPromptInstall}
                onPromptInstall={onPromptInstall}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
