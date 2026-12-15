import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { ALL_SURAHS } from '../data/cdnReciters';
import { SURAHS } from '../data/surahs';
import { Reciter } from '../types';
import { normalizeSearchText, padSurah2 } from '../utils/formatTime';

interface SurahListBoxProps {
  currentSurahNumber: number;
  isPlaying: boolean;
  reciter: Reciter | null;
  isTranslationMode?: boolean;
  onSelectSurah: (surahNumber: number) => void;
}

export const SurahListBox: React.FC<SurahListBoxProps> = ({
  currentSurahNumber,
  isPlaying,
  reciter,
  isTranslationMode = false,
  onSelectSurah,
}) => {
  const [query, setQuery] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  const filteredSurahs = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return SURAHS;

    const normalizedQuery = normalizeSearchText(trimmed);
    const numericMatch = Number.parseInt(trimmed, 10);

    return SURAHS.filter((s) => {
      if (!Number.isNaN(numericMatch) && s.number === numericMatch) return true;
      if (padSurah2(s.number).includes(trimmed)) return true;
      if (normalizeSearchText(s.nameEn).includes(normalizedQuery)) return true;
      if (normalizeSearchText(s.meaningEn).includes(normalizedQuery)) return true;
      if (normalizeSearchText(s.nameAr).includes(normalizedQuery)) return true;
      return false;
    });
  }, [query]);

  // Smoothly keep active Surah visible when changed externally (Next/Prev/Shuffle)
  useEffect(() => {
    const row = rowRefs.current.get(currentSurahNumber);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [currentSurahNumber]);

  const availableSet = useMemo(() => {
    if (isTranslationMode) return new Set(ALL_SURAHS);
    return new Set(reciter?.availableSurahs || []);
  }, [isTranslationMode, reciter]);

  return (
    <section
      aria-label="Surah List"
      className="rounded-3xl glass-surah-box flex flex-col overflow-hidden"
    >
      {/* Search & Header Bar */}
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[#141414]/[0.07] flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#141414]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Surah by number, English or Arabic name..."
            aria-label="Search Surahs"
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-white/65 border border-[#141414]/[0.08] text-sm text-[#141414] placeholder:text-[#141414]/40 focus:outline-none focus:bg-white/90 focus:border-[var(--accent-color)] transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#141414]/45 hover:text-[#141414] hover:bg-[#141414]/5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <span className="hidden sm:inline-block text-[11px] font-medium uppercase tracking-[0.12em] text-[#141414]/45 shrink-0">
          {filteredSurahs.length} {filteredSurahs.length === 1 ? 'Surah' : 'Surahs'}
        </span>
      </div>

      {/* Smooth-Scrolling Surah List */}
      <div
        ref={listRef}
        className="editorial-scroll overflow-y-auto h-[370px] sm:h-[400px] lg:h-[415px] px-2.5 sm:px-3.5 py-2.5 space-y-1"
      >
        {filteredSurahs.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-12">
            <p className="text-sm font-medium text-[#141414]/65">
              No Surah matched "{query}"
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-2 text-xs font-semibold hover:underline"
              style={{ color: 'var(--accent-color)' }}
            >
              Show all 114 Surahs
            </button>
          </div>
        ) : (
          filteredSurahs.map((surah) => {
            const isActive = surah.number === currentSurahNumber;
            const isAvailable = isTranslationMode
              ? true
              : !reciter || availableSet.size === 0
                ? false
                : availableSet.has(surah.number);

            return (
              <button
                key={surah.number}
                ref={(el) => {
                  if (el) rowRefs.current.set(surah.number, el);
                  else rowRefs.current.delete(surah.number);
                }}
                type="button"
                disabled={!isAvailable}
                onClick={() => onSelectSurah(surah.number)}
                className={`w-full group flex items-center justify-between gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-2xl text-left transition-all duration-150 ${
                  isActive
                    ? 'bg-white/85 shadow-[0_6px_20px_-8px_rgba(20,20,20,0.14)] ring-1 ring-black/[0.06]'
                    : isAvailable
                      ? 'hover:bg-white/55'
                      : 'opacity-45 cursor-not-allowed'
                }`}
                style={
                  isActive
                    ? {
                        backgroundColor:
                          'color-mix(in srgb, var(--accent-color) 8%, rgba(255,255,255,0.88))',
                      }
                    : undefined
                }
              >
                {/* Left: Padded Number + English Name */}
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono text-xs font-semibold tabular-nums shrink-0 transition-colors ${
                      isActive
                        ? 'text-white shadow-sm'
                        : 'bg-[#141414]/[0.05] text-[#141414]/65 group-hover:bg-[#141414]/[0.09]'
                    }`}
                    style={
                      isActive
                        ? { backgroundColor: 'var(--accent-color)' }
                        : undefined
                    }
                  >
                    {padSurah2(surah.number)}
                  </span>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm sm:text-[15px] font-semibold truncate ${
                          isActive ? 'text-[#141414]' : 'text-[#141414]/90'
                        }`}
                        style={isActive ? { color: 'var(--accent-color)' } : undefined}
                      >
                        {surah.nameEn}
                      </span>
                      {!isAvailable && reciter && (
                        <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#141414]/10 text-[#141414]/60">
                          Not uploaded
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-[#141414]/50 truncate">
                      {surah.meaningEn} <span className="mx-1">·</span> {surah.revelationType}
                    </p>
                  </div>
                </div>

                {/* Right: Arabic Name + Ayah Count + Equalizer */}
                <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                  <div className="text-right">
                    <div className="font-arabic text-base sm:text-[18px] leading-tight text-[#141414]/90">
                      {surah.nameAr}
                    </div>
                    <div className="text-[11px] text-[#141414]/45 tabular-nums">
                      {surah.ayahCount} Ayahs
                    </div>
                  </div>

                  {/* Animated Equalizer Indicator on Active Track */}
                  <div className="w-5 flex items-end justify-center h-4">
                    {isActive && (
                      <div
                        className="flex items-end gap-[2px] h-3.5"
                        aria-label={isPlaying ? 'Now playing' : 'Paused'}
                      >
                        {[1, 2, 3, 4].map((bar) => (
                          <span
                            key={bar}
                            className={`w-[2.5px] rounded-full ${
                              isPlaying ? `eq-bar eq-bar-${bar} h-full` : 'h-[40%]'
                            }`}
                            style={{ backgroundColor: 'var(--accent-color)' }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
};
