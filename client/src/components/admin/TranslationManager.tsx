import React, { useMemo, useState } from 'react';
import { Globe, Loader2, Plus, Trash2, X } from 'lucide-react';
import { TranslationEdition } from '../../types';
import { addTranslationSource, deleteTranslationSource } from '../../utils/adminApi';

interface TranslationManagerProps {
  token: string;
  translations: TranslationEdition[];
  onRefresh: () => Promise<void> | void;
}

export const TranslationManager: React.FC<TranslationManagerProps> = ({
  token,
  translations,
  onRefresh,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [languageCode, setLanguageCode] = useState('');
  const [languageName, setLanguageName] = useState('');
  const [nativeName, setNativeName] = useState('');
  const [mode, setMode] = useState<'bilingual' | 'translation'>('translation');
  const [translator, setTranslator] = useState('');
  const [reciterName, setReciterName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [urlPattern, setUrlPattern] = useState('{surah3}.mp3');
  const [submitting, setSubmitting] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const previewUrl = useMemo(() => {
    const clean = baseUrl
      .trim()
      .replace(/\/([^/]*\{surah3?\}[^/]*\.mp3)$/i, '')
      .replace(/\/\{001-114\}\.mp3$/i, '')
      .replace(/\/\d{1,3}\.mp3$/i, '')
      .replace(/\/+$/, '');
    if (!clean) return '';
    const pat = (urlPattern.trim() || '{surah3}.mp3')
      .replace(/\{surah3\}/g, '001')
      .replace(/\{surah\}/g, '1');
    return `${clean}/${pat}`;
  }, [baseUrl, urlPattern]);

  const handleAddTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!languageCode.trim() || !languageName.trim() || !translator.trim() || !baseUrl.trim()) {
      setErrorMsg('Please complete Language Code, Language Name, Translator, and Base URL.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await addTranslationSource(token, {
        languageCode: languageCode.trim().toLowerCase(),
        languageName: languageName.trim(),
        nativeName: nativeName.trim() || languageName.trim(),
        mode,
        translator: translator.trim(),
        reciterName: reciterName.trim(),
        baseUrl: baseUrl.trim(),
        urlPattern: urlPattern.trim() || '{surah3}.mp3',
      });
      setLanguageCode('');
      setLanguageName('');
      setNativeName('');
      setMode('translation');
      setTranslator('');
      setReciterName('');
      setBaseUrl('');
      setUrlPattern('{surah3}.mp3');
      setShowAddForm(false);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add translation source.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTranslation = async (translationId: string) => {
    setErrorMsg(null);
    setBusyMessage('Removing translation source...');
    try {
      await deleteTranslationSource(token, translationId);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove translation source.');
    } finally {
      setBusyMessage(null);
    }
  };

  return (
    <section className="rounded-3xl glass-surah-box p-5 sm:p-7">
      {errorMsg && (
        <div className="mb-4 rounded-2xl bg-red-50/90 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {busyMessage && (
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/80 border border-[#141414]/10 px-4 py-1.5 text-xs font-medium">
          <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-color)' }} />
          <span>{busyMessage}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#141414]/50">
            Multi-Language Audio
          </p>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight mt-0.5">
            Translation Audio Sources ({translations.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setShowAddForm((prev) => !prev);
          }}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-95 transition-opacity"
          style={{ backgroundColor: 'var(--accent-color)' }}
        >
          {showAddForm ? (
            <>
              <X className="w-3.5 h-3.5" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              <span>Add Language</span>
            </>
          )}
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddTranslation}
          className="mb-5 rounded-2xl bg-white/80 border border-[#141414]/[0.1] p-4 sm:p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                Code
              </label>
              <input
                type="text"
                value={languageCode}
                onChange={(e) => setLanguageCode(e.target.value.toLowerCase())}
                placeholder="fr"
                maxLength={8}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm font-mono focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                Language Name
              </label>
              <input
                type="text"
                value={languageName}
                onChange={(e) => setLanguageName(e.target.value)}
                placeholder="French"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                Native Label (Optional)
              </label>
              <input
                type="text"
                value={nativeName}
                onChange={(e) => setNativeName(e.target.value)}
                placeholder="Français"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                Audio Stream Type
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-[#141414]/[0.04] p-1 rounded-xl border border-[#141414]/10">
                <button
                  type="button"
                  onClick={() => setMode('bilingual')}
                  className={`py-2 px-2 rounded-lg text-xs font-medium transition-all ${
                    mode === 'bilingual' ? 'bg-white shadow-sm text-[#141414]' : 'text-[#141414]/60'
                  }`}
                >
                  Arabic + Trans.
                </button>
                <button
                  type="button"
                  onClick={() => setMode('translation')}
                  className={`py-2 px-2 rounded-lg text-xs font-medium transition-all ${
                    mode === 'translation'
                      ? 'bg-white shadow-sm text-[#141414]'
                      : 'text-[#141414]/60'
                  }`}
                >
                  Translation Only
                </button>
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                Translator / Edition
              </label>
              <input
                type="text"
                value={translator}
                onChange={(e) => setTranslator(e.target.value)}
                placeholder="e.g. Rashid Maash"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>

            <div className="md:col-span-5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                Stream Base URL
              </label>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://archive.org/download/french-quran"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm font-mono focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                File Pattern
              </label>
              <input
                type="text"
                value={urlPattern}
                onChange={(e) => setUrlPattern(e.target.value)}
                placeholder="{surah3}.mp3"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm font-mono focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>

            {mode === 'bilingual' && (
              <div className="md:col-span-6">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                  Arabic Reciter Name (Optional)
                </label>
                <input
                  type="text"
                  value={reciterName}
                  onChange={(e) => setReciterName(e.target.value)}
                  placeholder="e.g. Saad Al Ghamdi & French Reader"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>
            )}
          </div>

          {previewUrl && (
            <p className="text-[11px] font-mono text-[#141414]/60 break-all">
              Surah 01 resolves to: <span className="text-[#141414]">{previewUrl}</span>
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-white border border-[#141414]/12 text-[#141414]/70 hover:text-[#141414]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
              style={{ backgroundColor: 'var(--accent-color)' }}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Language Source</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {translations.map((item) => {
          const isCustom = Boolean(item.isCustom);
          return (
            <div
              key={item.id}
              className="rounded-2xl bg-white/70 border border-[#141414]/[0.08] p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{ backgroundColor: 'var(--accent-color)' }}
                    >
                      {item.languageCode}
                    </span>
                    <span className="font-semibold text-sm text-[#141414]">
                      {item.languageName}
                    </span>
                    {item.nativeName && item.nativeName !== item.languageName && (
                      <span className="text-xs text-[#141414]/65">{item.nativeName}</span>
                    )}
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#141414]/[0.06] text-[#141414]/65">
                      {item.mode === 'bilingual' ? 'Arabic + Trans.' : 'Translation Only'}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#141414]/75 mt-1.5 truncate">
                    {item.reciterName || item.translator}
                  </p>
                  <p className="text-[11px] font-mono text-[#141414]/45 mt-1 break-all line-clamp-1">
                    {item.baseUrl}/
                    {item.surahFiles ? `[114 mapped tracks]` : item.urlPattern || '{surah3}.mp3'}
                  </p>
                </div>

                {isCustom ? (
                  confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDeleteTranslation(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded-lg bg-white border border-[#141414]/15 text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      title={`Remove ${item.languageName}`}
                      aria-label={`Remove ${item.languageName}`}
                      className="p-2 rounded-xl bg-white border border-[#141414]/12 text-[#141414]/60 hover:text-red-600 hover:border-red-200 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-1 rounded-full bg-[#141414]/[0.05] text-[#141414]/55 shrink-0">
                    <Globe className="w-3 h-3" />
                    Built-in
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
