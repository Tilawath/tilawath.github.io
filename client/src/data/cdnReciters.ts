import { Reciter } from '../types';

export const ALL_SURAHS = Array.from({ length: 114 }, (_, i) => i + 1);

export const BUILT_IN_CDN_RECITERS: Reciter[] = [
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
