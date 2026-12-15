import { useCallback, useEffect, useState } from 'react';
import { BUILT_IN_CDN_RECITERS } from '../data/cdnReciters';
import { BUILT_IN_TRANSLATIONS } from '../data/builtInTranslations';
import { Reciter, RecitersResponse, TranslationEdition } from '../types';
import { mergeTranslationEditions } from '../utils/audioUrl';
import { getStaticRecitersResponse, isStaticMode } from '../utils/staticStore';

export function useReciters() {
  const [reciters, setReciters] = useState<Reciter[]>(BUILT_IN_CDN_RECITERS);
  const [translations, setTranslations] = useState<TranslationEdition[]>(BUILT_IN_TRANSLATIONS);
  const [defaultReciterId, setDefaultReciterId] = useState<string>('saad-al-ghamdi');
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshReciters = useCallback(async () => {
    try {
      const staticOnly = await isStaticMode();
      let data: RecitersResponse;

      if (staticOnly) {
        data = await getStaticRecitersResponse();
      } else {
        const res = await fetch('/api/reciters');
        if (!res.ok) throw new Error('Failed to load reciters');
        data = await res.json();
      }

      if (Array.isArray(data.reciters) && data.reciters.length > 0) {
        setReciters(data.reciters);
        setDefaultReciterId(data.defaultReciterId || 'saad-al-ghamdi');
      }
      setTranslations(mergeTranslationEditions(data.customTranslations));
      setCoverImageUrl(data.coverImageUrl || null);
    } catch {
      try {
        const fallback = await getStaticRecitersResponse();
        setReciters(fallback.reciters);
        setDefaultReciterId(fallback.defaultReciterId);
        setTranslations(mergeTranslationEditions(fallback.customTranslations));
        setCoverImageUrl(fallback.coverImageUrl || null);
      } catch {
        // Keep BUILT_IN fallbacks
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshReciters();
  }, [refreshReciters]);

  return {
    reciters,
    translations,
    defaultReciterId,
    coverImageUrl,
    loading,
    refreshReciters,
  };
}
