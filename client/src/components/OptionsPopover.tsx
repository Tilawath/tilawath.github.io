import React, { useEffect, useRef } from 'react';
import {
  Check,
  Palette,
  Radio,
  FolderCheck,
  PictureInPicture2,
  Download,
  Smartphone,
} from 'lucide-react';
import { ACCENT_SWATCHES } from '../data/themeSwatches';
import { Reciter } from '../types';

interface OptionsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  reciters: Reciter[];
  selectedReciterId: string;
  onSelectReciter: (reciterId: string) => void;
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
  reciters,
  selectedReciterId,
  onSelectReciter,
  accentColor,
  onSelectAccentColor,
  canPopOutMiniPlayer,
  isMiniPlayerOpen,
  onToggleMiniPlayer,
  canPromptInstall,
  onPromptInstall,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);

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

  if (!isOpen) return null;

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Player options"
      className="absolute right-0 top-full mt-3 z-50 w-[300px] sm:w-[330px] rounded-2xl glass-popover p-4 text-[#141414] origin-top-right animate-[fadeIn_140ms_ease-out]"
    >
      {/* Section 1: Select Reciter */}
      <div>
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#141414]/55">
            Select Reciter
          </span>
          <span className="text-[11px] text-[#141414]/45">{reciters.length} available</span>
        </div>

        <div className="max-h-60 overflow-y-auto editorial-scroll pr-1 space-y-1">
          {reciters.map((reciter) => {
            const isSelected = reciter.id === selectedReciterId;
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
                      <FolderCheck className="w-3.5 h-3.5 shrink-0 opacity-60" style={{ color: 'var(--accent-color)' }} />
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

      {/* Section 2: Player Accent Color */}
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
                {active && (
                  <Check className="w-3.5 h-3.5 text-white mx-auto stroke-[2.8]" />
                )}
              </button>
            );
          })}

          {/* Custom Color Picker */}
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

      {/* Section 3: Mini Player & Outside Browser */}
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
  );
};
