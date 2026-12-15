import { AccentSwatch } from '../types';

export const DEFAULT_ACCENT_COLOR = '#0F5132';

export const ACCENT_SWATCHES: AccentSwatch[] = [
  { id: 'emerald', label: 'Emerald Green', hex: '#0F5132' },
  { id: 'gold', label: 'Royal Gold', hex: '#C5A059' },
  { id: 'periwinkle', label: 'Periwinkle Blue', hex: '#7C83FD' },
  { id: 'teal', label: 'Teal Slate', hex: '#1E6F7A' },
  { id: 'terracotta', label: 'Warm Terracotta', hex: '#D96B43' },
  { id: 'rose', label: 'Deep Rose', hex: '#C24B6B' },
];

export const ACCENT_STORAGE_KEY = 'quran_player_accent_color';
export const RECITER_STORAGE_KEY = 'quran_player_selected_reciter';
export const SURAH_STORAGE_KEY = 'quran_player_selected_surah';
export const AUDIO_MODE_STORAGE_KEY = 'quran_player_audio_mode';
export const TRANSLATION_LANG_STORAGE_KEY = 'quran_player_translation_lang';
