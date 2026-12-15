import { ALL_SURAHS, BUILT_IN_CDN_RECITERS } from '../data/cdnReciters';
import { Reciter, RecitersResponse, TranslationEdition } from '../types';

export interface StaticSiteConfig {
  defaultReciterId: string;
  coverImageUrl: string | null;
  customCdnReciters: Reciter[];
  customTranslations: TranslationEdition[];
}

const STATIC_OVERRIDE_KEY = 'quran_static_site_config_override';
const EXPECTED_USER_HASH =
  '510ce879864a7bbaa9c002526a5a9bf538216406f604521007117181d6cdf2ce';
const EXPECTED_PASS_HASH =
  '1dcd33a4e48343b3f527ddc27f34c2c041e3cdf1b3f5a55cb3ffe928133abf42';

let cachedStaticMode: boolean | null = null;
let probePromise: Promise<boolean> | null = null;

/**
 * Detect whether we are running on a static host (GitHub Pages, Vite preview, etc.)
 * without probing /api on known static domains so DevTools stays free of 404 errors.
 */
export async function isStaticMode(): Promise<boolean> {
  if (import.meta.env.VITE_STATIC_ONLY === 'true') {
    return true;
  }
  if (cachedStaticMode !== null) {
    return cachedStaticMode;
  }

  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const proto = typeof window !== 'undefined' ? window.location.protocol : '';
  if (
    proto === 'file:' ||
    host.endsWith('.github.io') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.pages.dev')
  ) {
    cachedStaticMode = true;
    return true;
  }

  if (!probePromise) {
    probePromise = fetch('/api/health', { method: 'GET' })
      .then(async (res) => {
        if (!res.ok) return true;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return true;
        const body = await res.json().catch(() => null);
        return !(body && body.ok === true);
      })
      .catch(() => true)
      .then((staticFlag) => {
        cachedStaticMode = staticFlag;
        return staticFlag;
      });
  }

  return probePromise;
}

/**
 * Pure-JS SHA-256 fallback for non-HTTPS LAN origins where crypto.subtle is unavailable.
 */
function sha256FallbackHex(ascii: string): string {
  const bytes = new TextEncoder().encode(ascii);
  const words: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    words[i >> 2] |= bytes[i] << (24 - (i % 4) * 8);
  }
  const bitLen = bytes.length * 8;
  words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
  words[(((bitLen + 64) >> 9) << 4) + 15] = bitLen;

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const w = new Array<number>(64);

  for (let i = 0; i < words.length; i += 16) {
    for (let t = 0; t < 16; t++) w[t] = words[i + t] || 0;
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
      const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0;
    H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0;
    H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0;
    H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0;
    H[7] = (H[7] + h) | 0;
  }

  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(value: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(value);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256FallbackHex(value);
}

export async function staticLogin(
  username: string,
  password: string
): Promise<{ token: string; username: string; expiresAt: string }> {
  const [userHash, passHash] = await Promise.all([
    sha256Hex(username.trim()),
    sha256Hex(password),
  ]);

  if (userHash !== EXPECTED_USER_HASH || passHash !== EXPECTED_PASS_HASH) {
    throw new Error('Invalid username or password.');
  }

  const exp = Date.now() + 24 * 60 * 60 * 1000;
  const payload = btoa(JSON.stringify({ mode: 'static', username: username.trim(), exp }));
  return {
    token: `static.${payload}`,
    username: username.trim(),
    expiresAt: new Date(exp).toISOString(),
  };
}

export function staticVerify(token: string): boolean {
  if (!token || !token.startsWith('static.')) return false;
  try {
    const parsed = JSON.parse(atob(token.slice(7)));
    return (
      parsed?.mode === 'static' &&
      typeof parsed?.exp === 'number' &&
      Date.now() < parsed.exp
    );
  } catch {
    return false;
  }
}

function parseCustomTranslations(raw: unknown): TranslationEdition[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t): t is TranslationEdition => Boolean(t && typeof t === 'object' && 'id' in t))
    .map((t) => ({
      ...t,
      isCustom: true,
    }));
}

