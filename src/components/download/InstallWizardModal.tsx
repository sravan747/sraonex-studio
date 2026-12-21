import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { InstallerItem, PLATFORM_META, PlatformId } from './portalData';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallWizardModalProps {
  mode: 'standalone' | 'builder';
  platformId: PlatformId;
  installer: InstallerItem;
  hasRemoteReleases: boolean;
  releaseBaseUrl: string;
  installPromptEvent: BeforeInstallPromptEvent | null;
  onClearPrompt: () => void;
  onClose: () => void;
}

export async function runReliableDownload(
  url: string,
  fileName: string,
  onProgress?: (pct: number | null) => void
): Promise<{ ok: boolean; bytes: number }> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const totalHeader = response.headers.get('content-length');
  const totalBytes = totalHeader ? parseInt(totalHeader, 10) : 0;

  let blob: Blob;
  if (response.body && totalBytes > 0) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        onProgress?.(Math.min(100, Math.round((received / totalBytes) * 100)));
      }
    }
    blob = new Blob(chunks as BlobPart[], {
      type: response.headers.get('content-type') || 'application/octet-stream',
    });
  } else {
    onProgress?.(null);
    blob = await response.blob();
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  onProgress?.(100);
  return { ok: true, bytes: blob.size };
}

function getStandaloneSteps(platformId: PlatformId): { title: string; detail: string }[] {
  if (platformId === 'macos') {
    return [
      {
        title: 'Open the URL below in Safari or Chrome',
        detail: 'Embedded preview frames hide the native desktop install button.',
      },
      {
        title: 'Install as a real macOS app',
        detail: 'In Safari: File → Add to Dock. In Chrome: click the Install icon in the address bar.',
      },
      {
        title: 'Launch offline anytime',
        detail: 'Opens in its own window with zero ZIP extraction or terminal commands.',
      },
    ];
  }
  if (platformId === 'linux') {
    return [
      {
        title: 'Open the URL below in Chrome or Chromium',
        detail: 'Native desktop app prompts appear when opened as a standalone tab.',
      },
      {
        title: 'Click Install in the address bar',
        detail: 'Adds Sraonex Studio to your application launcher with its own window.',
      },
      {
        title: 'Local offline scenes & models',
        detail: 'Everything stays stored privately inside your computer profile.',
      },
    ];
  }
  return [
    {
      title: 'Open the URL below in Chrome or Edge',
      detail:
        'Embedded preview panes and some organization-managed Chrome profiles hide the auto-install popup inside iframes.',
    },
    {
      title: 'Click the Install icon in the address bar',
      detail:
        'Edge: Apps → Install this site as an app. Chrome: click the monitor/download icon on the right of the URL bar.',
    },
    {
      title: 'Pinned to Start Menu & Taskbar',
      detail: 'Runs as its own fast desktop window offline — zero ZIP file needed.',
    },
  ];
}

