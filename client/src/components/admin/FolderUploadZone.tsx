import React, { useMemo, useRef, useState } from 'react';
import {
  FolderUp,
  Upload,
  CheckCircle2,
  AlertCircle,
  X,
  FileAudio,
  Loader2,
} from 'lucide-react';
import { SURAHS, getSurahByNumber } from '../../data/surahs';
import { FolderMappingItem, Reciter } from '../../types';
import {
  formatBytes,
  padSurah3,
  parseSurahNumberFromFilename,
} from '../../utils/formatTime';
import { createReciter, uploadTrackWithProgress } from '../../utils/adminApi';

interface FolderUploadZoneProps {
  token: string;
  existingReciters: Reciter[];
  onUploadComplete: () => Promise<void> | void;
}

interface DroppedEntryResult {
  folderName: string;
  files: { file: File; relativePath: string }[];
}

async function readDirectoryEntry(
  dirEntry: FileSystemDirectoryEntry,
  prefix = ''
): Promise<{ file: File; relativePath: string }[]> {
  const reader = dirEntry.createReader();
  const collected: { file: File; relativePath: string }[] = [];

  const readBatch = (): Promise<FileSystemEntry[]> =>
    new Promise((resolve, reject) => reader.readEntries(resolve, reject));

  let entries: FileSystemEntry[] = [];
  let batch = await readBatch();
  while (batch.length > 0) {
    entries = entries.concat(batch);
    batch = await readBatch();
  }

  for (const entry of entries) {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) =>
        (entry as FileSystemFileEntry).file(resolve, reject)
      );
      collected.push({
        file,
        relativePath: prefix ? `${prefix}/${file.name}` : file.name,
      });
    } else if (entry.isDirectory) {
      const nested = await readDirectoryEntry(
        entry as FileSystemDirectoryEntry,
        prefix ? `${prefix}/${entry.name}` : entry.name
      );
      collected.push(...nested);
    }
  }
  return collected;
}

async function extractDroppedItems(dataTransfer: DataTransfer): Promise<DroppedEntryResult> {
  const items = Array.from(dataTransfer.items || []);
  const files: { file: File; relativePath: string }[] = [];
  let folderName = '';

  const entries = items
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => Boolean(entry));

  if (entries.length > 0) {
    for (const entry of entries) {
      if (entry.isDirectory) {
        if (!folderName) folderName = entry.name;
        const dirFiles = await readDirectoryEntry(
          entry as FileSystemDirectoryEntry,
          entry.name
        );
        files.push(...dirFiles);
      } else if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) =>
          (entry as FileSystemFileEntry).file(resolve, reject)
        );
        files.push({ file, relativePath: file.name });
      }
    }
    return { folderName, files };
  }

  const fallbackFiles = Array.from(dataTransfer.files || []).map((file) => ({
    file,
    relativePath: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
  }));

  if (fallbackFiles[0]?.relativePath.includes('/')) {
    folderName = fallbackFiles[0].relativePath.split('/')[0];
  }

  return { folderName, files: fallbackFiles };
}

function buildMappingItems(
  inputFiles: { file: File; relativePath: string }[]
): FolderMappingItem[] {
  const mp3Files = inputFiles.filter(({ file }) =>
    file.name.toLowerCase().endsWith('.mp3')
  );

  const seenSurahs = new Set<number>();

  const mapped: FolderMappingItem[] = mp3Files.map(({ file, relativePath }, index) => {
    const surahNumber = parseSurahNumberFromFilename(file.name);
    let status: FolderMappingItem['status'] = 'ready';
    let selected = true;

    if (!surahNumber) {
      status = 'unmapped';
      selected = false;
    } else if (seenSurahs.has(surahNumber)) {
      status = 'duplicate';
      selected = false;
    } else {
      seenSurahs.add(surahNumber);
    }

    return {
      id: `${relativePath}-${index}-${file.size}`,
      file,
      relativePath,
      originalName: file.name,
      size: file.size,
      surahNumber,
      status,
      selected,
      progress: 0,
    };
  });

  mapped.sort((a, b) => {
    if (a.surahNumber && b.surahNumber) return a.surahNumber - b.surahNumber;
    if (a.surahNumber) return -1;
    if (b.surahNumber) return 1;
    return a.originalName.localeCompare(b.originalName);
  });

  return mapped;
}

