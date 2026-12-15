import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_SURAHS } from '../data/cdnReciters';
import { getSurahByNumber } from '../data/surahs';
import {
  AUDIO_MODE_STORAGE_KEY,
  RECITER_STORAGE_KEY,
  SURAH_STORAGE_KEY,
  TRANSLATION_LANG_STORAGE_KEY,
} from '../data/themeSwatches';
import { AudioMode, Reciter, RepeatMode, TranslationEdition } from '../types';
import {
  buildSurahAudioUrl,
  buildTranslationAudioUrl,
  resolveTranslationSelection,
} from '../utils/audioUrl';

// Touch unused import lint prevention not needed; remove unused ACCENT_STORAGE_KEY below
interface UseQuranAudioOptions {
  reciters: Reciter[];
  translations: TranslationEdition[];
  defaultReciterId: string;
  coverImageUrl?: string | null;
}

function getInitialQueryParams(): URLSearchParams {
  if (typeof window === 'undefined') return new URLSearchParams();
  if (window.location.search) {
    return new URLSearchParams(window.location.search);
  }
  const hashQueryIdx = window.location.hash.indexOf('?');
  if (hashQueryIdx !== -1) {
    return new URLSearchParams(window.location.hash.slice(hashQueryIdx + 1));
  }
  return new URLSearchParams();
}

function slugifyName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseInitialAudioMode(rawMode: string | null, rawLang: string | null): AudioMode {
  if (rawMode === 'arabic' || rawMode === 'bilingual' || rawMode === 'translation') {
    return rawMode;
  }
  if (rawLang) {
    return 'bilingual';
  }
  const saved = localStorage.getItem(AUDIO_MODE_STORAGE_KEY);
  if (saved === 'arabic' || saved === 'bilingual' || saved === 'translation') {
    return saved;
  }
  return 'arabic';
}

