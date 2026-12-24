import { useEffect, useState } from 'react';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineCachedReady, setOfflineCachedReady] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleReady = () => setOfflineCachedReady(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('cinemark:offline-ready', handleReady);

    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      setOfflineCachedReady(true);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('cinemark:offline-ready', handleReady);
    };
  }, []);

  return { isOnline, offlineCachedReady };
}
