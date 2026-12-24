import React from 'react';
import {
  Coffee,
  Download,
  ExternalLink,
  ShieldCheck,
  X,
} from 'lucide-react';

export const CREATOR_PROFILE_URL = 'https://sravannkumar.vercel.app/';
const SUPPORT_QR_IMAGE_URL = '/assets/aistudio/image_bb76780c.png';

export function getSafeSupportUrl(): string | null {
  const raw = (import.meta.env.VITE_BUYMEACOFFEE_URL as string | undefined)?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

interface SupportModalProps {
  onClose: () => void;
}

export const SupportModal: React.FC<SupportModalProps> = ({ onClose }) => {
  const supportUrl = getSafeSupportUrl();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="st-modal w-full max-w-sm rounded-2xl border overflow-hidden text-xs max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--st-border)] shrink-0">
          <div className="flex items-center gap-2">
            <Coffee className="w-4 h-4 text-[#C85A17] dark:text-[#E07A2E]" />
            <div>
              <h2 className="text-sm font-semibold leading-tight">Support Sraonex Studio</h2>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                Scan with PhonePe, GPay, Paytm, or any UPI app
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="st-tile rounded-lg p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            aria-label="Close support dialog"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 overflow-y-auto">
          <div className="st-well rounded-2xl p-3 flex flex-col items-center gap-2.5">
            <img
              src={SUPPORT_QR_IMAGE_URL}
              alt="Support payment QR code"
              className="w-56 h-56 rounded-xl object-contain bg-black border border-black/15"
              draggable={false}
            />
            <div className="text-[11px] font-semibold">Sravan Kumar</div>
          </div>

          <a
            href={SUPPORT_QR_IMAGE_URL}
            download="sraonex-support-qr.png"
            className="st-pill-active w-full flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[11px] font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            Save QR to Scan in UPI App
          </a>

          {supportUrl && (
            <a
              href={supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="st-tile w-full flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-[11px] font-medium"
            >
              <Coffee className="w-3.5 h-3.5 text-[#C85A17] dark:text-[#E07A2E]" />
              Buy Me a Coffee
              <ExternalLink className="w-3 h-3 opacity-70" />
            </a>
          )}

          <div className="flex items-start gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
            <span>
              No UPI ID is displayed on this website. Payments happen directly inside your own UPI app—we never ask for your PIN, card details, or bank password.
            </span>
          </div>

          <a
            href={CREATOR_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="st-tile w-full flex items-center justify-center gap-1.5 rounded-xl px-4 py-1.5 text-[10px] font-medium"
          >
            Built by Sravan Kumar
            <ExternalLink className="w-2.5 h-2.5 opacity-70" />
          </a>
        </div>
      </div>
    </div>
  );
};
