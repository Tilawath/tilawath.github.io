const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const { verifyCredentials, signToken, requireAdmin } = require('../auth');
const {
  ALL_SURAHS,
  BUILT_IN_RECITERS,
  withDbLock,
  readDbRaw,
  writeDbRaw,
  scanReciterFolder,
  serializeCustomReciter,
  getPublicRecitersData,
} = require('../db');
const {
  RECITERS_UPLOADS_DIR,
  MUSHAF_UPLOADS_DIR,
  TEMP_UPLOADS_DIR,
  sanitizeFolderName,
  slugifyId,
  parseValidSurahNumber,
  formatSurahFilename,
  parseSurahNumberFromFilename,
  isInsideDir,
} = require('../utils');

const router = express.Router();

const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);

const uploadCover = multer({
  dest: TEMP_UPLOADS_DIR,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB image limit
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isImageMime = !file.mimetype || file.mimetype.startsWith('image/');
    if (ALLOWED_IMAGE_EXTS.has(ext) && isImageMime) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, JPEG, WEBP, or SVG cover images are allowed.'));
    }
  },
});

const upload = multer({
  dest: TEMP_UPLOADS_DIR,
  limits: {
    fileSize: 250 * 1024 * 1024, // 250 MB per Surah MP3
    files: 120,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const isAudioMime =
      !file.mimetype ||
      file.mimetype.startsWith('audio/') ||
      file.mimetype === 'application/octet-stream';
    if (ext === '.mp3' && isAudioMime) {
      cb(null, true);
    } else {
      cb(new Error(`Only .mp3 files are allowed (received "${file.originalname}")`));
    }
  },
});

async function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore cleanup errors
  }
}

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password || !verifyCredentials(username, password)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }
  const session = signToken(String(username).trim());
  return res.json(session);
});

router.get('/verify', requireAdmin, (_req, res) => {
  res.json({ valid: true });
});

