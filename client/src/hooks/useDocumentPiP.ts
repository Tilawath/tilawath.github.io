import { useCallback, useEffect, useState } from 'react';

interface DocumentPictureInPictureAPI {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
  window: Window | null;
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPictureInPictureAPI;
  }
}

export function useDocumentPiP(accentColor: string) {
  const isSupported =
    typeof window !== 'undefined' && 'documentPictureInPicture' in window;

  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);

  const closeMiniPlayer = useCallback(() => {
    if (pipWindow && !pipWindow.closed) {
      pipWindow.close();
    }
    setPipWindow(null);
    setMountNode(null);
  }, [pipWindow]);

  const openMiniPlayer = useCallback(async () => {
    if (!window.documentPictureInPicture) return;

    if (pipWindow && !pipWindow.closed) {
      pipWindow.focus();
      return;
    }

    try {
      const win = await window.documentPictureInPicture.requestWindow({
        width: 400,
        height: 224,
      });

      // Copy stylesheets so Tailwind and glass classes work inside the floating window
      Array.from(document.styleSheets).forEach((sheet) => {
        try {
          if (sheet.href) {
            const link = win.document.createElement('link');
            link.rel = 'stylesheet';
            link.href = sheet.href;
            win.document.head.appendChild(link);
          } else {
            const cssRules = Array.from(sheet.cssRules)
              .map((r) => r.cssText)
              .join('\n');
            const style = win.document.createElement('style');
            style.textContent = cssRules;
            win.document.head.appendChild(style);
          }
        } catch {
          // Cross-origin stylesheet skipped safely; Google fonts link copied below
        }
      });

      // Copy external font links explicitly
      document.querySelectorAll('link[rel="stylesheet"]').forEach((node) => {
        const href = node.getAttribute('href');
        if (href && href.startsWith('http')) {
          const link = win.document.createElement('link');
          link.rel = 'stylesheet';
          link.href = href;
          win.document.head.appendChild(link);
        }
      });

      win.document.title = 'Al-Mushaf — Mini Player';
      win.document.documentElement.style.setProperty('--accent-color', accentColor);
      win.document.body.style.margin = '0';
      win.document.body.style.backgroundColor = '#F7F5F0';
      win.document.body.style.color = '#141414';
      win.document.body.style.overflow = 'hidden';

      const container = win.document.createElement('div');
      container.id = 'pip-mini-player-root';
      win.document.body.appendChild(container);

      win.addEventListener('pagehide', () => {
        setPipWindow(null);
        setMountNode(null);
      });

      setPipWindow(win);
      setMountNode(container);
    } catch {
      // User dismissed or browser disallowed PiP request
    }
  }, [accentColor, pipWindow]);

  const toggleMiniPlayer = useCallback(() => {
    if (pipWindow && !pipWindow.closed) {
      closeMiniPlayer();
    } else {
      openMiniPlayer();
    }
  }, [closeMiniPlayer, openMiniPlayer, pipWindow]);

  // Keep --accent-color live-synced in the floating window
  useEffect(() => {
    if (pipWindow && !pipWindow.closed) {
      pipWindow.document.documentElement.style.setProperty('--accent-color', accentColor);
    }
  }, [accentColor, pipWindow]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (pipWindow && !pipWindow.closed) {
        pipWindow.close();
      }
    };
  }, [pipWindow]);

  return {
    isSupported,
    isOpen: Boolean(pipWindow && !pipWindow.closed),
    mountNode,
    openMiniPlayer,
    closeMiniPlayer,
    toggleMiniPlayer,
  };
}
