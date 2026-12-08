import { Reciter } from '../types';
import { padSurah3 } from './formatTime';

export function buildSurahAudioUrl(reciter: Reciter | null, surahNumber: number): string | null {
  if (!reciter) return null;
  if (reciter.availableSurahs.length > 0 && !reciter.availableSurahs.includes(surahNumber)) {
    return null;
  }
  const cleanBase = reciter.baseUrl.replace(/\/+$/, '');
  return `${cleanBase}/${padSurah3(surahNumber)}.mp3`;
}