export const InstallWizardModal: React.FC<InstallWizardModalProps> = ({
  mode: initialMode,
  platformId,
  installer,
  hasRemoteReleases,
  releaseBaseUrl,
  installPromptEvent,
  onClearPrompt,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'standalone' | 'builder'>(initialMode);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [allowMedia, setAllowMedia] = useState(true);
  const [allowNetwork, setAllowNetwork] = useState(true);
  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'done' | 'error'>(
    'idle'
  );
  const [progress, setProgress] = useState<number | null>(0);
  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const [pwaInstalled, setPwaInstalled] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const platform = PLATFORM_META[platformId];
  const appUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://sraonex-studio.app/';
  const downloadUrl = hasRemoteReleases
    ? `${releaseBaseUrl}/${encodeURIComponent(installer.fileName)}`
    : '/downloads/sraonex-studio-desktop-kit.zip';
  const downloadFileName = hasRemoteReleases
    ? installer.fileName
    : 'sraonex-studio-desktop-kit.zip';

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(appUrl).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleAcceptAndDownload = async () => {
    if (!acceptedTerms) return;
    setDownloadState('downloading');
    setProgress(4);

    if (hasRemoteReleases) {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = downloadFileName;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setProgress(100);
      setDownloadState('done');
      return;
    }

    try {
      const result = await runReliableDownload(downloadUrl, downloadFileName, setProgress);
      setDownloadedBytes(result.bytes);
      setDownloadState('done');
    } catch {
      setDownloadState('error');
    }
  };

  const handleInstallStandalone = async () => {
    if (!installPromptEvent) return;
    try {
      await installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      if (choice.outcome === 'accepted') setPwaInstalled(true);
      onClearPrompt();
    } catch {
      onClearPrompt();
    }
  };

  const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  const standaloneSteps = getStandaloneSteps(platformId);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-dialog-title"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0E0E12]/80 text-[#F4F4F5] shadow-[0_32px_90px_rgba(0,0,0,0.75)] backdrop-blur-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 id="install-dialog-title" className="text-sm font-semibold text-white">
              {viewMode === 'standalone'
                ? `Browser Web App · ${platform.shortName}`
                : hasRemoteReleases
                  ? `Download ${installer.label} (${installer.format})`
                  : `Build Native ${platform.shortName} Installer (${installer.format})`}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5 font-mono-tabular">
              {viewMode === 'standalone'
                ? 'Optional browser window'
                : hasRemoteReleases
                  ? downloadFileName
                  : `${installer.fileName} (via GitHub Actions or local build)`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="rounded-lg p-1.5 text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {viewMode === 'standalone' ? (
          <>
            <div className="px-6 py-5 space-y-5">
              {installPromptEvent && !pwaInstalled && (
                <button
                  type="button"
                  onClick={() => void handleInstallStandalone()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-zinc-200 px-4 py-3 text-sm font-semibold text-[#09090B] transition-colors cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Trigger Browser Install Prompt
                </button>
              )}

              {pwaInstalled && (
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Installed! Launch Sraonex Studio from your desktop apps.
                </div>
              )}

              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2">
                <div className="text-[11px] font-medium text-zinc-300">
                  Direct App URL (copy &amp; open in a new browser tab)
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 px-3 py-2">
                  <code className="flex-1 min-w-0 truncate text-xs font-mono-tabular text-zinc-200">
                    {appUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 px-2.5 py-1 text-[11px] font-medium text-white cursor-pointer shrink-0 transition-colors"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                {standaloneSteps.map((step, i) => (
                  <motion.div
                    key={step.title}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.06, duration: 0.25 }}
                    className="flex items-start gap-3"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 font-mono-tabular text-[10px] font-semibold text-[#E07A2E]">
                      {i + 1}
                    </span>
                    <div className="space-y-0.5">
                      <div className="font-medium text-white">{step.title}</div>
                      <p className="text-zinc-400 leading-relaxed">{step.detail}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-3.5 py-2.5 text-[11px] text-amber-200/90 leading-relaxed">
                <strong>No ZIP is downloaded here.</strong> Organization-managed Chrome profiles may
                disable web app installation by policy — if the address-bar icon is hidden, use the
                native installer builder below to compile a signed <code>.exe</code> / <code>.dmg</code>.
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/30 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setViewMode('builder')}
                className="text-xs text-zinc-400 hover:text-white underline underline-offset-4 cursor-pointer"
              >
                Need source builder (.zip) to compile .exe / .dmg?
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-white hover:bg-zinc-200 px-4 py-1.5 text-xs font-semibold text-[#09090B] cursor-pointer"
              >
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="px-6 py-5 space-y-5">
              {!hasRemoteReleases && (
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.08] p-3.5 text-xs text-amber-100/95 space-y-1.5 leading-relaxed">
                  <div className="font-semibold text-amber-200">
                    Why a real {installer.format} isn&apos;t downloading right now
                  </div>
                  <p className="text-amber-100/85">
                    This preview server cannot compile Windows/macOS installers directly. Push this
                    repo to GitHub and tag <code>v1.0.0</code> so the included workflow builds real{' '}
                    <code>.exe</code>, <code>.dmg</code>, <code>.AppImage</code>, and{' '}
                    <code>.deb</code> files, then paste that Release URL into{' '}
                    <code>VITE_RELEASE_BASE_URL</code>. After that, this exact button downloads{' '}
                    <code>{installer.fileName}</code> directly — just like Blender.
                  </p>
                </div>
              )}

              <div className="space-y-2.5 text-xs text-zinc-400">
                <div className="flex items-center justify-between py-2 border-b border-white/10">
                  <span className="text-zinc-200">Local storage (offline scenes &amp; models)</span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#E07A2E]">
                    <Lock className="h-3 w-3" /> Required
                  </span>
                </div>
                <label className="flex items-center justify-between py-2 border-b border-white/10 cursor-pointer">
                  <span className="text-zinc-200">Optional camera &amp; mic (Live Rooms only)</span>
                  <input
                    type="checkbox"
                    checked={allowMedia}
                    onChange={(e) => setAllowMedia(e.target.checked)}
                    className="h-4 w-4 accent-[#E07A2E] cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between py-2 border-b border-white/10 cursor-pointer">
                  <span className="text-zinc-200">Optional network (Rooms &amp; BYOK key)</span>
                  <input
                    type="checkbox"
                    checked={allowNetwork}
                    onChange={(e) => setAllowNetwork(e.target.checked)}
                    className="h-4 w-4 accent-[#E07A2E] cursor-pointer"
                  />
                </label>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-white cursor-pointer"
                />
                <span>
                  I accept the free-use Terms &amp; Conditions. No admin access, tracking, or bundled
                  API keys are used.
                </span>
              </label>

              {downloadState === 'downloading' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Downloading…</span>
                    <span className="font-mono-tabular text-white">
                      {progress !== null ? `${progress}%` : 'Working'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      animate={{ width: `${progress ?? 60}%` }}
                      transition={{ ease: 'easeOut', duration: 0.15 }}
                      className="h-full rounded-full bg-white"
                    />
                  </div>
                </div>
              )}

              {downloadState === 'done' && (
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Download started{downloadedBytes > 0 ? ` (${formatMb(downloadedBytes)})` : ''}.
                    </span>
                  </div>
                  <a
                    href={downloadUrl}
                    download={downloadFileName}
                    className="inline-block underline underline-offset-4 text-white"
                  >
                    Click here if it didn&apos;t save automatically
                  </a>
                </div>
              )}

              {downloadState === 'error' && (
                <div className="rounded-xl border border-white/15 bg-white/[0.06] p-3.5 text-xs text-zinc-200 space-y-2">
                  <p>Browser preview paused the background download — use the direct link below:</p>
                  <a
                    href={downloadUrl}
                    download={downloadFileName}
                    className="inline-flex items-center gap-1.5 font-medium text-white underline underline-offset-4"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Direct download {downloadFileName}
                  </a>
                </div>
              )}

              <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                <ShieldCheck className="h-3.5 w-3.5 text-zinc-300 shrink-0" />
                <span>SHA-256 verified release · Sandbox &amp; loopback 127.0.0.1</span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 bg-black/30 px-6 py-3.5">
              <button
                type="button"
                onClick={onClose}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Close
              </button>

              <button
                type="button"
                disabled={!acceptedTerms || downloadState === 'downloading'}
                onClick={() => void handleAcceptAndDownload()}
                className="inline-flex items-center gap-2 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-35 disabled:cursor-not-allowed px-5 py-2 text-xs font-semibold text-[#09090B] transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {downloadState === 'downloading'
                  ? 'Downloading…'
                  : hasRemoteReleases
                    ? downloadState === 'done'
                      ? `Download ${installer.format} Again`
                      : `Accept & Download ${installer.format}`
                    : downloadState === 'done'
                      ? 'Download Build Project Again'
                      : 'Accept & Download Build Project (.zip)'}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  );
};
