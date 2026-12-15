import { BUILT_IN_TRANSLATIONS } from '../data/builtInTranslations';
import { AudioMode, Reciter, TranslationEdition } from '../types';
import { padSurah3 } from './formatTime';

export function buildSurahAudioUrl(reciter: Reciter | null, surahNumber: number): string | null {
  if (!reciter) return null;
  if (reciter.availableSurahs.length > 0 && !reciter.availableSurahs.includes(surahNumber)) {
    return null;
  }
  const cleanBase = reciter.baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/${padSurah3(surahNumber)}.mp3`;
}

function encodePathSegments(filePath: string): string {
  return filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

export function buildTranslationAudioUrl(
  edition: TranslationEdition | null,
  surahNumber: number
): string | null {
  if (!edition || surahNumber < 1 || surahNumber > 114) return null;
  const cleanBase = edition.baseUrl.replace(/\/+$/, '');

  if (Array.isArray(edition.surahFiles) && edition.surahFiles[surahNumber - 1]) {
    return `${cleanBase}/${encodePathSegments(edition.surahFiles[surahNumber - 1])}`;
  }

  const pattern = edition.urlPattern || '{surah3}.mp3';
  const fileName = pattern
    .replace(/\{surah3\}/g, padSurah3(surahNumber))
    .replace(/\{surah\}/g, String(surahNumber));
  return `${cleanBase}/${encodePathSegments(fileName)}`;
}

export function mergeTranslationEditions(
  customTranslations?: TranslationEdition[]
): TranslationEdition[] {
  if (!Array.isArray(customTranslations) || customTranslations.length === 0) {
    return BUILT_IN_TRANSLATIONS;
  }
  const seenIds = new Set(BUILT_IN_TRANSLATIONS.map((t) => t.id));
  const merged = [...BUILT_IN_TRANSLATIONS];
  for (const item of customTranslations) {
    if (item && item.id && !seenIds.has(item.id)) {
      seenIds.add(item.id);
      merged.push({ ...item, isCustom: true });
    }
  }
  return merged;
}

export interface ResolvedTranslationSelection {
  effectiveMode: AudioMode;
  edition: TranslationEdition | null;
  isFallbackMode: boolean;
}

/**
 * Resolve the active TranslationEdition for a requested language and audio mode,
 * gracefully falling back to the available edition for that language if exact mode is absent.
 */
export function resolveTranslationSelection(
  translations: TranslationEdition[],
  languageCode: string,
  preferredMode: AudioMode
): ResolvedTranslationSelection {
  if (preferredMode === 'arabic') {
    return { effectiveMode: 'arabic', edition: null, isFallbackMode: false };
  }

  const code = languageCode.trim().toLowerCase();
  const matches = translations.filter((t) => t.languageCode.toLowerCase() === code);
  if (matches.length === 0) {
    return { effectiveMode: 'arabic', edition: null, isFallbackMode: true };
  }

  const exact = matches.find((t) => t.mode === preferredMode);
  if (exact) {
    return { effectiveMode: exact.mode, edition: exact, isFallbackMode: false };
  }

  return { effectiveMode: matches[0].mode, edition: matches[0], isFallbackMode: true };
}
