import React from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { getSurahByNumber } from '../data/surahs';
import { useAccentColor } from '../hooks/useAccentColor';
import { useReciters } from '../hooks/useReciters';
import { useQuranAudio } from '../hooks/useQuranAudio';
import { useDocumentPiP } from '../hooks/useDocumentPiP';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { MushafVisual } from '../components/MushafVisual';
import { AudioPlayerCard } from '../components/AudioPlayerCard';
import { SurahListBox } from '../components/SurahListBox';
import { FloatingMiniPlayer } from '../components/FloatingMiniPlayer';

export const PlayerPage: React.FC = () => {
  const { accentColor, setAccentColor } = useAccentColor();
  const { reciters, defaultReciterId, coverImageUrl } = useReciters();
  const {
    isSupported: canPopOutMiniPlayer,
    isOpen: isMiniPlayerOpen,
    mountNode: pipMountNode,
    toggleMiniPlayer,
  } = useDocumentPiP(accentColor);
  const { canPromptInstall, promptInstall } = usePwaInstall();

  const {
    currentReciter,
    currentSurahNumber,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    shuffle,
    repeatMode,
    error,
    notice,
    togglePlayPause,
    seekTo,
    selectSurah,
    selectReciter,
    playNextSurah,
    playPreviousSurah,
    toggleShuffle,
    cycleRepeatMode,
    clearNotice,
  } = useQuranAudio({ reciters, defaultReciterId, coverImageUrl });

  const currentSurah = getSurahByNumber(currentSurahNumber);

  return (
    <div className="relative min-h-screen bg-[#F7F5F0] text-[#141414] overflow-x-hidden">
      {/* Ultra-subtle Ambient Watercolor Blooms behind Glass Panels */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-24 right-[6%] w-[460px] h-[460px] rounded-full blur-[110px] opacity-[0.14] transition-colors duration-700"
          style={{ backgroundColor: 'var(--accent-color)' }}
        />
        <div className="absolute bottom-[-120px] right-[22%] w-[420px] h-[420px] rounded-full bg-[#C5A059] blur-[120px] opacity-[0.11]" />
        <div className="absolute top-[30%] -left-24 w-[320px] h-[320px] rounded-full bg-[#0F5132] blur-[120px] opacity-[0.06]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 lg:pt-8 pb-14 lg:pb-10">
        {/* Editorial Top Masthead */}
        <header className="flex items-center justify-between mb-6 lg:mb-8 pb-4 border-b border-[#141414]/[0.08]">
          <div className="flex items-baseline gap-3">
            <span className="font-serif italic text-xl sm:text-2xl font-semibold tracking-tight text-[#141414]">
              Al-Mushaf
            </span>
            <span className="text-[11px] uppercase tracking-[0.22em] text-[#141414]/45 font-medium">
              Noble Quran Audio Edition
            </span>
          </div>
        </header>

        {/* Main Two-Column Editorial Grid (Responsive Stacked on Mobile) */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 xl:gap-12 items-start">
          {/* Left Column: Hero Mushaf Visual + Timestamp */}
          <div className="lg:col-span-5 lg:sticky lg:top-8 flex flex-col items-center justify-center pt-1 lg:pt-4">
            <MushafVisual
              currentTime={currentTime}
              duration={duration}
              isPlaying={isPlaying}
              surahNameEn={currentSurah.nameEn}
              surahNameAr={currentSurah.nameAr}
              coverImageUrl={coverImageUrl}
            />
          </div>

          {/* Right Column: Frosted-Glass Audio Player Card + Glass Surah List */}
          <div className="lg:col-span-7 flex flex-col gap-5 sm:gap-6 min-w-0">
            <AudioPlayerCard
              surah={currentSurah}
              reciter={currentReciter}
              reciters={reciters}
              isPlaying={isPlaying}
              isBuffering={isBuffering}
              currentTime={currentTime}
              duration={duration}
              shuffle={shuffle}
              repeatMode={repeatMode}
              accentColor={accentColor}
              error={error}
              notice={notice}
              canPopOutMiniPlayer={canPopOutMiniPlayer}
              isMiniPlayerOpen={isMiniPlayerOpen}
              canPromptInstall={canPromptInstall}
              onTogglePlayPause={togglePlayPause}
              onSeekTo={seekTo}
              onPreviousSurah={playPreviousSurah}
              onNextSurah={playNextSurah}
              onToggleShuffle={toggleShuffle}
              onCycleRepeat={cycleRepeatMode}
              onSelectReciter={selectReciter}
              onSelectAccentColor={setAccentColor}
              onDismissNotice={clearNotice}
              onToggleMiniPlayer={toggleMiniPlayer}
              onPromptInstall={promptInstall}
            />

            <SurahListBox
              currentSurahNumber={currentSurahNumber}
              isPlaying={isPlaying}
              reciter={currentReciter}
              onSelectSurah={(num) => selectSurah(num, true)}
            />
          </div>
        </main>
      </div>

      {/* Discreet Small Round Admin Login Button at Bottom */}
      <Link
        to="/admin"
        aria-label="Admin Login"
        title="Admin Login"
        className="fixed bottom-4 right-4 z-40 w-9 h-9 rounded-full bg-white/75 hover:bg-white backdrop-blur-md border border-[#141414]/[0.12] text-[#141414]/55 hover:text-[#141414] shadow-sm flex items-center justify-center transition-all hover:scale-105"
      >
        <Lock className="w-3.5 h-3.5" />
      </Link>

      {/* Always-on-top Floating Mini Player outside Browser (Desktop PiP Portal) */}
      {isMiniPlayerOpen &&
        pipMountNode &&
        createPortal(
          <FloatingMiniPlayer
            surah={currentSurah}
            reciter={currentReciter}
            coverImageUrl={coverImageUrl}
            isPlaying={isPlaying}
            isBuffering={isBuffering}
            currentTime={currentTime}
            duration={duration}
            shuffle={shuffle}
            repeatMode={repeatMode}
            onTogglePlayPause={togglePlayPause}
            onSeekTo={seekTo}
            onPreviousSurah={playPreviousSurah}
            onNextSurah={playNextSurah}
            onToggleShuffle={toggleShuffle}
            onCycleRepeat={cycleRepeatMode}
          />,
          pipMountNode
        )}
    </div>
  );
};
