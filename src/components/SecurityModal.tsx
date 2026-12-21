import React from 'react';
import { Cookie, KeyRound, Lock, ShieldCheck, Trash2, WifiOff, X } from 'lucide-react';

interface SecurityModalProps {
  clearOnClose: boolean;
  onToggleClearOnClose: (enabled: boolean) => void;
  onClearRecentAndDraft: () => void;
  onClose: () => void;
}

export const SecurityModal: React.FC<SecurityModalProps> = ({
  clearOnClose,
  onToggleClearOnClose,
  onClearRecentAndDraft,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={onClose}
    >
      <div
        className="st-modal w-full max-w-md rounded-2xl border p-5 space-y-4 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold">
              Privacy, Cookies &amp; Session Security
            </h2>
          </div>
          <button
            onClick={onClose}
            className="st-tile rounded-lg p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            aria-label="Close security modal"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Sraonex Studio keeps your workspace sandboxed, protects server API secrets, and never stores personal API keys in browser storage.
        </p>

        <div className="space-y-2.5 text-xs">
          <div className="st-well rounded-xl p-3 flex items-start gap-2.5">
            <Cookie className="w-4 h-4 text-[#C85A17] dark:text-[#E07A2E] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Cookies &amp; Saved Scene Files
              </div>
              <div className="text-zinc-600 dark:text-zinc-400 mt-0.5">
                Signed session cookies and strictly sanitized recent-scene cookies keep your recent list ready, while <strong>Save</strong> downloads full <code>.sraonex.json</code> project files to your computer.
              </div>
            </div>
          </div>

          <div className="st-well rounded-xl p-3 flex items-start gap-2.5">
            <KeyRound className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Server-Side API Key &amp; Vercel Ready
              </div>
              <div className="text-zinc-600 dark:text-zinc-400 mt-0.5">
                <code>GEMINI_API_KEY</code> lives only on the server (Settings &gt; Secrets or Vercel Environment Variables) and is never bundled into browser code.
              </div>
            </div>
          </div>

          <div className="st-well rounded-xl p-3 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Origin Lock &amp; Build Hardening
              </div>
              <div className="text-zinc-600 dark:text-zinc-400 mt-0.5">
                Production builds strip sourcemaps and logs, AI endpoints enforce same-origin and rate limits, and imported files are strictly validated.
              </div>
            </div>
          </div>

          <label className="st-well rounded-xl p-3 flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  Clear Draft When Tab Closes
                </div>
                <div className="text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Automatically wipe temporary browser drafts on exit (exported <code>.sraonex.json</code> files remain untouched).
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={clearOnClose}
              onChange={(e) => onToggleClearOnClose(e.target.checked)}
              className="accent-[#E07A2E] h-4 w-4 shrink-0"
            />
          </label>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClearRecentAndDraft}
            className="st-tile flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Now
          </button>
          <button
            type="button"
            onClick={onClose}
            className="st-pill-active flex-1 rounded-lg py-1.5 text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