export const FolderUploadZone: React.FC<FolderUploadZoneProps> = ({
  token,
  existingReciters,
  onUploadComplete,
}) => {
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [reciterName, setReciterName] = useState('');
  const [reciterNameAr, setReciterNameAr] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(false);
  const [mergeIfExists, setMergeIfExists] = useState(true);
  const [items, setItems] = useState<FolderMappingItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const loadSelectedFiles = (
    folderHint: string,
    rawFiles: { file: File; relativePath: string }[]
  ) => {
    setUploadError(null);
    setUploadSuccess(null);

    const mapped = buildMappingItems(rawFiles);
    if (mapped.length === 0) {
      setUploadError('No .mp3 files were found inside the selected folder.');
      return;
    }

    if (folderHint) {
      setReciterName(folderHint);
    }
    setItems(mapped);
  };

  const handleFolderPickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    const firstRel =
      (fileList[0] as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const extractedFolder = firstRel.includes('/') ? firstRel.split('/')[0] : '';

    loadSelectedFiles(
      extractedFolder,
      fileList.map((file) => ({
        file,
        relativePath:
          (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
      }))
    );

    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (isUploading) return;

    try {
      const { folderName, files } = await extractDroppedItems(e.dataTransfer);
      loadSelectedFiles(folderName, files);
    } catch {
      setUploadError('Could not read the dropped folder. Please use the Select Folder button.');
    }
  };

  const recomputeStatuses = (list: FolderMappingItem[]): FolderMappingItem[] => {
    const claimed = new Set<number>();
    return list.map((item) => {
      if (item.status === 'uploaded' || item.status === 'uploading') return item;
      if (!item.surahNumber) {
        return { ...item, status: 'unmapped', selected: false };
      }
      if (item.selected) {
        if (claimed.has(item.surahNumber)) {
          return { ...item, status: 'duplicate', selected: false };
        }
        claimed.add(item.surahNumber);
      }
      return { ...item, status: 'ready' };
    });
  };

  const handleChangeMapping = (id: string, nextSurahNum: number | null) => {
    setItems((prev) =>
      recomputeStatuses(
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                surahNumber: nextSurahNum,
                selected: nextSurahNum !== null,
                status: nextSurahNum !== null ? 'ready' : 'unmapped',
              }
            : item
        )
      )
    );
  };

  const handleToggleSelect = (id: string) => {
    setItems((prev) =>
      recomputeStatuses(
        prev.map((item) =>
          item.id === id && item.surahNumber !== null
            ? { ...item, selected: !item.selected }
            : item
        )
      )
    );
  };

  const selectedItems = useMemo(
    () => items.filter((item) => item.selected && item.surahNumber !== null),
    [items]
  );

  const duplicateMatch = useMemo(() => {
    const clean = reciterName.trim().toLowerCase();
    if (!clean) return null;
    return existingReciters.find(
      (r) => r.source === 'local' && r.name.trim().toLowerCase() === clean
    );
  }, [existingReciters, reciterName]);

  const progressStats = useMemo(() => {
    const totalBytes = selectedItems.reduce((acc, item) => acc + item.size, 0);
    const loadedBytes = selectedItems.reduce(
      (acc, item) => acc + Math.round((item.progress / 100) * item.size),
      0
    );
    const uploadedCount = selectedItems.filter((i) => i.status === 'uploaded').length;
    const percent = totalBytes > 0 ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100)) : 0;
    return { totalBytes, loadedBytes, uploadedCount, totalCount: selectedItems.length, percent };
  }, [selectedItems]);

  const handleStartUpload = async () => {
    const trimmedName = reciterName.trim();
    if (!trimmedName) {
      setUploadError('Please provide a Reciter Name before uploading.');
      return;
    }
    if (selectedItems.length === 0) {
      setUploadError('Select at least one mapped .mp3 file to upload.');
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const { reciter } = await createReciter(token, {
        name: trimmedName,
        nameAr: reciterNameAr.trim(),
        mergeExisting: mergeIfExists,
        setAsDefault,
      });

      const queue = [...selectedItems];
      const concurrency = 3;
      let failedCount = 0;

      const worker = async () => {
        while (queue.length > 0) {
          const current = queue.shift();
          if (!current || !current.surahNumber) continue;

          setItems((prev) =>
            prev.map((it) =>
              it.id === current.id ? { ...it, status: 'uploading', progress: 0 } : it
            )
          );

          try {
            await uploadTrackWithProgress(
              token,
              reciter.id,
              current.surahNumber,
              current.file,
              (loaded, total) => {
                const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
                setItems((prev) =>
                  prev.map((it) => (it.id === current.id ? { ...it, progress: pct } : it))
                );
              }
            );

            setItems((prev) =>
              prev.map((it) =>
                it.id === current.id ? { ...it, status: 'uploaded', progress: 100 } : it
              )
            );
          } catch (err) {
            failedCount++;
            setItems((prev) =>
              prev.map((it) =>
                it.id === current.id
                  ? {
                      ...it,
                      status: 'error',
                      errorMessage: err instanceof Error ? err.message : 'Upload failed',
                    }
                  : it
              )
            );
          }
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(concurrency, queue.length) }, () => worker())
      );

      await onUploadComplete();

      if (failedCount === 0) {
        setUploadSuccess(
          `Uploaded ${selectedItems.length} Surah ${
            selectedItems.length === 1 ? 'track' : 'tracks'
          } into "${reciter.name}" (/uploads/reciters/${reciter.folderName}/).`
        );
      } else {
        setUploadError(
          `Finished with ${failedCount} failed file(s). You can inspect errors below.`
        );
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to create reciter folder.');
    } finally {
      setIsUploading(false);
    }
  };

  const resetQueue = () => {
    if (isUploading) return;
    setItems([]);
    setReciterName('');
    setReciterNameAr('');
    setUploadError(null);
    setUploadSuccess(null);
  };

  const mappedCount = items.filter((i) => i.surahNumber !== null).length;
  const unmappedCount = items.filter((i) => i.surahNumber === null).length;

  return (
    <section className="rounded-3xl glass-player-card p-5 sm:p-7">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#141414]/50">
            Primary Workflow
          </p>
          <h2 className="text-xl font-bold tracking-tight mt-0.5">
            Upload Reciter Folder
          </h2>
          <p className="text-xs sm:text-sm text-[#141414]/65 mt-1">
            Drop an entire folder of Surah <code className="font-mono">.mp3</code> files. The folder name becomes the Reciter Name and filenames (e.g. <code className="font-mono">001.mp3</code>, <code className="font-mono">036-Yasin.mp3</code>) map automatically.
          </p>
        </div>

        {items.length > 0 && !isUploading && (
          <button
            type="button"
            onClick={resetQueue}
            className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white/75 hover:bg-white border border-[#141414]/10 text-[#141414]/75"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear Preview</span>
          </button>
        )}
      </div>

      {/* Drag-and-Drop Zone + Folder Picker */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isUploading) setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
        onClick={() => !isUploading && folderInputRef.current?.click()}
        className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center cursor-pointer transition-all ${
          isDraggingOver
            ? 'border-[var(--accent-color)] bg-white/85 scale-[1.005]'
            : 'border-[#141414]/18 bg-white/45 hover:bg-white/65'
        } ${isUploading ? 'opacity-60 pointer-events-none' : ''}`}
      >
        <input
          ref={folderInputRef}
          type="file"
          multiple
          accept=".mp3,audio/mpeg"
          onChange={handleFolderPickerChange}
          className="hidden"
          {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        />

        <div
          className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center text-white shadow-sm mb-3"
          style={{ backgroundColor: 'var(--accent-color)' }}
        >
          <FolderUp className="w-5 h-5" />
        </div>
        <p className="text-sm sm:text-base font-semibold text-[#141414]">
          Drag & drop a reciter folder here, or click to browse
        </p>
        <p className="text-xs text-[#141414]/55 mt-1">
          Supports up to 114 <code className="font-mono">.mp3</code> files per folder · Auto-detects leading Surah numbers <code className="font-mono">001</code>–<code className="font-mono">114</code>
        </p>
      </div>

      {/* Preview & Naming Controls */}
      {items.length > 0 && (
        <div className="mt-6 space-y-5">
          {/* Reciter Naming & Options */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-white/55 border border-[#141414]/[0.08] rounded-2xl p-4">
            <div className="md:col-span-5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                Reciter Name (from folder)
              </label>
              <input
                type="text"
                value={reciterName}
                disabled={isUploading}
                onChange={(e) => setReciterName(e.target.value)}
                placeholder="e.g. Sheikh Yasser Al-Dosari"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#141414]/12 text-sm font-medium focus:outline-none focus:border-[var(--accent-color)]"
              />
              {duplicateMatch && (
                <p className="text-[11px] text-amber-800 mt-1">
                  Matches existing reciter "{duplicateMatch.name}" ({duplicateMatch.availableSurahs.length} tracks).{' '}
                  {mergeIfExists ? 'New tracks will be added/updated.' : 'Rename to create a separate folder.'}
                </p>
              )}
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5">
                Arabic Name (Optional)
              </label>
              <input
                type="text"
                dir="rtl"
                value={reciterNameAr}
                disabled={isUploading}
                onChange={(e) => setReciterNameAr(e.target.value)}
                placeholder="مثال: ياسر الدوسري"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#141414]/12 text-sm font-arabic focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>

            <div className="md:col-span-3 flex flex-col justify-center gap-2 pt-2 md:pt-4">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141414]/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={setAsDefault}
                  disabled={isUploading}
                  onChange={(e) => setSetAsDefault(e.target.checked)}
                  className="rounded accent-[var(--accent-color)]"
                />
                <span>Set as site default</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141414]/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mergeIfExists}
                  disabled={isUploading}
                  onChange={(e) => setMergeIfExists(e.target.checked)}
                  className="rounded accent-[var(--accent-color)]"
                />
                <span>Merge if folder exists</span>
              </label>
            </div>
          </div>

          {/* Summary & Upload Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-white/75 border border-[#141414]/10 font-medium">
                {items.length} MP3s found
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
                {mappedCount} mapped
              </span>
              {unmappedCount > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-medium">
                  {unmappedCount} unmapped
                </span>
              )}
              <span className="text-[#141414]/55 font-mono">
                {formatBytes(progressStats.totalBytes)} selected
              </span>
            </div>

            <button
              type="button"
              disabled={isUploading || selectedItems.length === 0 || !reciterName.trim()}
              onClick={handleStartUpload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--accent-color)' }}
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    Uploading {progressStats.uploadedCount}/{progressStats.totalCount} ({progressStats.percent}%)
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Save & Upload ({selectedItems.length} Tracks)</span>
                </>
              )}
            </button>
          </div>

          {/* Real-Time Upload Progress Bar */}
          {(isUploading || progressStats.uploadedCount > 0) && (
            <div className="rounded-2xl bg-white/75 border border-[#141414]/10 p-4">
              <div className="flex items-center justify-between text-xs font-medium mb-2">
                <span>
                  {isUploading ? 'Uploading tracks to server...' : 'Upload Complete'}
                </span>
                <span className="font-mono tabular-nums">
                  {formatBytes(progressStats.loadedBytes)} / {formatBytes(progressStats.totalBytes)} ({progressStats.percent}%)
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#141414]/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${progressStats.percent}%`,
                    backgroundColor: 'var(--accent-color)',
                  }}
                />
              </div>
            </div>
          )}

          {uploadError && (
            <div className="flex items-center gap-2 text-xs sm:text-sm text-red-700 bg-red-50/90 border border-red-200 rounded-2xl px-4 py-3">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadSuccess && (
            <div className="flex items-center gap-2 text-xs sm:text-sm text-emerald-800 bg-emerald-50/90 border border-emerald-200 rounded-2xl px-4 py-3">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
          )}

          {/* Upload Preview Table */}
          <div className="rounded-2xl bg-white/65 border border-[#141414]/[0.08] overflow-hidden">
            <div className="max-h-80 overflow-y-auto editorial-scroll">
              <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
                <thead className="sticky top-0 bg-[#F7F5F0]/95 backdrop-blur-sm border-b border-[#141414]/[0.08] text-[11px] uppercase tracking-[0.1em] text-[#141414]/55">
                  <tr>
                    <th className="py-2.5 px-3 w-10">Use</th>
                    <th className="py-2.5 px-3">Original File</th>
                    <th className="py-2.5 px-3">Mapped Surah (1–114)</th>
                    <th className="py-2.5 px-3 hidden sm:table-cell">Target Filename</th>
                    <th className="py-2.5 px-3 hidden md:table-cell">Size</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#141414]/[0.06]">
                  {items.map((item) => {
                    const surah = item.surahNumber ? getSurahByNumber(item.surahNumber) : null;
                    return (
                      <tr key={item.id} className="hover:bg-white/60 transition-colors">
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            disabled={isUploading || item.surahNumber === null}
                            onChange={() => handleToggleSelect(item.id)}
                            className="rounded accent-[var(--accent-color)]"
                          />
                        </td>
                        <td className="py-2 px-3 max-w-[180px] truncate" title={item.relativePath}>
                          <div className="flex items-center gap-1.5">
                            <FileAudio className="w-3.5 h-3.5 text-[#141414]/45 shrink-0" />
                            <span className="truncate font-medium">{item.originalName}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <select
                            value={item.surahNumber || ''}
                            disabled={isUploading || item.status === 'uploaded'}
                            onChange={(e) =>
                              handleChangeMapping(
                                item.id,
                                e.target.value ? Number(e.target.value) : null
                              )
                            }
                            className="w-full max-w-[210px] px-2 py-1 rounded-lg bg-white border border-[#141414]/12 text-xs focus:outline-none focus:border-[var(--accent-color)]"
                          >
                            <option value="">-- Unmapped (Skip) --</option>
                            {SURAHS.map((s) => (
                              <option key={s.number} value={s.number}>
                                {padSurah3(s.number)} — {s.nameEn}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-3 hidden sm:table-cell font-mono text-[11px] text-[#141414]/65">
                          {surah ? `${padSurah3(surah.number)}.mp3` : '—'}
                        </td>
                        <td className="py-2 px-3 hidden md:table-cell font-mono text-[11px] text-[#141414]/60">
                          {formatBytes(item.size)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {item.status === 'uploaded' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Uploaded
                            </span>
                          )}
                          {item.status === 'uploading' && (
                            <span className="font-mono text-[11px] font-semibold" style={{ color: 'var(--accent-color)' }}>
                              {item.progress}%
                            </span>
                          )}
                          {item.status === 'ready' && (
                            <span className="text-[11px] font-medium text-[#141414]/60">Ready</span>
                          )}
                          {item.status === 'unmapped' && (
                            <span className="text-[11px] font-semibold text-amber-700">Unmapped</span>
                          )}
                          {item.status === 'duplicate' && (
                            <span className="text-[11px] font-semibold text-amber-700">Duplicate</span>
                          )}
                          {item.status === 'error' && (
                            <span className="text-[11px] font-semibold text-red-600" title={item.errorMessage}>
                              Failed
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