async function fetchBaseSiteConfig(): Promise<StaticSiteConfig> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}site-config.json`);
    if (!res.ok) throw new Error('No site-config.json');
    const parsed = await res.json();
    return {
      defaultReciterId: parsed.defaultReciterId || 'saad-al-ghamdi',
      coverImageUrl: typeof parsed.coverImageUrl === 'string' ? parsed.coverImageUrl : null,
      customCdnReciters: Array.isArray(parsed.customCdnReciters)
        ? parsed.customCdnReciters.map((r: Reciter) => ({
            ...r,
            source: 'cdn' as const,
            isCustomCdn: true,
            availableSurahs: ALL_SURAHS,
          }))
        : [],
      customTranslations: parseCustomTranslations(parsed.customTranslations),
    };
  } catch {
    return {
      defaultReciterId: 'saad-al-ghamdi',
      coverImageUrl: null,
      customCdnReciters: [],
      customTranslations: [],
    };
  }
}

export function hasLocalStaticOverrides(): boolean {
  return Boolean(localStorage.getItem(STATIC_OVERRIDE_KEY));
}

export function clearLocalStaticOverrides(): void {
  localStorage.removeItem(STATIC_OVERRIDE_KEY);
}

async function readStaticConfig(): Promise<StaticSiteConfig> {
  const rawOverride = localStorage.getItem(STATIC_OVERRIDE_KEY);
  if (rawOverride) {
    try {
      const parsed = JSON.parse(rawOverride);
      return {
        defaultReciterId: parsed.defaultReciterId || 'saad-al-ghamdi',
        coverImageUrl: typeof parsed.coverImageUrl === 'string' ? parsed.coverImageUrl : null,
        customCdnReciters: Array.isArray(parsed.customCdnReciters)
          ? parsed.customCdnReciters.map((r: Reciter) => ({
              ...r,
              source: 'cdn' as const,
              isCustomCdn: true,
              availableSurahs: ALL_SURAHS,
            }))
          : [],
        customTranslations: parseCustomTranslations(parsed.customTranslations),
      };
    } catch {
      // fall through to base config
    }
  }
  return fetchBaseSiteConfig();
}

function saveStaticConfig(cfg: StaticSiteConfig): void {
  localStorage.setItem(STATIC_OVERRIDE_KEY, JSON.stringify(cfg));
}

export async function getStaticRecitersResponse(): Promise<RecitersResponse> {
  const cfg = await readStaticConfig();
  const allReciters = [...BUILT_IN_CDN_RECITERS, ...cfg.customCdnReciters];
  const validDefault = allReciters.some((r) => r.id === cfg.defaultReciterId)
    ? cfg.defaultReciterId
    : 'saad-al-ghamdi';

  return {
    defaultReciterId: validDefault,
    coverImageUrl: cfg.coverImageUrl,
    reciters: allReciters,
    customTranslations: cfg.customTranslations,
  };
}

export async function staticSetDefaultReciter(
  reciterId: string
): Promise<{ defaultReciterId: string }> {
  const cfg = await readStaticConfig();
  const all = [...BUILT_IN_CDN_RECITERS, ...cfg.customCdnReciters];
  if (!all.some((r) => r.id === reciterId)) {
    throw new Error('Reciter not found.');
  }
  cfg.defaultReciterId = reciterId;
  saveStaticConfig(cfg);
  return { defaultReciterId: reciterId };
}

function normalizeCdnBaseUrl(rawUrl: string): string | null {
  let clean = String(rawUrl || '').trim();
  clean = clean.replace(/\/\{001-114\}\.mp3$/i, '');
  clean = clean.replace(/\/\d{1,3}\.mp3$/i, '');
  clean = clean.replace(/\/+$/, '');
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return clean;
  } catch {
    return null;
  }
}

export async function staticAddCdnReciter(payload: {
  name: string;
  nameAr?: string;
  baseUrl: string;
  setAsDefault?: boolean;
}): Promise<{ reciter: Reciter; defaultReciterId: string }> {
  const name = payload.name.trim();
  const nameAr = (payload.nameAr || '').trim();
  const cleanUrl = normalizeCdnBaseUrl(payload.baseUrl);
  if (!name) throw new Error('Reciter name is required.');
  if (!cleanUrl) {
    throw new Error('Please enter a valid http:// or https:// CDN base URL.');
  }

  const cfg = await readStaticConfig();
  const all = [...BUILT_IN_CDN_RECITERS, ...cfg.customCdnReciters];
  const dup = all.find(
    (r) =>
      r.name.toLowerCase() === name.toLowerCase() ||
      r.baseUrl.toLowerCase() === cleanUrl.toLowerCase()
  );
  if (dup) {
    throw new Error(`A CDN reciter already exists for "${dup.name}" (${dup.baseUrl}).`);
  }

  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, '-')
      .replace(/^-+|-+$/g, '') || String(Date.now());
  const reciter: Reciter = {
    id: `cdn-${slug}-${Math.floor(100 + Math.random() * 900)}`,
    name,
    nameAr,
    riwayah: "Hafs 'an Asim",
    source: 'cdn',
    isCustomCdn: true,
    baseUrl: cleanUrl,
    availableSurahs: ALL_SURAHS,
  };

  cfg.customCdnReciters.push(reciter);
  if (payload.setAsDefault) {
    cfg.defaultReciterId = reciter.id;
  }
  saveStaticConfig(cfg);
  return { reciter, defaultReciterId: cfg.defaultReciterId };
}

export async function staticDeleteCdnReciter(
  reciterId: string
): Promise<{ removedId: string; defaultReciterId: string }> {
  const cfg = await readStaticConfig();
  cfg.customCdnReciters = cfg.customCdnReciters.filter((r) => r.id !== reciterId);
  if (cfg.defaultReciterId === reciterId) {
    cfg.defaultReciterId = BUILT_IN_CDN_RECITERS[0].id;
  }
  saveStaticConfig(cfg);
  return { removedId: reciterId, defaultReciterId: cfg.defaultReciterId };
}

function fileToOptimizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      if (!result) return reject(new Error('Empty image file.'));

      // Keep small files and SVGs untouched
      if (file.type === 'image/svg+xml' || result.length <= 450_000) {
        return resolve(result);
      }

      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(result);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/webp', 0.88));
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export async function staticUploadCoverImage(
  file: File
): Promise<{ coverImageUrl: string }> {
  const dataUrl = await fileToOptimizedDataUrl(file);
  const cfg = await readStaticConfig();
  cfg.coverImageUrl = dataUrl;
  try {
    saveStaticConfig(cfg);
  } catch {
    throw new Error('Image is too large for browser storage. Please choose a smaller image.');
  }
  return { coverImageUrl: dataUrl };
}

export async function staticResetCoverImage(): Promise<{ coverImageUrl: null }> {
  const cfg = await readStaticConfig();
  cfg.coverImageUrl = null;
  saveStaticConfig(cfg);
  return { coverImageUrl: null };
}

function normalizeTranslationSource(
  rawUrl: string,
  rawPattern?: string
): { baseUrl: string; urlPattern: string } | null {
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
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  } catch {
    return null;
  }
  if (!/\{surah3?\}/.test(pattern)) return null;
  return { baseUrl: clean, urlPattern: pattern };
}

export async function staticAddTranslation(payload: {
  languageCode: string;
  languageName: string;
  nativeName?: string;
  mode: 'bilingual' | 'translation';
  translator: string;
  reciterName?: string;
  baseUrl: string;
  urlPattern?: string;
}): Promise<{ translation: TranslationEdition }> {
  const languageCode = payload.languageCode.trim().toLowerCase();
  const languageName = payload.languageName.trim();
  const nativeName = (payload.nativeName || '').trim() || languageName;
  const mode = payload.mode === 'translation' ? 'translation' : 'bilingual';
  const translator = payload.translator.trim();
  const reciterName = (payload.reciterName || '').trim();
  const normalized = normalizeTranslationSource(payload.baseUrl, payload.urlPattern);

  if (!/^[a-z]{2,8}$/.test(languageCode)) {
    throw new Error('Language code must be 2–8 lowercase letters (e.g. ml, fr, id, tr).');
  }
  if (!languageName) throw new Error('Language name is required.');
  if (!translator) throw new Error('Translator or source label is required.');
  if (!normalized) {
    throw new Error(
      'Please enter a valid http:// or https:// base URL and filename pattern containing {surah3} or {surah}.'
    );
  }

  const cfg = await readStaticConfig();
  const dup = cfg.customTranslations.find(
    (t) =>
      t.languageCode === languageCode &&
      t.mode === mode &&
      t.baseUrl.toLowerCase() === normalized.baseUrl.toLowerCase()
  );
  if (dup) {
    throw new Error(
      `A ${mode} translation source already exists for "${dup.languageName}" (${dup.baseUrl}).`
    );
  }

  const slug =
    translator
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || String(Date.now());
  const translation: TranslationEdition = {
    id: `tr-${languageCode}-${slug}-${Math.floor(100 + Math.random() * 900)}`,
    languageCode,
    languageName,
    nativeName,
    mode,
    translator,
    reciterName,
    baseUrl: normalized.baseUrl,
    urlPattern: normalized.urlPattern,
    isCustom: true,
    createdAt: new Date().toISOString(),
  };

  cfg.customTranslations.push(translation);
  saveStaticConfig(cfg);
  return { translation };
}

export async function staticDeleteTranslation(
  translationId: string
): Promise<{ removedId: string }> {
  const cfg = await readStaticConfig();
  cfg.customTranslations = cfg.customTranslations.filter((t) => t.id !== translationId);
  saveStaticConfig(cfg);
  return { removedId: translationId };
}

export async function buildExportConfigJson(): Promise<string> {
  const cfg = await readStaticConfig();
  const cleanCustom = cfg.customCdnReciters.map(({ id, name, nameAr, riwayah, baseUrl }) => ({
    id,
    name,
    nameAr: nameAr || '',
    riwayah: riwayah || "Hafs 'an Asim",
    baseUrl,
  }));
  const cleanTranslations = cfg.customTranslations.map(
    ({
      id,
      languageCode,
      languageName,
      nativeName,
      mode,
      translator,
      reciterName,
      baseUrl,
      urlPattern,
    }) => ({
      id,
      languageCode,
      languageName,
      nativeName,
      mode,
      translator,
      reciterName: reciterName || '',
      baseUrl,
      urlPattern: urlPattern || '{surah3}.mp3',
    })
  );
  return JSON.stringify(
    {
      defaultReciterId: cfg.defaultReciterId,
      coverImageUrl: cfg.coverImageUrl,
      customCdnReciters: cleanCustom,
      customTranslations: cleanTranslations,
    },
    null,
    2
  );
}
