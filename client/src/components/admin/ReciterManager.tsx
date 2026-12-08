import React, { useMemo, useState } from 'react';
import { Star, Radio, Loader2, Plus, Trash2, X } from 'lucide-react';
import { Reciter } from '../../types';
import { addCdnReciter, deleteCdnReciter, setDefaultReciter } from '../../utils/adminApi';

interface ReciterManagerProps {
  token: string;
  reciters: Reciter[];
  defaultReciterId: string;
  onRefresh: () => Promise<void> | void;
}

export const ReciterManager: React.FC<ReciterManagerProps> = ({
  token,
  reciters,
  defaultReciterId,
  onRefresh,
}) => {
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNameAr, setNewNameAr] = useState('');
  const [newBaseUrl, setNewBaseUrl] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const cdnReciters = useMemo(
    () => reciters.filter((r) => r.source === 'cdn'),
    [reciters]
  );

  const previewCleanUrl = useMemo(() => {
    const trimmed = newBaseUrl.trim();
    if (!trimmed) return '';
    return trimmed
      .replace(/\/\{001-114\}\.mp3$/i, '')
      .replace(/\/\d{1,3}\.mp3$/i, '')
      .replace(/\/+$/, '');
  }, [newBaseUrl]);

  const handleSetDefault = async (reciterId: string) => {
    setErrorMsg(null);
    setBusyMessage('Updating site default reciter...');
    try {
      await setDefaultReciter(token, reciterId);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update default reciter.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleAddCdnReciter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newBaseUrl.trim()) {
      setErrorMsg('Please enter both the reciter name and CDN stream base URL.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await addCdnReciter(token, {
        name: newName.trim(),
        nameAr: newNameAr.trim(),
        baseUrl: newBaseUrl.trim(),
        setAsDefault,
      });
      setNewName('');
      setNewNameAr('');
      setNewBaseUrl('');
      setSetAsDefault(false);
      setShowAddForm(false);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add CDN reciter.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCdnReciter = async (reciterId: string) => {
    setErrorMsg(null);
    setBusyMessage('Removing CDN reciter...');
    try {
      await deleteCdnReciter(token, reciterId);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to remove CDN reciter.');
    } finally {
      setBusyMessage(null);
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-2xl bg-red-50/90 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {busyMessage && (
        <div className="inline-flex items-center gap-2 rounded-full bg-white/80 border border-[#141414]/10 px-4 py-1.5 text-xs font-medium">
          <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent-color)' }} />
          <span>{busyMessage}</span>
        </div>
      )}

      {/* Built-in Streaming Sources — CDN Reciters */}
      <section className="rounded-3xl glass-surah-box p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#141414]/50">
              Built-in Streaming Sources
            </p>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight mt-0.5">
              CDN Reciters ({cdnReciters.length})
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
                <span>Add CDN Reciter</span>
              </>
            )}
          </button>
        </div>

        {/* Inline Add CDN Reciter Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddCdnReciter}
            className="mb-5 rounded-2xl bg-white/80 border border-[#141414]/[0.1] p-4 sm:p-5 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                  Reciter Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Yasser Al-Dosari"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                  Arabic Name (Optional)
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={newNameAr}
                  onChange={(e) => setNewNameAr(e.target.value)}
                  placeholder="ياسر الدوسري"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm font-arabic focus:outline-none focus:border-[var(--accent-color)]"
                />
              </div>

              <div className="md:col-span-5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                  CDN Base URL
                </label>
                <input
                  type="url"
                  value={newBaseUrl}
                  onChange={(e) => setNewBaseUrl(e.target.value)}
                  placeholder="https://server11.mp3quran.net/yasser"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#141414]/12 text-sm font-mono focus:outline-none focus:border-[var(--accent-color)]"
                />
                {previewCleanUrl && (
                  <p className="mt-1 text-[11px] font-mono text-[#141414]/55 truncate">
                    Stream path: {previewCleanUrl}/{'{001-114}'}.mp3
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141414]/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={setAsDefault}
                  onChange={(e) => setSetAsDefault(e.target.checked)}
                  className="rounded accent-[var(--accent-color)]"
                />
                <span>Set as site default reciter</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-[#141414]/[0.06] hover:bg-[#141414]/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-sm disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent-color)' }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Save CDN Reciter</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* CDN Reciter Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {cdnReciters.map((reciter) => {
            const isDefault = reciter.id === defaultReciterId;
            return (
              <div
                key={reciter.id}
                className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white/70 border border-[#141414]/[0.08]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Radio className="w-3.5 h-3.5 text-[#141414]/45 shrink-0" />
                    <span className="font-semibold text-sm truncate">{reciter.name}</span>
                    {reciter.nameAr && (
                      <span className="font-arabic text-sm text-[#141414]/70">
                        {reciter.nameAr}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-[#141414]/50 truncate mt-1">
                    {reciter.baseUrl}/{'{001-114}'}.mp3
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isDefault ? (
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white"
                      style={{ backgroundColor: 'var(--accent-color)' }}
                    >
                      <Star className="w-3 h-3 fill-white" /> Default
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(reciter.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-[#141414]/12 hover:bg-[#141414]/[0.03]"
                    >
                      Set Default
                    </button>
                  )}

                  {reciter.isCustomCdn && (
                    confirmDeleteId === reciter.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteCdnReciter(reciter.id)}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-red-600 text-white hover:bg-red-700"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-xl text-[11px] bg-[#141414]/10"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(reciter.id)}
                        aria-label={`Remove ${reciter.name}`}
                        title="Remove added CDN reciter"
                        className="p-1.5 rounded-xl text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
