import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Palette,
  Radio,
  FolderCheck,
  PictureInPicture2,
  Download,
  Smartphone,
  Globe,
  X,
} from 'lucide-react';
import { ACCENT_SWATCHES } from '../data/themeSwatches';
import { AudioMode, Reciter, TranslationEdition } from '../types';

interface OptionsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  anchorRef?: React.RefObject<HTMLButtonElement | null>;
  reciters: Reciter[];
  selectedReciterId: string;
  onSelectReciter: (reciterId: string) => void;
  translations: TranslationEdition[];
  audioMode: AudioMode;
  effectiveAudioMode: AudioMode;
  selectedLanguage: string;
  currentTranslation: TranslationEdition | null;
  onSelectAudioMode: (mode: AudioMode) => void;
  onSelectTranslationLanguage: (languageCode: string) => void;
  accentColor: string;
  onSelectAccentColor: (hex: string) => void;
  canPopOutMiniPlayer: boolean;
  isMiniPlayerOpen: boolean;
  onToggleMiniPlayer: () => void;
  canPromptInstall: boolean;
  onPromptInstall: () => void;
}

export const OptionsPopover: React.FC<OptionsPopoverProps> = ({
  isOpen,
  onClose,
  anchorRef,
  reciters,
  selectedReciterId,
  onSelectReciter,
  translations,
  audioMode,
  effectiveAudioMode,
  selectedLanguage,
  currentTranslation,
  onSelectAudioMode,
  onSelectTranslationLanguage,
  accentColor,
  onSelectAccentColor,
  canPopOutMiniPlayer,
  isMiniPlayerOpen,
  onToggleMiniPlayer,
  canPromptInstall,
  onPromptInstall,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [posStyle, setPosStyle] = useState<React.CSSProperties>({});

  const updatePosition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // On narrow mobile screens, anchor cleanly inside bottom viewport inset so edges never clip
    if (vw < 640) {
      setPosStyle({
        position: 'fixed',
        left: 12,
        right: 12,
        bottom: 12,
        maxHeight: Math.max(260, Math.min(580, vh - 24)),
        zIndex: 60,
      });
      return;
    }

    const popoverWidth = Math.min(350, vw - 32);
    const rect = anchorRef?.current?.getBoundingClientRect();

    if (!rect) {
      setPosStyle({
        position: 'fixed',
        top: 80,
        right: 24,
        width: popoverWidth,
        maxHeight: Math.max(260, Math.min(540, vh - 96)),
        zIndex: 60,
      });
      return;
    }

    const right = Math.max(16, Math.min(vw - popoverWidth - 16, vw - rect.right));
    const spaceBelow = vh - rect.bottom - 16;
    const spaceAbove = rect.top - 16;

    if (spaceBelow >= 340 || spaceBelow >= spaceAbove) {
      const top = Math.max(16, rect.bottom + 10);
      setPosStyle({
        position: 'fixed',
        top,
        right,
        width: popoverWidth,
        maxHeight: Math.max(240, Math.min(540, vh - top - 16)),
        zIndex: 60,
      });
    } else {
      const bottom = Math.max(16, vh - rect.top + 10);
      setPosStyle({
        position: 'fixed',
        bottom,
        right,
        width: popoverWidth,
        maxHeight: Math.max(240, Math.min(540, vh - bottom - 16)),
        zIndex: 60,
      });
    }
  }, [anchorRef]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-options-trigger="true"]')) return;
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen, onClose]);

  const languageOptions = useMemo(() => {
    const map = new Map<
      string,
      {
        code: string;
        name: string;
        nativeName: string;
        hasBilingual: boolean;
        hasTranslationOnly: boolean;
      }
    >();

    for (const item of translations) {
      const code = item.languageCode.toLowerCase();
      const existing = map.get(code);
      if (!existing) {
        map.set(code, {
          code,
          name: item.languageName,
          nativeName: item.nativeName || item.languageName,
          hasBilingual: item.mode === 'bilingual',
          hasTranslationOnly: item.mode === 'translation',
        });
      } else {
        if (item.mode === 'bilingual') existing.hasBilingual = true;
        if (item.mode === 'translation') existing.hasTranslationOnly = true;
      }
    }

    return Array.from(map.values());
  }, [translations]);

  if (!isOpen || typeof document === 'undefined') return null;

  const modeButtons: Array<{ value: AudioMode; label: string }> = [
    { value: 'arabic', label: 'Arabic' },
    { value: 'bilingual', label: 'Arabic + Trans.' },
    { value: 'translation', label: 'Translation' },
  ];

  const activeModeStatus =
    effectiveAudioMode === 'arabic'
      ? 'Arabic Qira’at'
      : currentTranslation
        ? effectiveAudioMode === 'bilingual'
          ? `Arabic + ${currentTranslation.languageName}`
          : `${currentTranslation.languageName} Only`
        : 'Arabic Qira’at';

  return createPortal(
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/20 sm:bg-transparent backdrop-blur-[1px] sm:backdrop-blur-none"
      />
      <div
        ref={popoverRef}
        role="dialog"
        aria-label="Player options"
        style={posStyle}
        className="rounded-2xl glass-popover p-4 text-[#141414] overflow-y-auto editorial-scroll animate-[fadeIn_140ms_ease-out]"
      >
        {/* Section 1: Audio Mode & Translation Language */}
        <div>
          <div className="flex items-center justify-between mb-2 px-1 gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#141414]/55">
              <Globe className="w-3 h-3" />
              <span>Audio Mode</span>
            </span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-medium text-[#141414]/55 truncate">
                {activeModeStatus}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close options"
                className="sm:hidden p-1 -mr-1 rounded-full text-[#141414]/55 hover:text-[#141414] hover:bg-black/5 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3-Way Mode Switch */}
          <div
            role="radiogroup"
            aria-label="Audio playback mode"
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#141414]/[0.055] border border-[#141414]/[0.06]"
          >
            {modeButtons.map((btn) => {
              const active = audioMode === btn.value;
              return (
                <button
                  key={btn.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectAudioMode(btn.value)}
                  className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition-all truncate ${
                    active
                      ? 'bg-white shadow-sm text-[#141414]'
                      : 'text-[#141414]/60 hover:text-[#141414]'
                  }`}
                  style={active ? { color: 'var(--accent-color)' } : undefined}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>

          {/* Translation Language Pills */}
          <div className="mt-2.5 px-0.5">
            <div className="flex items-center justify-between mb-1.5 px-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#141414]/50">
                Translation Language
              </span>
              <span className="text-[10px] text-[#141414]/45">
                {languageOptions.length} languages
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {languageOptions.map((lang) => {
                const isLangActive =
                  effectiveAudioMode !== 'arabic' &&
                  selectedLanguage.toLowerCase() === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => onSelectTranslationLanguage(lang.code)}
                    title={`${lang.name} (${lang.hasBilingual && lang.hasTranslationOnly ? 'Arabic + Trans. & Translation Only' : lang.hasTranslationOnly ? 'Translation Only' : 'Arabic + Trans.'})`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${
                      isLangActive
                        ? 'text-white border-transparent shadow-sm'
                        : 'bg-white/75 hover:bg-white border-[#141414]/10 text-[#141414]/80'
                    }`}
                    style={isLangActive ? { backgroundColor: 'var(--accent-color)' } : undefined}
                  >
                    <span className="font-mono text-[9.5px] uppercase opacity-80">
                      {lang.code}
                    </span>
                    <span>{lang.nativeName || lang.name}</span>
                  </button>
                );
              })}
            </div>

            {audioMode !== 'arabic' && effectiveAudioMode !== audioMode && currentTranslation && (
              <p className="mt-1.5 px-0.5 text-[10.5px] leading-snug text-[#141414]/55">
                {currentTranslation.languageName} streams as{' '}
                <strong>
                  {effectiveAudioMode === 'bilingual'
                    ? `Arabic + ${currentTranslation.languageName}`
                    : `${currentTranslation.languageName} Only`}
                </strong>
                .
              </p>
            )}
          </div>
        </div>

        {/* Divider */}
        <div className="my-3.5 h-px bg-[#141414]/[0.08]" />

        {/* Section 2: Select Reciter */}
        <div>
          <div className="flex items-center justify-between mb-2 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#141414]/55">
              Select Reciter {effectiveAudioMode !== 'arabic' ? '(Arabic)' : ''}
            </span>
            <span className="text-[11px] text-[#141414]/45">{reciters.length} available</span>
          </div>

          <div className="max-h-36 overflow-y-auto editorial-scroll pr-1 space-y-1">
            {reciters.map((reciter) => {
              const isSelected =
                effectiveAudioMode === 'arabic' && reciter.id === selectedReciterId;
              const trackCount = reciter.availableSurahs.length;

              return (
                <button
                  key={reciter.id}
                  type="button"
                  onClick={() => {
                    onSelectReciter(reciter.id);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left transition-all ${
                    isSelected
                      ? 'bg-white/90 shadow-sm ring-1 ring-[#141414]/10'
                      : 'hover:bg-white/60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {reciter.source === 'local' ? (
                        <FolderCheck
                          className="w-3.5 h-3.5 shrink-0 opacity-60"
                          style={{ color: 'var(--accent-color)' }}
                        />
                      ) : (
                        <Radio className="w-3.5 h-3.5 shrink-0 opacity-45" />
                      )}
                      <span className="text-[13px] font-semibold truncate text-[#141414]">
                        {reciter.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 pl-5 text-[11px] text-[#141414]/55">
                      {reciter.nameAr && (
                        <span className="font-arabic text-xs leading-none">{reciter.nameAr}</span>
                      )}
                      {reciter.nameAr && <span>•</span>}
                      <span>
                        {reciter.source === 'cdn'
                          ? '114 Surahs'
                          : `${trackCount} / 114 Uploaded`}
                      </span>
                    </div>
                  </div>

                  {isSelected && (
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: 'var(--accent-color)' }}
                    >
                      <Check className="w-3 h-3 stroke-[2.6]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Divider */}
        <div className="my-3.5 h-px bg-[#141414]/[0.08]" />

        {/* Section 3: Player Accent Color */}
        <div>
          <div className="flex items-center justify-between mb-2.5 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#141414]/55">
              Player Accent Color
            </span>
            <span className="font-mono text-[11px] text-[#141414]/55">{accentColor}</span>
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            {ACCENT_SWATCHES.map((swatch) => {
              const active = accentColor.toUpperCase() === swatch.hex.toUpperCase();
              return (
                <button
                  key={swatch.id}
                  type="button"
                  title={`${swatch.label} (${swatch.hex})`}
                  aria-label={`Set accent color to ${swatch.label}`}
                  onClick={() => onSelectAccentColor(swatch.hex)}
                  className={`relative w-7 h-7 rounded-full transition-transform duration-150 hover:scale-110 focus:outline-none ${
                    active ? 'ring-2 ring-offset-2 ring-[#141414] scale-105' : 'ring-1 ring-black/10'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                >
                  {active && <Check className="w-3.5 h-3.5 text-white mx-auto stroke-[2.8]" />}
                </button>
              );
            })}

            <label
              title="Custom accent color"
              aria-label="Pick custom accent color"
              className="relative w-7 h-7 rounded-full cursor-pointer flex items-center justify-center ring-1 ring-[#141414]/20 hover:scale-110 transition-transform overflow-hidden"
              style={{
                background:
                  'conic-gradient(from 0deg, #0F5132, #C5A059, #7C83FD, #C24B6B, #D96B43, #0F5132)',
              }}
            >
              <span className="w-4 h-4 rounded-full bg-white/90 flex items-center justify-center shadow-sm">
                <Palette className="w-2.5 h-2.5 text-[#141414]" />
              </span>
              <input
                type="color"
                value={accentColor}
                onChange={(e) => onSelectAccentColor(e.target.value)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* Divider */}
        <div className="my-3.5 h-px bg-[#141414]/[0.08]" />

        {/* Section 4: Mini Player & Outside Browser */}
        <div className="space-y-2 px-1">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#141414]/55">
            Outside Browser & Lock Screen
          </span>

          {canPopOutMiniPlayer && (
            <button
              type="button"
              onClick={() => {
                onToggleMiniPlayer();
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-opacity"
              style={{ backgroundColor: 'var(--accent-color)' }}
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
              <span>
                {isMiniPlayerOpen ? 'Close Floating Mini Player' : 'Pop-out Floating Mini Player'}
              </span>
            </button>
          )}

          {canPromptInstall && (
            <button
              type="button"
              onClick={() => {
                onPromptInstall();
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-[#141414]/12 text-[#141414] hover:bg-white/90"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App Outside Browser</span>
            </button>
          )}

          <p className="flex items-start gap-1.5 text-[11px] leading-snug text-[#141414]/55">
            <Smartphone className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-70" />
            <span>
              Notification drawer & lock-screen player controls appear automatically while reciting. On mobile, use <strong>Add to Home Screen</strong> to run standalone.
            </span>
          </p>
        </div>
      </div>
    </>,
    document.body
  );
};
