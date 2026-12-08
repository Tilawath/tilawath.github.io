export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function padSurah2(num: number): string {
  return String(num).padStart(2, '0');
}

export function padSurah3(num: number): string {
  return String(num).padStart(3, '0');
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(val >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}

/**
 * Normalize Arabic and Latin search queries for flexible Surah filtering.
 */
export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '') // strip Arabic tashkeel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/['’`-]/g, '')
    .trim();
}

/**
 * Extract Surah number (1-114) from uploaded filename inside a reciter folder.
 * Examples: 001.mp3, 1.mp3, 001_Al-Fatiha.mp3, 036-Yasin.mp3, Surah 114.mp3
 */
export function parseSurahNumberFromFilename(filename: string): number | null {
  const withoutExt = filename.replace(/\.[^/.]+$/, '').trim();
  if (!withoutExt) return null;

  const valid = (raw: string): number | null => {
    const n = Number.parseInt(raw, 10);
    return Number.isInteger(n) && n >= 1 && n <= 114 ? n : null;
  };

  // 1. Leading digits (most common: 001.mp3, 001_Al-Fatiha.mp3, 036-Yasin.mp3)
  const leading = withoutExt.match(/^(\d{1,3})(?=$|[\s._-])/);
  if (leading) {
    const n = valid(leading[1]);
    if (n) return n;
  }

  // 2. Surah keyword + digits
  const surahToken = withoutExt.match(/(?:surah|sura|chapter)[\s._-]*(\d{1,3})(?=$|[\s._-])/i);
  if (surahToken) {
    const n = valid(surahToken[1]);
    if (n) return n;
  }

  // 3. Fallback single numeric token anywhere
  const anyNum = withoutExt.match(/(?:^|[^\d])(\d{1,3})(?:$|[^\d])/);
  if (anyNum) {
    const n = valid(anyNum[1]);
    if (n) return n;
  }

  return null;
}
