import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, LogOut, RefreshCw, RotateCcw } from 'lucide-react';
import { useAccentColor } from '../hooks/useAccentColor';
import { Reciter, TranslationEdition } from '../types';
import { mergeTranslationEditions } from '../utils/audioUrl';
import {
  adminVerify,
  fetchAdminReciters,
  getStoredAdminToken,
  setStoredAdminToken,
} from '../utils/adminApi';
import {
  buildExportConfigJson,
  clearLocalStaticOverrides,
  hasLocalStaticOverrides,
  isStaticMode,
} from '../utils/staticStore';
import { AdminLogin } from '../components/admin/AdminLogin';
import { CoverImageManager } from '../components/admin/CoverImageManager';
import { ReciterManager } from '../components/admin/ReciterManager';
import { TranslationManager } from '../components/admin/TranslationManager';

export const AdminPage: React.FC = () => {
  useAccentColor();

  const [token, setToken] = useState<string>(() => getStoredAdminToken());
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [staticHostMode, setStaticHostMode] = useState<boolean>(false);
  const [hasOverrides, setHasOverrides] = useState<boolean>(false);

  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [translations, setTranslations] = useState<TranslationEdition[]>(() =>
    mergeTranslationEditions()
  );
  const [defaultReciterId, setDefaultReciterId] = useState<string>('saad-al-ghamdi');
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  const loadReciters = useCallback(async (activeToken: string) => {
    setLoadingData(true);
    try {
      const [staticFlag, data] = await Promise.all([
        isStaticMode(),
        fetchAdminReciters(activeToken),
      ]);
      setStaticHostMode(staticFlag);
      setHasOverrides(staticFlag && hasLocalStaticOverrides());
      setReciters(data.reciters);
      setTranslations(mergeTranslationEditions(data.customTranslations));
      setDefaultReciterId(data.defaultReciterId);
      setCoverImageUrl(data.coverImageUrl || null);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        setStoredAdminToken('');
        setToken('');
        setIsAuthenticated(false);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!token) {
        if (active) {
          setIsAuthenticated(false);
          setCheckingAuth(false);
        }
        return;
      }
      const valid = await adminVerify(token);
      if (!active) return;
      if (valid) {
        setIsAuthenticated(true);
        await loadReciters(token);
      } else {
        setStoredAdminToken('');
        setToken('');
        setIsAuthenticated(false);
      }
      setCheckingAuth(false);
    };
    check();
    return () => {
      active = false;
    };
  }, [token, loadReciters]);

  const handleLoginSuccess = async (newToken: string) => {
    setStoredAdminToken(newToken);
    setToken(newToken);
    setIsAuthenticated(true);
    await loadReciters(newToken);
  };

  const handleLogout = () => {
    setStoredAdminToken('');
    setToken('');
    setIsAuthenticated(false);
  };

  const handleDownloadSiteConfig = async () => {
    const jsonText = await buildExportConfigJson();
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'site-config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetBrowserOverrides = async () => {
    clearLocalStaticOverrides();
    await loadReciters(token);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] text-[#141414] flex items-center justify-center">
        <p className="text-sm text-[#141414]/60">Checking admin session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AdminLogin onSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="relative min-h-screen bg-[#F7F5F0] text-[#141414]">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -top-24 right-[10%] w-[420px] h-[420px] rounded-full blur-[120px] opacity-[0.12]"
          style={{ backgroundColor: 'var(--accent-color)' }}
        />
        <div className="absolute bottom-[-120px] left-[10%] w-[360px] h-[360px] rounded-full bg-[#C5A059] blur-[120px] opacity-[0.1]" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 space-y-7">
        {/* Admin Masthead */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#141414]/[0.08]">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141414]/60 hover:text-[#141414] mb-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Quran Player</span>
            </Link>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight">
              Admin Dashboard
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadReciters(token)}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-white/75 hover:bg-white border border-[#141414]/10 shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-white/75 hover:bg-white border border-[#141414]/10 text-[#141414]/75 shadow-sm"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {staticHostMode && (
          <div className="rounded-2xl bg-white/75 border border-[#141414]/[0.1] px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="text-xs text-[#141414]/75">
              <span className="font-semibold text-[#141414]">Static Hosting Mode (GitHub Pages):</span>{' '}
              Changes save in this browser right away. To publish your updated cover, CDN reciters, translation sources, or default reciter for all visitors, export{' '}
              <code className="font-mono bg-[#141414]/[0.05] px-1 py-0.5 rounded">site-config.json</code> and commit it to{' '}
              <code className="font-mono bg-[#141414]/[0.05] px-1 py-0.5 rounded">client/public/site-config.json</code>.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {hasOverrides && (
                <button
                  type="button"
                  onClick={handleResetBrowserOverrides}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white border border-[#141414]/12 hover:bg-[#141414]/[0.03]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Local</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadSiteConfig}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white shadow-sm"
                style={{ backgroundColor: 'var(--accent-color)' }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download site-config.json</span>
              </button>
            </div>
          </div>
        )}

        <CoverImageManager
          token={token}
          coverImageUrl={coverImageUrl}
          onCoverUpdated={(nextUrl) => {
            setCoverImageUrl(nextUrl);
            if (staticHostMode) setHasOverrides(hasLocalStaticOverrides());
          }}
        />

        <ReciterManager
          token={token}
          reciters={reciters}
          defaultReciterId={defaultReciterId}
          onRefresh={() => loadReciters(token)}
        />

        <TranslationManager
          token={token}
          translations={translations}
          onRefresh={() => loadReciters(token)}
        />
      </div>
    </div>
  );
};
