import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Check, Lock } from 'lucide-react';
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
  const { reciters, translations, defaultReciterId, coverImageUrl } = useReciters();
  const {
    isSupported: canPopOutMiniPlayer,
    isOpen: isMiniPlayerOpen,
    mountNode: pipMountNode,
    toggleMiniPlayer,
  } = useDocumentPiP(accentColor);
  const { canPromptInstall, promptInstall } = usePwaInstall();

  const {
    currentReciter,
    audioMode,
    effectiveAudioMode,
    selectedLanguage,
    currentTranslation,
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
    selectAudioMode,
    selectTranslationLanguage,
    playNextSurah,
    playPreviousSurah,
    toggleShuffle,
    cycleRepeatMode,
    clearNotice,
  } = useQuranAudio({ reciters, translations, defaultReciterId, coverImageUrl });

  const currentSurah = getSurahByNumber(currentSurahNumber);
  const [shareCopied, setShareCopied] = useState(false);
  const shareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  const showCopiedToast = useCallback(() => {
    setShareCopied(true);
    if (shareTimerRef.current) {
      window.clearTimeout(shareTimerRef.current);
    }
    shareTimerRef.current = window.setTimeout(() => {
      setShareCopied(false);
    }, 2400);
  }, []);

  const handleShareSurah = useCallback(async () => {
    const shareUrlObj = new URL(window.location.href);
    shareUrlObj.search = '';
    shareUrlObj.hash = '';
    shareUrlObj.searchParams.set('surah', String(currentSurah.number));
    if (effectiveAudioMode !== 'arabic' && currentTranslation) {
      shareUrlObj.searchParams.set('lang', currentTranslation.languageCode);
      if (effectiveAudioMode === 'translation') {
        shareUrlObj.searchParams.set('mode', 'translation');
      }
    } else if (currentReciter && currentReciter.id !== defaultReciterId) {
      shareUrlObj.searchParams.set('reciter', currentReciter.id);
    }
    const shareUrl = shareUrlObj.toString();

    const reciterLabel = currentReciter?.name || 'Saad Al Ghamdi';
    const shareText =
      effectiveAudioMode !== 'arabic' && currentTranslation
        ? `Listen to Surah ${currentSurah.nameEn} (${currentSurah.nameAr}) in ${currentTranslation.languageName}`
        : `Listen to Surah ${currentSurah.nameEn} (${currentSurah.nameAr}) recited by ${reciterLabel}`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Surah ${currentSurah.nameEn} — Al-Mushaf`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      showCopiedToast();
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        showCopiedToast();
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }, [currentSurah, currentReciter, defaultReciterId, showCopiedToast]);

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
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src={`${import.meta.env.BASE_URL}logo-mark.png`}
              alt="Al-Mushaf Logo"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0"
            />
            <div className="flex items-baseline gap-2 sm:gap-3 flex-wrap">
              <span className="font-serif italic text-xl sm:text-2xl font-semibold tracking-tight text-[#141414] whitespace-nowrap">
                Al-Mushaf
              </span>
              <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.13em] sm:tracking-[0.22em] text-[#141414]/45 font-medium whitespace-nowrap">
                Noble Quran Audio Edition
              </span>
            </div>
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
              translations={translations}
              audioMode={audioMode}
              effectiveAudioMode={effectiveAudioMode}
              selectedLanguage={selectedLanguage}
              currentTranslation={currentTranslation}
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
              shareCopied={shareCopied}
              onTogglePlayPause={togglePlayPause}
              onSeekTo={seekTo}
              onPreviousSurah={playPreviousSurah}
              onNextSurah={playNextSurah}
              onToggleShuffle={toggleShuffle}
              onCycleRepeat={cycleRepeatMode}
              onSelectReciter={selectReciter}
              onSelectAudioMode={selectAudioMode}
              onSelectTranslationLanguage={selectTranslationLanguage}
              onSelectAccentColor={setAccentColor}
              onDismissNotice={clearNotice}
              onToggleMiniPlayer={toggleMiniPlayer}
              onPromptInstall={promptInstall}
              onShareSurah={handleShareSurah}
            />

            <SurahListBox
              currentSurahNumber={currentSurahNumber}
              isPlaying={isPlaying}
              reciter={currentReciter}
              isTranslationMode={effectiveAudioMode !== 'arabic'}
              onSelectSurah={(num) => selectSurah(num, true)}
            />
          </div>
        </main>
      </div>

      {/* Subtle Share Link Copied Toast */}
      {shareCopied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#141414] text-[#F7F5F0] text-xs font-medium shadow-lg flex items-center gap-2 animate-[fadeIn_140ms_ease-out]"
        >
          <span
            className="w-4 h-4 rounded-full flex items-center justify-center text-white"
            style={{ backgroundColor: 'var(--accent-color)' }}
          >
            <Check className="w-2.5 h-2.5 stroke-[3]" />
          </span>
          <span>Link copied</span>
        </div>
      )}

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
            effectiveAudioMode={effectiveAudioMode}
            currentTranslation={currentTranslation}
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
