const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const RECITERS_UPLOADS_DIR = path.join(UPLOADS_DIR, 'reciters');
const MUSHAF_UPLOADS_DIR = path.join(UPLOADS_DIR, 'mushaf');
const TEMP_UPLOADS_DIR = path.join(UPLOADS_DIR, '.tmp');
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

/**
 * Sanitize a reciter / folder name so it is safe on Windows, macOS, and Linux filesystems
 * while preserving clean human-readable folder names under /uploads/reciters/<Folder-Name>/.
 */
function sanitizeFolderName(rawName) {
  const cleaned = String(rawName || '')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s-]+|[.\s-]+$/g, '');

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return `reciter-${Date.now()}`;
  }

  return cleaned.slice(0, 80);
}

function slugifyId(rawName) {
  const base = String(rawName || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `reciter-${Date.now()}`;
}

function parseValidSurahNumber(value) {
  const num = Number.parseInt(String(value), 10);
  if (!Number.isInteger(num) || num < 1 || num > 114) {
    return null;
  }
  return num;
}

function formatSurahFilename(surahNumber) {
  return `${String(surahNumber).padStart(3, '0')}.mp3`;
}

/**
 * Extract Surah number (1-114) from filenames such as:
 * 001.mp3, 1.mp3, 001_Al-Fatiha.mp3, 036-Yasin.mp3, Surah 114.mp3
 */
function parseSurahNumberFromFilename(filename) {
  const base = path.basename(String(filename || ''), path.extname(String(filename || ''))).trim();
  if (!base) return null;

  // Priority 1: Leading number (e.g. "001", "001_Al-Fatiha", "36-Yasin", "1 - Fatiha")
  const leading = base.match(/^(\d{1,3})(?=$|[\s._-])/);
  if (leading) {
    const num = parseValidSurahNumber(leading[1]);
    if (num) return num;
  }

  // Priority 2: Surah keyword followed by number (e.g. "Surah_036", "surah-1")
  const surahToken = base.match(/(?:surah|sura|chapter)[\s._-]*(\d{1,3})(?=$|[\s._-])/i);
  if (surahToken) {
    const num = parseValidSurahNumber(surahToken[1]);
    if (num) return num;
  }

  // Priority 3: Exact digits anywhere if unique 1..114
  const anyNum = base.match(/(?:^|[^\d])(\d{1,3})(?:$|[^\d])/);
  if (anyNum) {
    const num = parseValidSurahNumber(anyNum[1]);
    if (num) return num;
  }

  return null;
}

function isInsideDir(parentDir, targetPath) {
  const rel = path.relative(path.resolve(parentDir), path.resolve(targetPath));
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

module.exports = {
  ROOT_DIR,
  UPLOADS_DIR,
  RECITERS_UPLOADS_DIR,
  MUSHAF_UPLOADS_DIR,
  TEMP_UPLOADS_DIR,
  DATA_DIR,
  DB_PATH,
  sanitizeFolderName,
  slugifyId,
  parseValidSurahNumber,
  formatSurahFilename,
  parseSurahNumberFromFilename,
  isInsideDir,
};
