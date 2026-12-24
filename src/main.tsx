import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { DownloadPortal } from './components/DownloadPortal.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      window.dispatchEvent(new CustomEvent('sraonex:offline-ready'));
    },
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        registration.update().catch(() => {});
      }
    },
  });
}

// Warm up HttpOnly signed session cookie cleanly on boot
if (typeof window !== 'undefined' && navigator.onLine) {
  fetch('/api/session', { method: 'GET', credentials: 'same-origin' }).catch(() => {});
}

const hasRoomInvite = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(new URLSearchParams(window.location.search).get('room')?.trim());
  } catch {
    return false;
  }
};

const isStudioPath = (pathname: string): boolean => {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  return clean === '/studio' || hasRoomInvite();
};

const isDownloadPath = (pathname: string): boolean => !isStudioPath(pathname);

// Production-only asset & context-menu deterrent outside editable fields and download portal
if (import.meta.env.PROD && typeof document !== 'undefined') {
  document.addEventListener('contextmenu', (e) => {
    if (isDownloadPath(window.location.pathname)) {
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    e.preventDefault();
  });
}

const STUDIO_TITLE = 'Sraonex Studio — 3D Previs & Camera Visualizer';
const DOWNLOAD_TITLE = 'Sraonex Studio — Download Desktop App (Windows, macOS & Linux)';

function RootRouter() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const syncPath = () => setPathname(window.location.pathname);

    const handleNavigate = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      const next = typeof detail === 'string' && detail.startsWith('/') ? detail : '/';
      if (window.location.pathname !== next) {
        window.history.pushState({}, '', next);
      }
      setPathname(next);
    };

    window.addEventListener('popstate', syncPath);
    window.addEventListener('sraonex:navigate', handleNavigate);
    return () => {
      window.removeEventListener('popstate', syncPath);
      window.removeEventListener('sraonex:navigate', handleNavigate);
    };
  }, []);

  useEffect(() => {
    document.title = isStudioPath(pathname) ? STUDIO_TITLE : DOWNLOAD_TITLE;
  }, [pathname]);

  if (isStudioPath(pathname)) {
    return <App />;
  }

  return (
    <DownloadPortal
      onOpenStudio={() => {
        window.dispatchEvent(new CustomEvent('sraonex:navigate', { detail: '/studio' }));
      }}
    />
  );
}

createRoot(document.getElementById('root')!).render(<RootRouter />);
