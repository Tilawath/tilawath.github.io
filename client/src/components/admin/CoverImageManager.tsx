import React, { useRef, useState } from 'react';
import { Image as ImageIcon, RotateCcw, Upload, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { resetCoverImage, uploadCoverImage } from '../../utils/adminApi';

interface CoverImageManagerProps {
  token: string;
  coverImageUrl: string | null;
  onCoverUpdated: (nextUrl: string | null) => void;
}

export const CoverImageManager: React.FC<CoverImageManagerProps> = ({
  token,
  coverImageUrl,
  onCoverUpdated,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const defaultAssetUrl = `${import.meta.env.BASE_URL}assets/mushaf.png`;
  const activePreviewSrc = coverImageUrl || defaultAssetUrl;
  const isCustomUploaded = Boolean(coverImageUrl);

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const data = await uploadCoverImage(token, file);
      onCoverUpdated(data.coverImageUrl);
      setStatusMessage('Quran cover image updated on the player.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleReset = async () => {
    setUploading(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await resetCoverImage(token);
      onCoverUpdated(null);
      setStatusMessage('Restored default cover image.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reset image.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="rounded-3xl glass-player-card p-5 sm:p-7">
      <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
        {/* Live Preview Frame */}
        <div className="shrink-0 mx-auto md:mx-0">
          <div className="p-3 rounded-2xl bg-[#EFECE4]/85 border border-[#141414]/10 shadow-sm">
            <img
              key={activePreviewSrc}
              src={activePreviewSrc}
              alt="Current Quran Cover Preview"
              className="w-28 h-44 object-contain rounded-lg mushaf-shadow bg-[#141414]/5"
            />
          </div>
        </div>

        {/* Controls & Dropzone */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#141414]/50">
                Player Artwork
              </p>
              <h2 className="text-xl font-bold tracking-tight mt-0.5">
                Quran Cover Image
              </h2>
              <p className="text-xs sm:text-sm text-[#141414]/65 mt-0.5">
                {isCustomUploaded
                  ? 'Showing custom uploaded cover image on the main player.'
                  : 'Currently using built-in cover (/assets/mushaf.png).'}
              </p>
            </div>

            {isCustomUploaded && (
              <button
                type="button"
                disabled={uploading}
                onClick={handleReset}
                className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/80 hover:bg-white border border-[#141414]/12 text-[#141414]/80 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Default</span>
              </button>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!uploading) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 cursor-pointer transition-all ${
              isDragging
                ? 'border-[var(--accent-color)] bg-white/90'
                : 'border-[#141414]/15 bg-white/50 hover:bg-white/75'
            } ${uploading ? 'opacity-60 pointer-events-none' : ''}`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg,image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex items-center gap-3 text-center sm:text-left">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: 'var(--accent-color)' }}
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImageIcon className="w-4 h-4" />
                )}
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#141414]">
                  {uploading ? 'Uploading cover image...' : 'Drop a new Quran image here, or browse'}
                </p>
                <p className="text-[11px] text-[#141414]/55">
                  PNG, JPG, WEBP, or SVG up to 15 MB
                </p>
              </div>
            </div>

            <span
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white shrink-0"
              style={{ backgroundColor: 'var(--accent-color)' }}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Change Image</span>
            </span>
          </div>

          {statusMessage && (
            <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50/90 border border-emerald-200 rounded-xl px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50/90 border border-red-200 rounded-xl px-3.5 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
