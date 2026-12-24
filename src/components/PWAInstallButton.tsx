import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Download, ExternalLink, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const isEmbedded =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const handleInstallClick = async () => {
    if (isInstallable && !isEmbedded) {
      try {
        const accepted = await install();
        if (accepted) return;
      } catch {
        // Fall back to install guide modal
      }
    }
    setShowGuide(true);
  };

  if (isInstalled) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0"
        title="Running as installed offline app"
      >
        <CheckCircle2 className="w-3.5 h-3.5" />
        Installed
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        className="st-pill-active inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
        title="Install Sraonex Studio as an offline app"
      >
        {isInstallable ? (
          <Download className="w-3 h-3" />
        ) : (
          <Smartphone className="w-3 h-3" />
        )}
        <span>Install</span>
      </button>

      {showGuide &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="st-modal w-full max-w-md rounded-2xl border p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  Install Sraonex Studio Offline
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="st-tile rounded-lg p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  aria-label="Close install guide"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Sraonex Studio caches its 3D engine, optical calculators, fonts, and sets locally so it runs offline without internet.
              </p>

              {isIOS ? (
                <div className="st-well mt-3 rounded-xl p-3.5 text-xs text-zinc-700 dark:text-zinc-300 space-y-1.5">
                  <p className="font-semibold">iOS / iPadOS Safari:</p>
                  <p>1. Tap the <strong>Share</strong> icon in Safari.</p>
                  <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                  <p>3. Open Sraonex Studio directly from your home screen offline.</p>
                </div>
              ) : isEmbedded ? (
                <div className="st-well mt-3 rounded-xl p-3.5 text-xs text-zinc-700 dark:text-zinc-300 space-y-2">
                  <p className="font-semibold">Embedded Preview Detected:</p>
                  <p className="text-zinc-600 dark:text-zinc-400">
                    Browsers block app installation prompts inside preview frames. Open the app in its own browser tab, then click <strong>Install</strong> or use your browser address bar install icon.
                  </p>
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="st-pill-active inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Standalone Tab
                  </a>
                </div>
              ) : (
                <div className="st-well mt-3 rounded-xl p-3.5 text-xs text-zinc-700 dark:text-zinc-300 space-y-1.5">
                  <p className="font-semibold">Desktop &amp; Android:</p>
                  <p>1. Click the install icon in your browser address bar or browser menu.</p>
                  <p>2. Select <strong>Install Sraonex Studio</strong> (or <strong>Add to Home screen</strong>).</p>
                  {isInstallable && (
                    <button
                      type="button"
                      onClick={() => void install()}
                      className="st-pill-active mt-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Trigger Browser Install
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="st-tile mt-4 w-full rounded-lg py-1.5 text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
