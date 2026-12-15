const fs = require('fs/promises');
const path = require('path');
const {
  RECITERS_UPLOADS_DIR,
  MUSHAF_UPLOADS_DIR,
  TEMP_UPLOADS_DIR,
  DATA_DIR,
  DB_PATH,
  parseValidSurahNumber,
  sanitizeFolderName,
  slugifyId,
} = require('./utils');

const ALL_SURAHS = Array.from({ length: 114 }, (_, i) => i + 1);

const BUILT_IN_RECITERS = [
  {
    id: 'saad-al-ghamdi',
    name: 'Saad Al Ghamdi',
    nameAr: 'سعد الغامدي',
    riwayah: "Hafs 'an Asim",
    source: 'cdn',
    baseUrl: 'https://server7.mp3quran.net/s_gmd',
    availableSurahs: ALL_SURAHS,
  },
  {
    id: 'mishary-alafasy',
    name: 'Mishary Alafasy',
    nameAr: 'مشاري راشد العفاسي',
    riwayah: "Hafs 'an Asim",
    source: 'cdn',
    baseUrl: 'https://server8.mp3quran.net/afs',
    availableSurahs: ALL_SURAHS,
  },
  {
    id: 'abdul-basit',
    name: 'Abdul Basit',
    nameAr: 'عبد الباسط عبد الصمد',
    riwayah: "Hafs 'an Asim",
    source: 'cdn',
    baseUrl: 'https://server7.mp3quran.net/basit',
    availableSurahs: ALL_SURAHS,
  },
  {
    id: 'maher-al-muaiqly',
    name: 'Maher Al Muaiqly',
    nameAr: 'ماهر المعيقلي',
    riwayah: "Hafs 'an Asim",
    source: 'cdn',
    baseUrl: 'https://server12.mp3quran.net/maher',
    availableSurahs: ALL_SURAHS,
  },
];

const DEFAULT_DB = {
  defaultReciterId: 'saad-al-ghamdi',
  coverImageUrl: null,
  customCdnReciters: [],
  customReciters: [],
  customTranslations: [],
};

// Serialize all database mutations so concurrent track uploads never race
let dbLockChain = Promise.resolve();

function withDbLock(task) {
  const next = dbLockChain.then(task, task);
  dbLockChain = next.catch(() => {});
  return next;
}

async function ensureDirectories() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(RECITERS_UPLOADS_DIR, { recursive: true });
  await fs.mkdir(MUSHAF_UPLOADS_DIR, { recursive: true });
  await fs.mkdir(TEMP_UPLOADS_DIR, { recursive: true });
}

async function readDbRaw() {
  await ensureDirectories();
  try {
    const content = await fs.readFile(DB_PATH, 'utf8');
    const parsed = JSON.parse(content);
    return {
      defaultReciterId: parsed.defaultReciterId || DEFAULT_DB.defaultReciterId,
      coverImageUrl: typeof parsed.coverImageUrl === 'string' ? parsed.coverImageUrl : null,
      customCdnReciters: Array.isArray(parsed.customCdnReciters) ? parsed.customCdnReciters : [],
      customReciters: Array.isArray(parsed.customReciters) ? parsed.customReciters : [],
      customTranslations: Array.isArray(parsed.customTranslations) ? parsed.customTranslations : [],
    };
  } catch (err) {
    if (err.code === 'ENOENT') {
      await writeDbRaw(DEFAULT_DB);
      return structuredClone(DEFAULT_DB);
    }
    throw err;
  }
}

async function writeDbRaw(data) {
  await ensureDirectories();
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, DB_PATH);
}

/**
 * Scan a reciter's folder on disk for canonical 001.mp3..114.mp3 tracks.
 */
async function scanReciterFolder(folderName) {
  const dirPath = path.join(RECITERS_UPLOADS_DIR, folderName);
  const availableSurahs = [];
  const trackSizes = {};

  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const match = entry.name.match(/^(\d{3})\.mp3$/i);
      if (!match) continue;
      const num = parseValidSurahNumber(match[1]);
      if (!num) continue;
      const stat = await fs.stat(path.join(dirPath, entry.name));
      availableSurahs.push(num);
      trackSizes[String(num)] = stat.size;
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  availableSurahs.sort((a, b) => a - b);
  return { availableSurahs, trackSizes };
}