export function useQuranAudio({
  reciters,
  translations,
  defaultReciterId,
  coverImageUrl,
}: UseQuranAudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const shouldAutoPlayRef = useRef(false);
  const remainingRepeatsRef = useRef(0);
  const shuffleHistoryRef = useRef<number[]>([]);

  const initialQueryRef = useRef<{
    surah: number | null;
    reciter: string | null;
    lang: string | null;
    mode: string | null;
  } | null>(null);

  if (initialQueryRef.current === null) {
    const params = getInitialQueryParams();
    const rawSurah = params.get('surah');
    const parsedSurah = rawSurah ? Number.parseInt(rawSurah, 10) : NaN;
    initialQueryRef.current = {
      surah:
        Number.isInteger(parsedSurah) && parsedSurah >= 1 && parsedSurah <= 114
          ? parsedSurah
          : null,
      reciter: params.get('reciter')?.trim() || null,
      lang: params.get('lang')?.trim().toLowerCase() || null,
      mode: params.get('mode')?.trim().toLowerCase() || null,
    };
  }

  const pendingUrlReciterRef = useRef<string | null>(initialQueryRef.current.reciter);
  const hasMountedUrlSyncRef = useRef(false);

  const [selectedReciterId, setSelectedReciterId] = useState<string>(() => {
    return localStorage.getItem(RECITER_STORAGE_KEY) || '';
  });

  const [audioMode, setAudioMode] = useState<AudioMode>(() =>
    parseInitialAudioMode(initialQueryRef.current?.mode || null, initialQueryRef.current?.lang || null)
  );

  const [selectedLanguage, setSelectedLanguage] = useState<string>(() => {
    if (initialQueryRef.current?.lang) {
      return initialQueryRef.current.lang;
    }
    return localStorage.getItem(TRANSLATION_LANG_STORAGE_KEY) || 'en';
  });

  const [currentSurahNumber, setCurrentSurahNumber] = useState<number>(() => {
    if (initialQueryRef.current?.surah) {
      return initialQueryRef.current.surah;
    }
    const saved = Number.parseInt(localStorage.getItem(SURAH_STORAGE_KEY) || '1', 10);
    return Number.isInteger(saved) && saved >= 1 && saved <= 114 ? saved : 1;
  });

  // Apply optional ?reciter= query parameter once reciters finish loading
  useEffect(() => {
    const requested = pendingUrlReciterRef.current;
    if (!requested || reciters.length === 0) return;

    const normalized = requested.toLowerCase();
    const match = reciters.find(
      (r) =>
        r.id.toLowerCase() === normalized ||
        r.name.toLowerCase() === normalized ||
        slugifyName(r.name) === slugifyName(requested)
    );
    pendingUrlReciterRef.current = null;
    if (match) {
      setSelectedReciterId(match.id);
    }
  }, [reciters]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Resolve active Arabic reciter cleanly
  const currentReciter = useMemo<Reciter | null>(() => {
    if (reciters.length === 0) return null;
    if (selectedReciterId) {
      const found = reciters.find((r) => r.id === selectedReciterId);
      if (found) return found;
    }
    const fallbackDefault = reciters.find((r) => r.id === defaultReciterId);
    return fallbackDefault || reciters[0];
  }, [reciters, selectedReciterId, defaultReciterId]);

  // Resolve active translation edition + effective mode
  const translationSelection = useMemo(
    () => resolveTranslationSelection(translations, selectedLanguage, audioMode),
    [translations, selectedLanguage, audioMode]
  );

  const effectiveAudioMode = translationSelection.effectiveMode;
  const currentTranslation = translationSelection.edition;

  const activeAvailableSurahs = useMemo(() => {
    if (currentTranslation) return ALL_SURAHS;
    return currentReciter?.availableSurahs || ALL_SURAHS;
  }, [currentTranslation, currentReciter]);

  const audioUrl = useMemo(() => {
    if (currentTranslation) {
      return buildTranslationAudioUrl(currentTranslation, currentSurahNumber);
    }
    return buildSurahAudioUrl(currentReciter, currentSurahNumber);
  }, [currentTranslation, currentReciter, currentSurahNumber]);

  // Persist selections & keep URL query clean without reloading
  useEffect(() => {
    localStorage.setItem(SURAH_STORAGE_KEY, String(currentSurahNumber));
    localStorage.setItem(AUDIO_MODE_STORAGE_KEY, audioMode);
    localStorage.setItem(TRANSLATION_LANG_STORAGE_KEY, selectedLanguage);

    if (typeof window === 'undefined') return;
    const hadInitialParams = Boolean(
      initialQueryRef.current?.surah ||
        initialQueryRef.current?.lang ||
        initialQueryRef.current?.mode
    );
    if (!hasMountedUrlSyncRef.current) {
      hasMountedUrlSyncRef.current = true;
      if (!hadInitialParams) return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set('surah', String(currentSurahNumber));

    if (effectiveAudioMode !== 'arabic' && currentTranslation) {
      url.searchParams.set('lang', currentTranslation.languageCode);
      if (effectiveAudioMode === 'translation') {
        url.searchParams.set('mode', 'translation');
      } else {
        url.searchParams.delete('mode');
      }
    } else {
      url.searchParams.delete('lang');
      url.searchParams.delete('mode');
    }

    if (selectedReciterId && selectedReciterId !== defaultReciterId) {
      url.searchParams.set('reciter', selectedReciterId);
    } else if (!initialQueryRef.current?.reciter) {
      url.searchParams.delete('reciter');
    }
    window.history.replaceState(null, '', url.toString());
  }, [
    currentSurahNumber,
    audioMode,
    effectiveAudioMode,
    currentTranslation,
    selectedLanguage,
    selectedReciterId,
    defaultReciterId,
  ]);

  const resetRemainingRepeats = useCallback((mode: RepeatMode) => {
    if (mode === '1x') remainingRepeatsRef.current = 1;
    else if (mode === '2x') remainingRepeatsRef.current = 2;
    else remainingRepeatsRef.current = 0;
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      const order: RepeatMode[] = ['off', '1x', '2x', 'infinity'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      resetRemainingRepeats(next);
      return next;
    });
  }, [resetRemainingRepeats]);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const selectSurah = useCallback(
    (surahNumber: number, autoPlay = true) => {
      if (surahNumber < 1 || surahNumber > 114) return;
      if (!currentTranslation && currentReciter && !currentReciter.availableSurahs.includes(surahNumber)) {
        setNotice(`Surah ${String(surahNumber).padStart(2, '0')} is not uploaded for ${currentReciter.name} yet.`);
        return;
      }

      setNotice(null);
      setError(null);
      resetRemainingRepeats(repeatMode);

      if (surahNumber === currentSurahNumber) {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          setCurrentTime(0);
          if (autoPlay) {
            audio.play().catch(() => {});
          }
        }
        return;
      }

      if (shuffle) {
        shuffleHistoryRef.current.push(currentSurahNumber);
      }

      shouldAutoPlayRef.current = autoPlay;
      setCurrentTime(0);
      setDuration(0);
      setCurrentSurahNumber(surahNumber);
    },
    [currentTranslation, currentReciter, currentSurahNumber, repeatMode, resetRemainingRepeats, shuffle]
  );

  const selectReciter = useCallback(
    (reciterId: string) => {
      const target = reciters.find((r) => r.id === reciterId);
      if (!target) return;

      const wasPlaying = isPlaying;
      setError(null);
      setNotice(null);
      localStorage.setItem(RECITER_STORAGE_KEY, reciterId);
      setSelectedReciterId(reciterId);

      // Switching reciter in Arabic mode reloads seamlessly; if currently in translation mode, switch back to Arabic recitation
      if (audioMode !== 'arabic') {
        setAudioMode('arabic');
      }

      if (target.availableSurahs.length === 0) {
        shouldAutoPlayRef.current = false;
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        setNotice(`${target.name} has no Surah audio files uploaded yet.`);
        return;
      }

      if (!target.availableSurahs.includes(currentSurahNumber)) {
        const nextAvailable = target.availableSurahs[0];
        shouldAutoPlayRef.current = wasPlaying;
        setCurrentTime(0);
        setDuration(0);
        setCurrentSurahNumber(nextAvailable);
        setNotice(
          `Surah ${String(currentSurahNumber).padStart(2, '0')} is not available for ${target.name} — loaded Surah ${String(nextAvailable).padStart(2, '0')}.`
        );
        return;
      }

      shouldAutoPlayRef.current = wasPlaying;
      setCurrentTime(0);
      setDuration(0);
    },
    [reciters, isPlaying, currentSurahNumber, audioMode]
  );

  const selectAudioMode = useCallback(
    (nextMode: AudioMode) => {
      setError(null);
      const nextResolved = resolveTranslationSelection(translations, selectedLanguage, nextMode);
      const nextUrl = nextResolved.edition
        ? buildTranslationAudioUrl(nextResolved.edition, currentSurahNumber)
        : buildSurahAudioUrl(currentReciter, currentSurahNumber);

      if (nextMode !== 'arabic' && nextResolved.isFallbackMode && nextResolved.edition) {
        const availableLabel =
          nextResolved.effectiveMode === 'bilingual'
            ? `Arabic + ${nextResolved.edition.languageName}`
            : `${nextResolved.edition.languageName} only`;
        setNotice(
          `${nextResolved.edition.languageName} plays ${availableLabel} (exact "${nextMode === 'translation' ? 'Translation' : 'Arabic + Trans.'}" stream is not available for this language).`
        );
      } else {
        setNotice(null);
      }

      setAudioMode(nextMode);
      if (nextUrl && nextUrl !== audioUrl) {
        shouldAutoPlayRef.current = isPlaying;
        setCurrentTime(0);
        setDuration(0);
      }
    },
    [translations, selectedLanguage, currentSurahNumber, currentReciter, audioUrl, isPlaying]
  );

  const selectTranslationLanguage = useCallback(
    (languageCode: string) => {
      const code = languageCode.trim().toLowerCase();
      setError(null);
      setSelectedLanguage(code);

      const targetMode: AudioMode = audioMode === 'arabic' ? 'bilingual' : audioMode;
      const nextResolved = resolveTranslationSelection(translations, code, targetMode);
      if (!nextResolved.edition) {
        setNotice(`No translation stream found for language code "${code}".`);
        return;
      }

      if (audioMode === 'arabic') {
        setAudioMode(targetMode);
      }

      if (nextResolved.isFallbackMode && targetMode !== 'bilingual') {
        const availableLabel =
          nextResolved.effectiveMode === 'bilingual'
            ? `Arabic + ${nextResolved.edition.languageName}`
            : `${nextResolved.edition.languageName} only`;
        setNotice(
          `${nextResolved.edition.languageName} plays ${availableLabel} (translation-only stream is unavailable).`
        );
      } else {
        setNotice(null);
      }

      const nextUrl = buildTranslationAudioUrl(nextResolved.edition, currentSurahNumber);
      if (nextUrl && nextUrl !== audioUrl) {
        shouldAutoPlayRef.current = isPlaying;
        setCurrentTime(0);
        setDuration(0);
      }
    },
    [audioMode, translations, currentSurahNumber, audioUrl, isPlaying]
  );

  const playNextSurah = useCallback(
    (autoPlay = true) => {
      if (activeAvailableSurahs.length === 0) return;

      if (shuffle && activeAvailableSurahs.length > 1) {
        const candidates = activeAvailableSurahs.filter((n) => n !== currentSurahNumber);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        shuffleHistoryRef.current.push(currentSurahNumber);
        shouldAutoPlayRef.current = autoPlay;
        resetRemainingRepeats(repeatMode);
        setCurrentTime(0);
        setDuration(0);
        setError(null);
        setCurrentSurahNumber(pick);
        return;
      }

      const idx = activeAvailableSurahs.indexOf(currentSurahNumber);
      const nextIndex = idx === -1 ? 0 : (idx + 1) % activeAvailableSurahs.length;
      const nextSurah = activeAvailableSurahs[nextIndex];
      shouldAutoPlayRef.current = autoPlay;
      resetRemainingRepeats(repeatMode);
      setCurrentTime(0);
      setDuration(0);
      setError(null);
      setCurrentSurahNumber(nextSurah);
    },
    [activeAvailableSurahs, currentSurahNumber, repeatMode, resetRemainingRepeats, shuffle]
  );

  const playPreviousSurah = useCallback(() => {
    if (activeAvailableSurahs.length === 0) return;

    if (shuffle && shuffleHistoryRef.current.length > 0) {
      while (shuffleHistoryRef.current.length > 0) {
        const prev = shuffleHistoryRef.current.pop()!;
        if (activeAvailableSurahs.includes(prev)) {
          shouldAutoPlayRef.current = true;
          resetRemainingRepeats(repeatMode);
          setCurrentTime(0);
          setDuration(0);
          setError(null);
          setCurrentSurahNumber(prev);
          return;
        }
      }
    }

    const idx = activeAvailableSurahs.indexOf(currentSurahNumber);
    const prevIndex = idx <= 0 ? activeAvailableSurahs.length - 1 : idx - 1;
    const prevSurah = activeAvailableSurahs[prevIndex];
    shouldAutoPlayRef.current = true;
    resetRemainingRepeats(repeatMode);
    setCurrentTime(0);
    setDuration(0);
    setError(null);
    setCurrentSurahNumber(prevSurah);
  }, [activeAvailableSurahs, currentSurahNumber, repeatMode, resetRemainingRepeats, shuffle]);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;

    if (audio.paused) {
      setError(null);
      audio.play().catch((err) => {
        setError(err?.message || 'Unable to play audio stream.');
        setIsPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [audioUrl]);

  const seekTo = useCallback((timeSeconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(timeSeconds)) return;
    const clamped = Math.max(0, Math.min(timeSeconds, audio.duration || timeSeconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  // Create persistent audio element
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, []);

  const repeatModeRef = useRef(repeatMode);
  repeatModeRef.current = repeatMode;
  const playNextRef = useRef(playNextSurah);
  playNextRef.current = playNextSurah;
  const currentSurahRef = useRef(currentSurahNumber);
  currentSurahRef.current = currentSurahNumber;
  const activeAvailableRef = useRef(activeAvailableSurahs);
  activeAvailableRef.current = activeAvailableSurahs;
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handlePlay = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      setError(null);
    };
    const handlePause = () => {
      setIsPlaying(false);
    };
    const handleWaiting = () => {
      setIsBuffering(true);
    };
    const handleCanPlay = () => {
      setIsBuffering(false);
    };
    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };
    const handleLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    const handleDurationChange = () => {
      if (Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const handleError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
      if (audio.src) {
        setError('Could not load this Surah audio file. Try switching language/reciter or check connection.');
      }
    };
    const handleEnded = () => {
      const mode = repeatModeRef.current;
      if (mode === 'infinity') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }

      if ((mode === '1x' || mode === '2x') && remainingRepeatsRef.current > 0) {
        remainingRepeatsRef.current -= 1;
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }

      if (mode === '1x') remainingRepeatsRef.current = 1;
      else if (mode === '2x') remainingRepeatsRef.current = 2;

      const available = activeAvailableRef.current || [];
      const isLast =
        !shuffleRef.current &&
        available.length > 0 &&
        currentSurahRef.current === available[available.length - 1];

      if (isLast) {
        setIsPlaying(false);
        setCurrentTime(0);
        return;
      }

      playNextRef.current(true);
    };

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('durationchange', handleDurationChange);
    audio.addEventListener('error', handleError);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('durationchange', handleDurationChange);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  // Load audio source whenever audioUrl changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audioUrl) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      setIsPlaying(false);
      setIsBuffering(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    const autoPlay = shouldAutoPlayRef.current;
    shouldAutoPlayRef.current = false;

    setIsBuffering(autoPlay);
    audio.src = audioUrl;
    audio.load();

    if (autoPlay) {
      audio.play().catch((err) => {
        setIsBuffering(false);
        setIsPlaying(false);
        if (err?.name !== 'AbortError') {
          setError('Playback blocked or unavailable. Press Play to retry.');
        }
      });
    }
  }, [audioUrl]);

  const togglePlayPauseRef = useRef(togglePlayPause);
  togglePlayPauseRef.current = togglePlayPause;
  const playPrevRef = useRef(playPreviousSurah);
  playPrevRef.current = playPreviousSurah;
  const seekToRef = useRef(seekTo);
  seekToRef.current = seekTo;

  const syncMediaPositionState = useCallback((force = false) => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof navigator.mediaSession.setPositionState !== 'function') return;
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;

    const now = Date.now();
    if (!force && now - lastPositionSyncRef.current < 1000) return;
    lastPositionSyncRef.current = now;

    try {
      navigator.mediaSession.setPositionState({
        duration: audio.duration,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(Math.max(0, audio.currentTime || 0), audio.duration),
      });
    } catch {
      // Some browsers reject setPositionState before metadata settles
    }
  }, []);
  const lastPositionSyncRef = useRef(0);

  // Sync Media Session API metadata (Notification panel, Lock screen, Bluetooth)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof MediaMetadata === 'undefined') return;

    const surah = getSurahByNumber(currentSurahNumber);
    const reciterName = currentReciter?.name || 'Saad Al Ghamdi';
    const baseHref =
      typeof window !== 'undefined'
        ? new URL(import.meta.env.BASE_URL, window.location.origin).href
        : './';
    const icon192 = new URL('icons/icon-192.png', baseHref).href;
    const icon512 = new URL('icons/icon-512.png', baseHref).href;

    const artwork: MediaImage[] = [
      { src: icon192, sizes: '192x192', type: 'image/png' },
      { src: icon512, sizes: '512x512', type: 'image/png' },
    ];

    if (coverImageUrl && !coverImageUrl.startsWith('data:')) {
      try {
        const resolved = new URL(coverImageUrl, window.location.href).href;
        artwork.unshift({ src: resolved, sizes: '512x512' });
      } catch {
        // Keep square icons
      }
    }

    const title =
      effectiveAudioMode !== 'arabic' && currentTranslation
        ? `Surah ${surah.nameEn} · ${currentTranslation.languageName}`
        : `Surah ${surah.nameEn}`;
    const artist =
      effectiveAudioMode !== 'arabic' && currentTranslation
        ? currentTranslation.reciterName || currentTranslation.translator
        : reciterName;
    const album =
      effectiveAudioMode !== 'arabic' && currentTranslation
        ? `Al-Mushaf · ${
            effectiveAudioMode === 'bilingual'
              ? `Arabic + ${currentTranslation.languageName}`
              : `${currentTranslation.languageName} Translation`
          }`
        : 'Al-Mushaf — Editorial Quran Audio';

    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist,
      album,
      artwork,
    });
  }, [currentSurahNumber, currentReciter, currentTranslation, effectiveAudioMode, coverImageUrl]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    syncMediaPositionState(true);
  }, [isPlaying, duration, syncMediaPositionState]);

  useEffect(() => {
    if (isPlaying) {
      syncMediaPositionState(false);
    }
  }, [currentTime, isPlaying, syncMediaPositionState]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Unsupported MediaSessionAction
      }
    };

    safeSetHandler('play', () => {
      const audio = audioRef.current;
      if (audio?.paused) {
        audio.play().catch(() => {});
      } else {
        togglePlayPauseRef.current();
      }
      syncMediaPositionState(true);
    });

    safeSetHandler('pause', () => {
      const audio = audioRef.current;
      if (audio && !audio.paused) {
        audio.pause();
      }
      syncMediaPositionState(true);
    });

    safeSetHandler('previoustrack', () => {
      playPrevRef.current();
    });

    safeSetHandler('nexttrack', () => {
      playNextRef.current(true);
    });

    safeSetHandler('seekbackward', (details) => {
      const audio = audioRef.current;
      if (!audio) return;
      const offset = details.seekOffset || 10;
      seekToRef.current(Math.max(0, (audio.currentTime || 0) - offset));
      syncMediaPositionState(true);
    });

    safeSetHandler('seekforward', (details) => {
      const audio = audioRef.current;
      if (!audio) return;
      const offset = details.seekOffset || 10;
      const maxDur = Number.isFinite(audio.duration) ? audio.duration : Infinity;
      seekToRef.current(Math.min(maxDur, (audio.currentTime || 0) + offset));
      syncMediaPositionState(true);
    });

    safeSetHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        seekToRef.current(details.seekTime);
        syncMediaPositionState(true);
      }
    });

    safeSetHandler('stop', () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        seekToRef.current(0);
      }
      syncMediaPositionState(true);
    });

    return () => {
      const actions: MediaSessionAction[] = [
        'play',
        'pause',
        'previoustrack',
        'nexttrack',
        'seekbackward',
        'seekforward',
        'seekto',
        'stop',
      ];
      actions.forEach((act) => safeSetHandler(act, null));
    };
  }, [syncMediaPositionState]);

  return {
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
    audioUrl,
    togglePlayPause,
    seekTo,
    selectSurah,
    selectReciter,
    selectAudioMode,
    selectTranslationLanguage,
    playNextSurah: () => playNextSurah(true),
    playPreviousSurah,
    toggleShuffle,
    cycleRepeatMode,
    clearNotice: () => setNotice(null),
  };
}
