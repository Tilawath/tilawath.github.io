import { Reciter, RecitersResponse, TranslationEdition } from '../types';
import {
  getStaticRecitersResponse,
  isStaticMode,
  staticAddCdnReciter,
  staticAddTranslation,
  staticDeleteCdnReciter,
  staticDeleteTranslation,
  staticLogin,
  staticResetCoverImage,
  staticSetDefaultReciter,
  staticUploadCoverImage,
  staticVerify,
} from './staticStore';

export const ADMIN_TOKEN_KEY = 'quran_admin_session_token';

export function getStoredAdminToken(): string {
  return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function setStoredAdminToken(token: string): void {
  if (token) {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  }
}

async function parseJsonOrThrow(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      data?: unknown;
    };
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function authHeaders(token: string, json = true): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (json) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export async function adminLogin(
  username: string,
  password: string
): Promise<{ token: string; username: string; expiresAt: string }> {
  if (await isStaticMode()) {
    return staticLogin(username, password);
  }
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonOrThrow(res);
}

export async function adminVerify(token: string): Promise<boolean> {
  if (!token) return false;
  if (await isStaticMode()) {
    return staticVerify(token);
  }
  try {
    const res = await fetch('/api/admin/verify', {
      headers: authHeaders(token, false),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchAdminReciters(token: string): Promise<RecitersResponse> {
  if (await isStaticMode()) {
    if (!staticVerify(token)) {
      const err = new Error('Unauthorized') as Error & { status?: number };
      err.status = 401;
      throw err;
    }
    return getStaticRecitersResponse();
  }
  const res = await fetch('/api/admin/reciters', {
    headers: authHeaders(token, false),
  });
  return parseJsonOrThrow(res);
}

export async function setDefaultReciter(
  token: string,
  reciterId: string
): Promise<{ defaultReciterId: string }> {
  if (await isStaticMode()) {
    return staticSetDefaultReciter(reciterId);
  }
  const res = await fetch('/api/admin/default-reciter', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ reciterId }),
  });
  return parseJsonOrThrow(res);
}

export async function addCdnReciter(
  token: string,
  payload: {
    name: string;
    nameAr?: string;
    baseUrl: string;
    setAsDefault?: boolean;
  }
): Promise<{ reciter: Reciter; defaultReciterId: string }> {
  if (await isStaticMode()) {
    return staticAddCdnReciter(payload);
  }
  const res = await fetch('/api/admin/cdn-reciters', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function deleteCdnReciter(
  token: string,
  reciterId: string
): Promise<{ removedId: string; defaultReciterId: string }> {
  if (await isStaticMode()) {
    return staticDeleteCdnReciter(reciterId);
  }
  const res = await fetch(`/api/admin/cdn-reciters/${encodeURIComponent(reciterId)}`, {
    method: 'DELETE',
    headers: authHeaders(token, false),
  });
  return parseJsonOrThrow(res);
}

export async function addTranslationSource(
  token: string,
  payload: {
    languageCode: string;
    languageName: string;
    nativeName?: string;
    mode: 'bilingual' | 'translation';
    translator: string;
    reciterName?: string;
    baseUrl: string;
    urlPattern?: string;
  }
): Promise<{ translation: TranslationEdition }> {
  if (await isStaticMode()) {
    return staticAddTranslation(payload);
  }
  const res = await fetch('/api/admin/translations', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function deleteTranslationSource(
  token: string,
  translationId: string
): Promise<{ removedId: string }> {
  if (await isStaticMode()) {
    return staticDeleteTranslation(translationId);
  }
  const res = await fetch(`/api/admin/translations/${encodeURIComponent(translationId)}`, {
    method: 'DELETE',
    headers: authHeaders(token, false),
  });
  return parseJsonOrThrow(res);
}

export async function uploadCoverImage(
  token: string,
  file: File
): Promise<{ coverImageUrl: string }> {
  if (await isStaticMode()) {
    return staticUploadCoverImage(file);
  }
  const formData = new FormData();
  formData.append('image', file);
  const res = await fetch('/api/admin/cover-image', {
    method: 'POST',
    headers: authHeaders(token, false),
    body: formData,
  });
  return parseJsonOrThrow(res);
}

export async function resetCoverImage(token: string): Promise<{ coverImageUrl: null }> {
  if (await isStaticMode()) {
    return staticResetCoverImage();
  }
  const res = await fetch('/api/admin/cover-image', {
    method: 'DELETE',
    headers: authHeaders(token, false),
  });
  return parseJsonOrThrow(res);
}

export async function createReciter(
  token: string,
  payload: {
    name: string;
    nameAr?: string;
    riwayah?: string;
    mergeExisting?: boolean;
    setAsDefault?: boolean;
  }
): Promise<{ reciter: Reciter; defaultReciterId: string }> {
  const res = await fetch('/api/admin/reciters', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function renameReciter(
  token: string,
  reciterId: string,
  payload: { name: string; nameAr?: string; riwayah?: string }
): Promise<{ reciter: Reciter }> {
  const res = await fetch(`/api/admin/reciters/${encodeURIComponent(reciterId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function deleteReciter(
  token: string,
  reciterId: string
): Promise<{ removedId: string; defaultReciterId: string }> {
  const res = await fetch(`/api/admin/reciters/${encodeURIComponent(reciterId)}`, {
    method: 'DELETE',
    headers: authHeaders(token, false),
  });
  return parseJsonOrThrow(res);
}

export async function deleteReciterTrack(
  token: string,
  reciterId: string,
  surahNumber: number
): Promise<{ reciter: Reciter }> {
  const res = await fetch(
    `/api/admin/reciters/${encodeURIComponent(reciterId)}/tracks/${surahNumber}`,
    {
      method: 'DELETE',
      headers: authHeaders(token, false),
    }
  );
  return parseJsonOrThrow(res);
}

export function uploadTrackWithProgress(
  token: string,
  reciterId: string,
  surahNumber: number,
  file: File,
  onProgress: (loadedBytes: number, totalBytes: number) => void
): Promise<{ surahNumber: number; reciter: Reciter }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(
      'POST',
      `/api/admin/reciters/${encodeURIComponent(reciterId)}/tracks/${surahNumber}`
    );
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(event.loaded, event.total);
      } else {
        onProgress(0, file.size);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(file.size, file.size);
          resolve(parsed);
        } else {
          reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during file upload.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));

    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });
}