/**
 * Reconcile db.json with actual folders and tracks in uploads/reciters/.
 * Discovers any manually placed reciter folders and syncs track counts.
 */
async function syncWithFilesystem() {
  return withDbLock(async () => {
    const db = await readDbRaw();
    let changed = false;

    const existingByFolder = new Map();
    for (const reciter of db.customReciters) {
      const scanned = await scanReciterFolder(reciter.folderName);
      if (
        JSON.stringify(reciter.availableSurahs || []) !== JSON.stringify(scanned.availableSurahs) ||
        JSON.stringify(reciter.trackSizes || {}) !== JSON.stringify(scanned.trackSizes)
      ) {
        reciter.availableSurahs = scanned.availableSurahs;
        reciter.trackSizes = scanned.trackSizes;
        reciter.updatedAt = new Date().toISOString();
        changed = true;
      }
      existingByFolder.set(reciter.folderName.toLowerCase(), reciter);
    }

    const dirEntries = await fs.readdir(RECITERS_UPLOADS_DIR, { withFileTypes: true });
    for (const entry of dirEntries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith('.')) continue;
      if (!existingByFolder.has(entry.name.toLowerCase())) {
        const scanned = await scanReciterFolder(entry.name);
        const now = new Date().toISOString();
        const folderName = sanitizeFolderName(entry.name);
        let id = `custom-${slugifyId(entry.name)}`;
        if (db.customReciters.some((r) => r.id === id)) {
          id = `${id}-${Date.now()}`;
        }
        db.customReciters.push({
          id,
          name: entry.name,
          nameAr: '',
          riwayah: "Hafs 'an Asim",
          folderName,
          source: 'local',
          availableSurahs: scanned.availableSurahs,
          trackSizes: scanned.trackSizes,
          createdAt: now,
          updatedAt: now,
        });
        changed = true;
      }
    }

    // Ensure defaultReciterId still resolves to a valid reciter
    const allIds = new Set([
      ...BUILT_IN_RECITERS.map((r) => r.id),
      ...db.customCdnReciters.map((r) => r.id),
      ...db.customReciters.map((r) => r.id),
    ]);
    if (!allIds.has(db.defaultReciterId)) {
      db.defaultReciterId = BUILT_IN_RECITERS[0].id;
      changed = true;
    }

    // Verify custom cover image still exists on disk if configured
    if (db.coverImageUrl && db.coverImageUrl.startsWith('/uploads/mushaf/')) {
      const filename = path.basename(db.coverImageUrl);
      try {
        await fs.access(path.join(MUSHAF_UPLOADS_DIR, filename));
      } catch {
        db.coverImageUrl = null;
        changed = true;
      }
    }

    if (changed) {
      await writeDbRaw(db);
    }
    return db;
  });
}

function serializeCustomReciter(reciter) {
  return {
    id: reciter.id,
    name: reciter.name,
    nameAr: reciter.nameAr || '',
    riwayah: reciter.riwayah || "Hafs 'an Asim",
    folderName: reciter.folderName,
    source: 'local',
    baseUrl: `/uploads/reciters/${encodeURIComponent(reciter.folderName)}`,
    availableSurahs: reciter.availableSurahs || [],
    trackSizes: reciter.trackSizes || {},
    createdAt: reciter.createdAt,
    updatedAt: reciter.updatedAt,
  };
}

async function getPublicRecitersData() {
  const db = await syncWithFilesystem();
  const custom = db.customReciters.map(serializeCustomReciter);
  return {
    defaultReciterId: db.defaultReciterId,
    coverImageUrl: db.coverImageUrl || null,
    reciters: [...BUILT_IN_RECITERS, ...db.customCdnReciters, ...custom],
    customTranslations: db.customTranslations || [],
  };
}

module.exports = {
  ALL_SURAHS,
  BUILT_IN_RECITERS,
  withDbLock,
  readDbRaw,
  writeDbRaw,
  scanReciterFolder,
  syncWithFilesystem,
  serializeCustomReciter,
  getPublicRecitersData,
};
