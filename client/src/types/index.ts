export type RevelationType = 'Makki' | 'Madani';

export type AudioMode = 'arabic' | 'bilingual' | 'translation';

export interface Surah {
  number: number;
  nameEn: string;
  nameAr: string;
  meaningEn: string;
  ayahCount: number;
  revelationType: RevelationType;
}

export interface Reciter {
  id: string;
  name: string;
  nameAr?: string;
  riwayah?: string;
  folderName?: string;
  source: 'cdn' | 'local';
  isCustomCdn?: boolean;
  baseUrl: string;
  availableSurahs: number[];
  trackSizes?: Record<string, number>;
  createdAt?: string;
  updatedAt?: string;
}

export interface TranslationEdition {
  id: string;
  languageCode: string;
  languageName: string;
  nativeName: string;
  mode: 'bilingual' | 'translation';
  translator: string;
  reciterName?: string;
  baseUrl: string;
  urlPattern?: string;
  surahFiles?: string[];
  isBuiltIn?: boolean;
  isCustom?: boolean;
  createdAt?: string;
}

export interface RecitersResponse {
  defaultReciterId: string;
  coverImageUrl?: string | null;
  reciters: Reciter[];
  customTranslations?: TranslationEdition[];
}

export type RepeatMode = 'off' | '1x' | '2x' | 'infinity';

export interface AccentSwatch {
  id: string;
  label: string;
  hex: string;
}

export interface FolderMappingItem {
  id: string;
  file: File;
  relativePath: string;
  originalName: string;
  size: number;
  surahNumber: number | null;
  status: 'ready' | 'duplicate' | 'unmapped' | 'uploading' | 'uploaded' | 'error';
  selected: boolean;
  progress: number;
  errorMessage?: string;
}