router.get('/reciters', requireAdmin, async (_req, res, next) => {
  try {
    const data = await getPublicRecitersData();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * Create a new custom reciter folder (or reuse if mergeExisting=true).
 */
router.post('/reciters', requireAdmin, async (req, res, next) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const nameAr = String(req.body?.nameAr || '').trim();
    const riwayah = String(req.body?.riwayah || "Hafs 'an Asim").trim();
    const mergeExisting = Boolean(req.body?.mergeExisting);
    const setAsDefault = Boolean(req.body?.setAsDefault);

    if (!rawName) {
      return res.status(400).json({ error: 'Reciter name is required.' });
    }

    const result = await withDbLock(async () => {
      const db = await readDbRaw();
      const folderName = sanitizeFolderName(req.body?.folderName || rawName);

      const existing = db.customReciters.find(
        (r) =>
          r.folderName.toLowerCase() === folderName.toLowerCase() ||
          r.name.toLowerCase() === rawName.toLowerCase()
      );

      if (existing) {
        if (!mergeExisting) {
          return { conflict: true, existing };
        }
        const dirPath = path.join(RECITERS_UPLOADS_DIR, existing.folderName);
        await fs.mkdir(dirPath, { recursive: true });
        if (nameAr) existing.nameAr = nameAr;
        if (riwayah) existing.riwayah = riwayah;
        if (setAsDefault) db.defaultReciterId = existing.id;
        existing.updatedAt = new Date().toISOString();
        await writeDbRaw(db);
        return { reciter: existing, defaultReciterId: db.defaultReciterId, merged: true };
      }

      const dirPath = path.join(RECITERS_UPLOADS_DIR, folderName);
      if (!isInsideDir(RECITERS_UPLOADS_DIR, dirPath)) {
        throw new Error('Invalid folder path.');
      }
      await fs.mkdir(dirPath, { recursive: true });

      let id = `custom-${slugifyId(rawName)}`;
      while (
        BUILT_IN_RECITERS.some((r) => r.id === id) ||
        db.customReciters.some((r) => r.id === id)
      ) {
        id = `custom-${slugifyId(rawName)}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const now = new Date().toISOString();
      const reciter = {
        id,
        name: rawName,
        nameAr,
        riwayah,
        folderName,
        source: 'local',
        availableSurahs: [],
        trackSizes: {},
        createdAt: now,
        updatedAt: now,
      };

      db.customReciters.push(reciter);
      if (setAsDefault) {
        db.defaultReciterId = reciter.id;
      }
      await writeDbRaw(db);

      return { reciter, defaultReciterId: db.defaultReciterId, merged: false };
    });

    if (result.conflict) {
      return res.status(409).json({
        error: `A reciter named "${result.existing.name}" already exists.`,
        existingReciter: serializeCustomReciter(result.existing),
      });
    }

    return res.status(result.merged ? 200 : 201).json({
      reciter: serializeCustomReciter(result.reciter),
      defaultReciterId: result.defaultReciterId,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * Upload an individual Surah MP3 track (or batch) to a custom reciter.
 * Supports:
 * - POST /api/admin/reciters/:id/tracks/:surahNumber (single file field "file")
 * - POST /api/admin/reciters/:id/tracks (fields "files" + optional "surahNumbers" JSON array)
 */
router.post(
  '/reciters/:id/tracks/:surahNumber',
  requireAdmin,
  upload.single('file'),
  async (req, res, next) => {
    const tempPath = req.file?.path;
    try {
      const surahNumber = parseValidSurahNumber(req.params.surahNumber);
      if (!surahNumber) {
        await safeUnlink(tempPath);
        return res.status(400).json({ error: 'Surah number must be between 1 and 114.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No .mp3 file uploaded.' });
      }

      const updated = await withDbLock(async () => {
        const db = await readDbRaw();
        const reciter = db.customReciters.find((r) => r.id === req.params.id);
        if (!reciter) {
          return null;
        }

        const targetDir = path.join(RECITERS_UPLOADS_DIR, reciter.folderName);
        if (!isInsideDir(RECITERS_UPLOADS_DIR, targetDir)) {
          throw new Error('Invalid reciter directory.');
        }
        await fs.mkdir(targetDir, { recursive: true });

        const targetFile = path.join(targetDir, formatSurahFilename(surahNumber));
        // Replace existing track cleanly (handles cross-device move fallback too)
        try {
          await fs.rename(tempPath, targetFile);
        } catch (err) {
          if (err.code === 'EXDEV') {
            await fs.copyFile(tempPath, targetFile);
            await safeUnlink(tempPath);
          } else {
            throw err;
          }
        }

        const scanned = await scanReciterFolder(reciter.folderName);
        reciter.availableSurahs = scanned.availableSurahs;
        reciter.trackSizes = scanned.trackSizes;
        reciter.updatedAt = new Date().toISOString();
        await writeDbRaw(db);
        return reciter;
      });

      if (!updated) {
        await safeUnlink(tempPath);
        return res.status(404).json({ error: 'Reciter not found.' });
      }

      return res.json({
        surahNumber,
        reciter: serializeCustomReciter(updated),
      });
    } catch (err) {
      await safeUnlink(tempPath);
      return next(err);
    }
  }
);

router.post(
  '/reciters/:id/tracks',
  requireAdmin,
  upload.array('files', 120),
  async (req, res, next) => {
    const files = Array.isArray(req.files) ? req.files : [];
    try {
      if (files.length === 0) {
        return res.status(400).json({ error: 'No .mp3 files uploaded.' });
      }

      let explicitNumbers = null;
      if (req.body?.surahNumbers) {
        try {
          explicitNumbers = JSON.parse(req.body.surahNumbers);
        } catch {
          explicitNumbers = null;
        }
      }

      const result = await withDbLock(async () => {
        const db = await readDbRaw();
        const reciter = db.customReciters.find((r) => r.id === req.params.id);
        if (!reciter) {
          return null;
        }

        const targetDir = path.join(RECITERS_UPLOADS_DIR, reciter.folderName);
        if (!isInsideDir(RECITERS_UPLOADS_DIR, targetDir)) {
          throw new Error('Invalid reciter directory.');
        }
        await fs.mkdir(targetDir, { recursive: true });

        const saved = [];
        const skipped = [];

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const explicit = Array.isArray(explicitNumbers) ? explicitNumbers[i] : null;
          const surahNum =
            parseValidSurahNumber(explicit) || parseSurahNumberFromFilename(file.originalname);

          if (!surahNum) {
            await safeUnlink(file.path);
            skipped.push({ filename: file.originalname, reason: 'Could not determine Surah (1-114)' });
            continue;
          }

          const targetFile = path.join(targetDir, formatSurahFilename(surahNum));
          try {
            await fs.rename(file.path, targetFile);
          } catch (err) {
            if (err.code === 'EXDEV') {
              await fs.copyFile(file.path, targetFile);
              await safeUnlink(file.path);
            } else {
              throw err;
            }
          }
          saved.push({ surahNumber: surahNum, originalName: file.originalname });
        }

        const scanned = await scanReciterFolder(reciter.folderName);
        reciter.availableSurahs = scanned.availableSurahs;
        reciter.trackSizes = scanned.trackSizes;
        reciter.updatedAt = new Date().toISOString();
        await writeDbRaw(db);

        return { reciter, saved, skipped };
      });

      if (!result) {
        await Promise.all(files.map((f) => safeUnlink(f.path)));
        return res.status(404).json({ error: 'Reciter not found.' });
      }

      return res.json({
        saved: result.saved,
        skipped: result.skipped,
        reciter: serializeCustomReciter(result.reciter),
      });
    } catch (err) {
      await Promise.all(files.map((f) => safeUnlink(f.path)));
      return next(err);
    }
  }
);

/**
 * Rename or update a custom reciter (also cleanly renames its folder on disk if unused).
 */
router.patch('/reciters/:id', requireAdmin, async (req, res, next) => {
  try {
    const newName = typeof req.body?.name === 'string' ? req.body.name.trim() : null;
    const newNameAr = typeof req.body?.nameAr === 'string' ? req.body.nameAr.trim() : null;
    const newRiwayah = typeof req.body?.riwayah === 'string' ? req.body.riwayah.trim() : null;

    if (newName !== null && !newName) {
      return res.status(400).json({ error: 'Reciter name cannot be empty.' });
    }

    const result = await withDbLock(async () => {
      const db = await readDbRaw();
      const reciter = db.customReciters.find((r) => r.id === req.params.id);
      if (!reciter) return { notFound: true };

      if (newName && newName !== reciter.name) {
        const duplicate = db.customReciters.find(
          (r) => r.id !== reciter.id && r.name.toLowerCase() === newName.toLowerCase()
        );
        if (duplicate) {
          return { conflict: `A reciter named "${duplicate.name}" already exists.` };
        }

        const nextFolder = sanitizeFolderName(newName);
        const folderTaken = db.customReciters.some(
          (r) => r.id !== reciter.id && r.folderName.toLowerCase() === nextFolder.toLowerCase()
        );

        if (!folderTaken && nextFolder !== reciter.folderName) {
          const oldPath = path.join(RECITERS_UPLOADS_DIR, reciter.folderName);
          const newPath = path.join(RECITERS_UPLOADS_DIR, nextFolder);
          if (isInsideDir(RECITERS_UPLOADS_DIR, oldPath) && isInsideDir(RECITERS_UPLOADS_DIR, newPath)) {
            try {
              await fs.rename(oldPath, newPath);
              reciter.folderName = nextFolder;
            } catch (err) {
              if (err.code === 'ENOENT') {
                await fs.mkdir(newPath, { recursive: true });
                reciter.folderName = nextFolder;
              }
            }
          }
        }
        reciter.name = newName;
      }

      if (newNameAr !== null) reciter.nameAr = newNameAr;
      if (newRiwayah !== null && newRiwayah) reciter.riwayah = newRiwayah;
      reciter.updatedAt = new Date().toISOString();
      await writeDbRaw(db);

      return { reciter };
    });

    if (result.notFound) {
      return res.status(404).json({ error: 'Reciter not found.' });
    }
    if (result.conflict) {
      return res.status(409).json({ error: result.conflict });
    }

    return res.json({ reciter: serializeCustomReciter(result.reciter) });
  } catch (err) {
    return next(err);
  }
});

/**
 * Delete a custom reciter and its uploaded folder.
 */
router.delete('/reciters/:id', requireAdmin, async (req, res, next) => {
  try {
    const result = await withDbLock(async () => {
      const db = await readDbRaw();
      const idx = db.customReciters.findIndex((r) => r.id === req.params.id);
      if (idx === -1) return null;

      const [removed] = db.customReciters.splice(idx, 1);
      if (db.defaultReciterId === removed.id) {
        db.defaultReciterId = BUILT_IN_RECITERS[0].id;
      }
      await writeDbRaw(db);

      const dirPath = path.join(RECITERS_UPLOADS_DIR, removed.folderName);
      if (isInsideDir(RECITERS_UPLOADS_DIR, dirPath)) {
        await fs.rm(dirPath, { recursive: true, force: true });
      }

      return { removedId: removed.id, defaultReciterId: db.defaultReciterId };
    });

    if (!result) {
      return res.status(404).json({ error: 'Custom reciter not found.' });
    }
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

/**
 * Delete a single Surah track from a custom reciter.
 */
router.delete('/reciters/:id/tracks/:surahNumber', requireAdmin, async (req, res, next) => {
  try {
    const surahNumber = parseValidSurahNumber(req.params.surahNumber);
    if (!surahNumber) {
      return res.status(400).json({ error: 'Invalid Surah number.' });
    }

    const updated = await withDbLock(async () => {
      const db = await readDbRaw();
      const reciter = db.customReciters.find((r) => r.id === req.params.id);
      if (!reciter) return null;

      const filePath = path.join(
        RECITERS_UPLOADS_DIR,
        reciter.folderName,
        formatSurahFilename(surahNumber)
      );
      if (isInsideDir(RECITERS_UPLOADS_DIR, filePath)) {
        await safeUnlink(filePath);
      }

      const scanned = await scanReciterFolder(reciter.folderName);
      reciter.availableSurahs = scanned.availableSurahs;
      reciter.trackSizes = scanned.trackSizes;
      reciter.updatedAt = new Date().toISOString();
      await writeDbRaw(db);

      return reciter;
    });

    if (!updated) {
      return res.status(404).json({ error: 'Reciter not found.' });
    }
    return res.json({ reciter: serializeCustomReciter(updated) });
  } catch (err) {
    return next(err);
  }
});

/**
 * Set any built-in or custom reciter as the site default.
 */
router.post('/default-reciter', requireAdmin, async (req, res, next) => {
  try {
    const reciterId = String(req.body?.reciterId || '').trim();
    if (!reciterId) {
      return res.status(400).json({ error: 'reciterId is required.' });
    }

    const savedId = await withDbLock(async () => {
      const db = await readDbRaw();
      const exists =
        BUILT_IN_RECITERS.some((r) => r.id === reciterId) ||
        db.customCdnReciters.some((r) => r.id === reciterId) ||
        db.customReciters.some((r) => r.id === reciterId);
      if (!exists) return null;

      db.defaultReciterId = reciterId;
      await writeDbRaw(db);
      return reciterId;
    });

    if (!savedId) {
      return res.status(404).json({ error: 'Reciter not found.' });
    }

    return res.json({ defaultReciterId: savedId });
  } catch (err) {
    return next(err);
  }
});

function normalizeCdnBaseUrl(rawUrl) {
  let clean = String(rawUrl || '').trim();
  // Strip common pasted template suffixes like /{001-114}.mp3 or /001.mp3
  clean = clean.replace(/\/\{001-114\}\.mp3$/i, '');
  clean = clean.replace(/\/\d{1,3}\.mp3$/i, '');
  clean = clean.replace(/\/+$/, '');

  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  return clean;
}

/**
 * Add a new CDN streaming reciter to Built-in Streaming Sources.
 */
router.post('/cdn-reciters', requireAdmin, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const nameAr = String(req.body?.nameAr || '').trim();
    const riwayah = String(req.body?.riwayah || "Hafs 'an Asim").trim();
    const setAsDefault = Boolean(req.body?.setAsDefault);
    const cleanBaseUrl = normalizeCdnBaseUrl(req.body?.baseUrl);

    if (!name) {
      return res.status(400).json({ error: 'Reciter name is required.' });
    }
    if (!cleanBaseUrl) {
      return res.status(400).json({
        error: 'Please enter a valid http:// or https:// CDN base URL (e.g. https://server11.mp3quran.net/yasser).',
      });
    }

    const result = await withDbLock(async () => {
      const db = await readDbRaw();
      const allCdn = [...BUILT_IN_RECITERS, ...db.customCdnReciters];
      const dup = allCdn.find(
        (r) =>
          r.name.toLowerCase() === name.toLowerCase() ||
          r.baseUrl.toLowerCase() === cleanBaseUrl.toLowerCase()
      );
      if (dup) {
        return { conflict: `A CDN reciter already exists for "${dup.name}" (${dup.baseUrl}).` };
      }

      let id = `cdn-${slugifyId(name)}`;
      while (
        allCdn.some((r) => r.id === id) ||
        db.customReciters.some((r) => r.id === id)
      ) {
        id = `cdn-${slugifyId(name)}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const now = new Date().toISOString();
      const reciter = {
        id,
        name,
        nameAr,
        riwayah: riwayah || "Hafs 'an Asim",
        source: 'cdn',
        isCustomCdn: true,
        baseUrl: cleanBaseUrl,
        availableSurahs: ALL_SURAHS,
        createdAt: now,
        updatedAt: now,
      };

      db.customCdnReciters.push(reciter);
      if (setAsDefault) {
        db.defaultReciterId = reciter.id;
      }
      await writeDbRaw(db);

      return { reciter, defaultReciterId: db.defaultReciterId };
    });

    if (result.conflict) {
      return res.status(409).json({ error: result.conflict });
    }

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

/**
 * Remove a custom-added CDN streaming reciter.
 */
router.delete('/cdn-reciters/:id', requireAdmin, async (req, res, next) => {
  try {
    const result = await withDbLock(async () => {
      const db = await readDbRaw();
      const idx = db.customCdnReciters.findIndex((r) => r.id === req.params.id);
      if (idx === -1) return null;

      const [removed] = db.customCdnReciters.splice(idx, 1);
      if (db.defaultReciterId === removed.id) {
        db.defaultReciterId = BUILT_IN_RECITERS[0].id;
      }
      await writeDbRaw(db);

      return { removedId: removed.id, defaultReciterId: db.defaultReciterId };
    });

    if (!result) {
      return res.status(404).json({ error: 'Added CDN reciter not found.' });
    }

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

/**
 * Upload / replace the Quran Mushaf cover image shown in the main player.
 */
router.post(
  '/cover-image',
  requireAdmin,
  uploadCover.single('image'),
  async (req, res, next) => {
    const tempPath = req.file?.path;
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Please select an image file.' });
      }

      const rawExt = path.extname(req.file.originalname || '').toLowerCase();
      const ext = ALLOWED_IMAGE_EXTS.has(rawExt) ? rawExt : '.png';
      const filename = `cover-${Date.now()}${ext}`;

      const coverImageUrl = await withDbLock(async () => {
        await fs.mkdir(MUSHAF_UPLOADS_DIR, { recursive: true });

        // Remove previous uploaded cover files so only the active one stays on disk
        const existingFiles = await fs.readdir(MUSHAF_UPLOADS_DIR, { withFileTypes: true });
        for (const entry of existingFiles) {
          if (entry.isFile() && !entry.name.startsWith('.')) {
            await safeUnlink(path.join(MUSHAF_UPLOADS_DIR, entry.name));
          }
        }

        const targetFile = path.join(MUSHAF_UPLOADS_DIR, filename);
        try {
          await fs.rename(tempPath, targetFile);
        } catch (err) {
          if (err.code === 'EXDEV') {
            await fs.copyFile(tempPath, targetFile);
            await safeUnlink(tempPath);
          } else {
            throw err;
          }
        }

        const db = await readDbRaw();
        db.coverImageUrl = `/uploads/mushaf/${filename}`;
        await writeDbRaw(db);
        return db.coverImageUrl;
      });

      return res.json({ coverImageUrl });
    } catch (err) {
      await safeUnlink(tempPath);
      return next(err);
    }
  }
);

/**
 * Reset custom uploaded Quran cover back to the built-in /assets/mushaf.png image.
 */
router.delete('/cover-image', requireAdmin, async (_req, res, next) => {
  try {
    await withDbLock(async () => {
      await fs.mkdir(MUSHAF_UPLOADS_DIR, { recursive: true });
      const existingFiles = await fs.readdir(MUSHAF_UPLOADS_DIR, { withFileTypes: true });
      for (const entry of existingFiles) {
        if (entry.isFile() && !entry.name.startsWith('.')) {
          await safeUnlink(path.join(MUSHAF_UPLOADS_DIR, entry.name));
        }
      }
      const db = await readDbRaw();
      db.coverImageUrl = null;
      await writeDbRaw(db);
    });

    return res.json({ coverImageUrl: null });
  } catch (err) {
    return next(err);
  }
});

function normalizeTranslationSource(rawUrl, rawPattern) {
  let clean = String(rawUrl || '').trim();
  let pattern = String(rawPattern || '').trim();

  if (!pattern) {
    const templateMatch = clean.match(/\/([^/]*\{surah3?\}[^/]*\.mp3)$/i);
    if (templateMatch) {
      pattern = templateMatch[1];
      clean = clean.slice(0, -templateMatch[0].length);
    } else if (/\/\{001-114\}\.mp3$/i.test(clean)) {
      pattern = '{surah3}.mp3';
      clean = clean.replace(/\/\{001-114\}\.mp3$/i, '');
    } else if (/\/\d{3}\.mp3$/i.test(clean)) {
      pattern = '{surah3}.mp3';
      clean = clean.replace(/\/\d{3}\.mp3$/i, '');
    } else if (/\/\d{1,2}\.mp3$/i.test(clean)) {
      pattern = '{surah}.mp3';
      clean = clean.replace(/\/\d{1,2}\.mp3$/i, '');
    } else {
      pattern = '{surah3}.mp3';
    }
  } else {
    clean = clean.replace(/\/([^/]*\{surah3?\}[^/]*\.mp3)$/i, '');
    clean = clean.replace(/\/\{001-114\}\.mp3$/i, '');
    clean = clean.replace(/\/\d{1,3}\.mp3$/i, '');
  }

  clean = clean.replace(/\/+$/, '');

  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  if (!/\{surah3?\}/.test(pattern)) {
    return null;
  }
  return { baseUrl: clean, urlPattern: pattern };
}

/**
 * Add a custom multi-language translation audio source.
 */
router.post('/translations', requireAdmin, async (req, res, next) => {
  try {
    const languageCode = String(req.body?.languageCode || '')
      .trim()
      .toLowerCase();
    const languageName = String(req.body?.languageName || '').trim();
    const nativeName = String(req.body?.nativeName || '').trim() || languageName;
    const mode = req.body?.mode === 'translation' ? 'translation' : 'bilingual';
    const translator = String(req.body?.translator || '').trim();
    const reciterName = String(req.body?.reciterName || '').trim();
    const normalized = normalizeTranslationSource(req.body?.baseUrl, req.body?.urlPattern);

    if (!/^[a-z]{2,8}$/.test(languageCode)) {
      return res.status(400).json({
        error: 'Language code must be 2–8 lowercase letters (e.g. ml, fr, id, tr).',
      });
    }
    if (!languageName) {
      return res.status(400).json({ error: 'Language name is required.' });
    }
    if (!translator) {
      return res.status(400).json({ error: 'Translator or source label is required.' });
    }
    if (!normalized) {
      return res.status(400).json({
        error:
          'Please enter a valid http:// or https:// base URL and filename pattern containing {surah3} or {surah}.',
      });
    }

    const result = await withDbLock(async () => {
      const db = await readDbRaw();
      const dup = db.customTranslations.find(
        (t) =>
          t.languageCode === languageCode &&
          t.mode === mode &&
          t.baseUrl.toLowerCase() === normalized.baseUrl.toLowerCase()
      );
      if (dup) {
        return {
          conflict: `A ${mode} translation source already exists for "${dup.languageName}" (${dup.baseUrl}).`,
        };
      }

      let id = `tr-${languageCode}-${slugifyId(translator)}`;
      while (db.customTranslations.some((t) => t.id === id)) {
        id = `tr-${languageCode}-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const now = new Date().toISOString();
      const translation = {
        id,
        languageCode,
        languageName,
        nativeName,
        mode,
        translator,
        reciterName,
        baseUrl: normalized.baseUrl,
        urlPattern: normalized.urlPattern,
        isCustom: true,
        createdAt: now,
      };

      db.customTranslations.push(translation);
      await writeDbRaw(db);
      return { translation };
    });

    if (result.conflict) {
      return res.status(409).json({ error: result.conflict });
    }

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

/**
 * Remove a custom-added translation audio source.
 */
router.delete('/translations/:id', requireAdmin, async (req, res, next) => {
  try {
    const removedId = await withDbLock(async () => {
      const db = await readDbRaw();
      const idx = db.customTranslations.findIndex((t) => t.id === req.params.id);
      if (idx === -1) return null;

      const [removed] = db.customTranslations.splice(idx, 1);
      await writeDbRaw(db);
      return removed.id;
    });

    if (!removedId) {
      return res.status(404).json({ error: 'Custom translation source not found.' });
    }

    return res.json({ removedId });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
