import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Coffee,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  Menu,
  Monitor,
  ShieldCheck,
  Terminal,
  Upload,
  X,
} from 'lucide-react';
import { ASPECT_RATIO_OPTIONS } from '../data/cameraDatabase';
import { CREATOR_PROFILE_URL, SupportModal } from './SupportModal';
import { CameraRatioMorph } from './download/CameraRatioMorph';
import { InstallWizardModal, runReliableDownload } from './download/InstallWizardModal';
import { ShortcutsLab } from './download/ShortcutsLab';
import { ViewfinderHero } from './download/ViewfinderHero';
import {
  APP_VERSION,
  BUILD_STEPS,
  FAQ_ITEMS,
  InstallerItem,
  LEARN_LESSONS,
  PLATFORM_META,
  PlatformId,
  WORKFLOW_CHAPTERS,
  detectOs,
} from './download/portalData';

const DEFAULT_RELEASE_BASE_URL =
  'https://github.com/sravan747/sraonex-studio/releases/download/v1.0.2';
const RELEASE_BASE_RAW =
  (import.meta.env.VITE_RELEASE_BASE_URL as string | undefined) || DEFAULT_RELEASE_BASE_URL;
const RELEASE_BASE_URL = RELEASE_BASE_RAW.trim().replace(/\/+$/, '');
const HAS_REMOTE_RELEASES =
  RELEASE_BASE_URL.startsWith('https://') || RELEASE_BASE_URL.startsWith('http://localhost');

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const LESSON_PROGRESS_KEY = 'sraonex:learn-done:v1';

interface DownloadPortalProps {
  onOpenStudio: () => void;
}

export const DownloadPortal: React.FC<DownloadPortalProps> = ({ onOpenStudio }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const verifyInputRef = useRef<HTMLInputElement>(null);

  const { scrollY, scrollYProgress } = useScroll({ container: scrollRef });
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 190, damping: 28, restDelta: 0.001 });
  const parallaxMotion = useTransform(scrollY, [0, 700], [0, 34]);
  const heroScaleMotion = useTransform(scrollY, [0, 700], [1, 0.975]);
  const [heroParallaxY, setHeroParallaxY] = useState(0);

  useEffect(() => parallaxMotion.on('change', setHeroParallaxY), [parallaxMotion]);

  const detectedOs = useMemo(() => detectOs(), []);
  const [selectedOs, setSelectedOs] = useState<PlatformId>(detectedOs);
  const [activeChapterId, setActiveChapterId] = useState<string>(WORKFLOW_CHAPTERS[0].id);
  const [activeLessonId, setActiveLessonId] = useState<string>(LEARN_LESSONS[0].id);
  const [completedLessons, setCompletedLessons] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LESSON_PROGRESS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [failedChapterImgs, setFailedChapterImgs] = useState<Record<string, boolean>>({});

  // Direct PWA install + Terms modal
  const [wizardTarget, setWizardTarget] = useState<{
    mode: 'standalone' | 'builder';
    platformId: PlatformId;
    installer: InstallerItem;
  } | null>(null);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [pwaInstalled, setPwaInstalled] = useState(false);
  const [directDownloading, setDirectDownloading] = useState(false);
  const [directDownloadPct, setDirectDownloadPct] = useState<number | null>(null);
  const [directStatus, setDirectStatus] = useState<string | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  // Checksum & verifier
  const [kitHash, setKitHash] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [verifyFileName, setVerifyFileName] = useState<string | null>(null);
  const [computedHash, setComputedHash] = useState('');
  const [expectedHash, setExpectedHash] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/downloads/SHA256SUMS.txt', { cache: 'no-store' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        const hash = (text.trim().split('\n')[0] || '').trim().split(/\s+/)[0] || '';
        if (/^[a-fA-F0-9]{64}$/.test(hash)) setKitHash(hash.toLowerCase());
      })
      .catch(() => {});
  }, []);

  const currentPlatform = PLATFORM_META[selectedOs];
  const primaryInstaller = PLATFORM_META[detectedOs].installers[0];
  const activeChapter =
    WORKFLOW_CHAPTERS.find((c) => c.id === activeChapterId) ?? WORKFLOW_CHAPTERS[0];
  const activeLesson =
    LEARN_LESSONS.find((l) => l.id === activeLessonId) ?? LEARN_LESSONS[0];
  const lessonPct = Math.round((completedLessons.length / LEARN_LESSONS.length) * 100);

  const toggleLessonDone = (id: string) => {
    setCompletedLessons((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(LESSON_PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const handlePrimaryInstall = () => {
    setWizardTarget({
      mode: 'builder',
      platformId: detectedOs,
      installer: primaryInstaller,
    });
  };

  const triggerInstantKitDownload = async () => {
    setDirectDownloading(true);
    setDirectDownloadPct(5);
    setDirectStatus('Saving builder kit…');
    try {
      const res = await runReliableDownload(
        '/downloads/sraonex-studio-desktop-kit.zip',
        'sraonex-studio-desktop-kit.zip',
        setDirectDownloadPct
      );
      setDirectStatus(`Saved ${(res.bytes / (1024 * 1024)).toFixed(2)} MB`);
    } catch {
      setDirectStatus('Use the direct link beside this message.');
    } finally {
      setDirectDownloading(false);
    }
  };

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1600);
  };

  const handleVerifyFile = useCallback(
    async (file: File) => {
      setVerifyError(null);
      setVerifyFileName(file.name);
      setComputedHash('');
      if (file.size > 512 * 1024 * 1024) {
        setVerifyError('File exceeds 512 MB. Use the terminal command instead.');
        return;
      }
      setVerifying(true);
      try {
        const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
        const hex = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        setComputedHash(hex);
        if (!expectedHash && file.name.includes('desktop-kit') && kitHash) {
          setExpectedHash(kitHash);
        }
      } catch {
        setVerifyError('Could not compute SHA-256 in this browser.');
      } finally {
        setVerifying(false);
      }
    },
    [expectedHash, kitHash]
  );

  const normalizedExpected = expectedHash.trim().toLowerCase().split(/\s+/)[0] || '';
  const hashMatchState =
    computedHash && normalizedExpected
      ? computedHash === normalizedExpected
        ? 'match'
        : 'mismatch'
      : null;

  const jumpTo = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const getSumsHref = () =>
    HAS_REMOTE_RELEASES ? `${RELEASE_BASE_URL}/SHA256SUMS.txt` : '/downloads/SHA256SUMS.txt';

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={scrollRef}
        className="relative h-screen overflow-y-auto overflow-x-hidden scroll-smooth bg-[#09090B] text-[#F4F4F5] selection:bg-white/20"
      >
        {/* Multi-layer ambient translucent light orbs + subtle studio optical grid */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_80%)]" />
          <motion.div
            animate={{
              x: [-40, 48, -40],
              y: [0, 36, 0],
              scale: [1, 1.12, 1],
              opacity: [0.26, 0.4, 0.26],
            }}
            transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-40 left-[18%] h-[480px] w-[760px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(224,122,46,0.22),rgba(255,255,255,0.04)_46%,transparent_72%)] blur-3xl will-change-transform"
          />
          <motion.div
            animate={{
              x: [30, -45, 30],
              y: [15, -28, 15],
              scale: [1, 1.1, 1],
              opacity: [0.16, 0.28, 0.16],
            }}
            transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute top-[38%] right-[-8%] h-[520px] w-[620px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(148,163,184,0.18),rgba(56,189,248,0.06)_45%,transparent_72%)] blur-3xl will-change-transform"
          />
          <motion.div
            animate={{
              x: [-25, 35, -25],
              y: [0, -25, 0],
              opacity: [0.12, 0.24, 0.12],
            }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute bottom-[-120px] left-[22%] h-[420px] w-[680px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(224,122,46,0.14),transparent_70%)] blur-3xl will-change-transform"
          />
        </div>

        {/* Frosted Glass Full-Width Header */}
        <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#09090B]/55 backdrop-blur-2xl">
          <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-4 sm:gap-8 px-5 sm:px-8 lg:px-12 xl:px-16">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-sm font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
            >
              Sraonex Studio
            </a>

            <nav className="hidden md:flex items-center gap-7 text-[13px] text-[#8A8A93]">
              {[
                ['features', 'Features'],
                ['cameras', 'Cameras'],
                ['shortcuts', 'Shortcuts'],
                ['learn', 'Learn'],
                ['download', 'Download'],
              ].map(([id, label]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    jumpTo(id);
                  }}
                  className="hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  {label}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                onClick={onOpenStudio}
                className="rounded-lg bg-white hover:bg-[#E4E4E7] px-3.5 py-1.5 text-xs font-semibold text-[#09090B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open Studio
              </motion.button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((p) => !p)}
                aria-label="Toggle navigation"
                className="inline-flex md:hidden rounded-lg border border-[#222228] p-1.5 text-[#A1A1AA] cursor-pointer"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="md:hidden overflow-hidden border-t border-[#1A1A1E] bg-[#09090B]"
              >
                <div className="px-4 py-3 flex flex-col gap-1 text-sm text-[#A1A1AA]">
                  {[
                    ['features', 'Features'],
                    ['cameras', 'Cameras & Ratios'],
                    ['shortcuts', 'Shortcuts'],
                    ['learn', 'Learn'],
                    ['download', 'Download'],
                    ['faq', 'FAQ'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => jumpTo(id)}
                      className="text-left py-2 hover:text-white cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            aria-hidden="true"
            style={{ scaleX: smoothProgress }}
            className="h-[1.5px] w-full origin-left bg-[#E07A2E]"
          />
        </header>

        <main id="top" className="relative z-10">
          {/* Hero Section */}
          <section className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 xl:px-16 pt-10 sm:pt-14 lg:pt-16 pb-16 sm:pb-24">
            <div className="max-w-3xl space-y-5 sm:space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="flex flex-wrap items-center gap-2 text-xs text-[#8A8A93]"
              >
                <span>Version {APP_VERSION}</span>
                <span aria-hidden="true">·</span>
                <span>Windows, macOS &amp; Linux</span>
                <span aria-hidden="true">·</span>
                <span>Offline-first</span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.06, ease: EASE }}
                className="text-[clamp(2.15rem,5.2vw,3.9rem)] font-semibold tracking-tight text-white leading-[1.06]"
                style={{ textWrap: 'balance' }}
              >
                Pre-visualize every shot simply.
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.14, ease: EASE }}
                className="text-sm sm:text-base leading-[1.7] text-[#A1A1AA] max-w-[52ch]"
              >
                Block 3D rooms, select overlapping objects by name, import Blender models, switch between eight camera bodies and thirteen aspect ratios, and animate up to ten-minute timelines — free and private on your device.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.22, ease: EASE }}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.015 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handlePrimaryInstall}
                  className="inline-flex items-center gap-2 rounded-lg bg-white hover:bg-[#E4E4E7] px-5 py-2.5 text-sm font-semibold text-[#09090B] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  {`Download for ${PLATFORM_META[detectedOs].shortName} (${primaryInstaller.format})`}
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => jumpTo('download')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] backdrop-blur-md hover:border-white/35 px-4 py-2.5 text-sm font-medium text-[#E4E4E7] transition-colors cursor-pointer whitespace-nowrap"
                >
                  All platforms (.exe / .dmg / .deb)
                </motion.button>

                <button
                  type="button"
                  onClick={() => jumpTo('shortcuts')}
                  className="inline-flex items-center gap-1 px-1 text-sm text-[#8A8A93] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Shortcuts
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </motion.div>

              <p className="text-[11px] text-[#71717A] flex flex-wrap items-center gap-2">
                <span>
                  {HAS_REMOTE_RELEASES
                    ? 'Native setup wizard · Terms & Conditions included · Zero admin required'
                    : 'Preview mode: push tag v1.0.0 to GitHub & set VITE_RELEASE_BASE_URL to serve live .exe / .dmg / .deb installers directly.'}
                </span>
                {!HAS_REMOTE_RELEASES && (
                  <button
                    type="button"
                    onClick={() =>
                      setWizardTarget({
                        mode: 'standalone',
                        platformId: detectedOs,
                        installer: primaryInstaller,
                      })
                    }
                    className="text-[#A1A1AA] hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    {pwaInstalled ? 'Web app installed' : 'Or use web app'}
                  </button>
                )}
              </p>

              {directStatus && (
                <p className="text-xs text-[#A1A1AA] flex flex-wrap items-center gap-2">
                  <span>{directStatus}</span>
                  <a
                    href="/downloads/sraonex-studio-desktop-kit.zip"
                    download="sraonex-studio-desktop-kit.zip"
                    className="text-white underline underline-offset-4"
                  >
                    Save builder kit
                  </a>
                </p>
              )}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              style={{ scale: heroScaleMotion }}
              transition={{ duration: 0.72, delay: 0.25, ease: EASE }}
              className="mt-10 sm:mt-14 will-change-transform"
            >
              <ViewfinderHero parallaxY={heroParallaxY} onOpenStudio={onOpenStudio} />
            </motion.div>
          </section>

          {/* Features — responsive 4-chapter animated showcase */}
          <section id="features" className="border-t border-white/[0.07] bg-white/[0.015] backdrop-blur-sm">
            <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 xl:px-16 py-20 sm:py-24 space-y-8 sm:space-y-10">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ root: scrollRef, once: true, amount: 'some' }}
                transition={{ duration: 0.48, ease: EASE }}
                className="space-y-2 max-w-xl"
              >
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  Built for calm focus
                </h2>
                <p className="text-sm text-[#8A8A93]">
                  Everything needed from rough floor plan to crew review — nothing extra.
                </p>
              </motion.div>

              <div
                className="flex gap-2 overflow-x-auto border-b border-[#1E1E22] pb-px"
                role="tablist"
                aria-label="Workflow chapters"
              >
                {WORKFLOW_CHAPTERS.map((chapter) => {
                  const active = chapter.id === activeChapter.id;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveChapterId(chapter.id)}
                      className={`relative px-3.5 py-3 text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active ? 'text-white font-medium' : 'text-[#71717A] hover:text-[#D4D4D8]'
                      }`}
                    >
                      {chapter.shortLabel}
                      {active && (
                        <motion.span
                          layoutId="featureUnderline"
                          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                          className="absolute inset-x-0 bottom-0 h-[1.5px] bg-white"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeChapter.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: EASE }}
                  className="grid items-center gap-8 lg:gap-10 lg:grid-cols-12"
                >
                  <motion.div
                    whileHover={{ scale: 1.012 }}
                    transition={{ duration: 0.25, ease: EASE }}
                    className="lg:col-span-7 overflow-hidden rounded-2xl border border-[#1E1E22] bg-[#111114]"
                  >
                    {failedChapterImgs[activeChapter.id] ? (
                      <div className="flex aspect-video w-full items-center justify-center text-sm text-[#71717A]">
                        {activeChapter.title}
                      </div>
                    ) : (
                      <img
                        src={activeChapter.image}
                        alt={activeChapter.imageAlt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedChapterImgs((p) => ({ ...p, [activeChapter.id]: true }))
                        }
                        className="aspect-video w-full object-cover"
                      />
                    )}
                  </motion.div>

                  <div className="lg:col-span-5 space-y-5">
                    <h3 className="text-xl font-semibold text-white">{activeChapter.title}</h3>
                    <p className="text-sm leading-[1.7] text-[#A1A1AA]">
                      {activeChapter.summary}
                    </p>
                    <ul className="space-y-2.5 text-sm text-[#D4D4D8]">
                      {activeChapter.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2.5">
                          <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#E07A2E]" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </section>

          {/* Animated Cameras & Morphing Aspect Ratio Visualizer */}
          <section id="cameras" className="border-t border-white/[0.07] bg-black/25 backdrop-blur-md">
            <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 xl:px-16 py-20 sm:py-24 space-y-10">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-2 max-w-xl">
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                    8 cameras · 13 aspect ratios
                  </h2>
                  <p className="text-sm text-[#8A8A93]">
                    Click any camera preset to preview its exact sensor frame morph live.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenStudio}
                  className="text-xs text-[#A1A1AA] hover:text-white underline underline-offset-4 cursor-pointer self-start sm:self-auto"
                >
                  Open in Studio
                </button>
              </div>

              <CameraRatioMorph onOpenStudio={onOpenStudio} />

              <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#71717A] font-mono-tabular border-t border-[#1A1A1E] pt-5">
                {ASPECT_RATIO_OPTIONS.map((opt) => (
                  <span key={opt.value}>{opt.value}</span>
                ))}
              </div>
            </div>
          </section>

          {/* Interactive Shortcuts Lab */}
          <section id="shortcuts" className="border-t border-white/[0.07] bg-white/[0.015] backdrop-blur-sm">
            <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 xl:px-16 py-20 sm:py-24 space-y-10">
              <div className="space-y-2 max-w-xl">
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  Keyboard shortcuts
                </h2>
                <p className="text-sm text-[#8A8A93]">
                  Test shortcuts live on your keyboard, filter by workflow, copy the sheet, or print it.
                </p>
              </div>

              <ShortcutsLab />
            </div>
          </section>

          {/* Learn Section */}
          <section id="learn" className="border-t border-white/[0.07] bg-black/25 backdrop-blur-md">
            <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 xl:px-16 py-20 sm:py-24 space-y-10">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-2 max-w-xl">
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                    Learn the basics
                  </h2>
                  <p className="text-sm text-[#8A8A93]">
                    Five short guides with progress saved locally on your device.
                  </p>
                </div>
                <div className="w-full sm:w-44 space-y-1.5">
                  <div className="flex justify-between text-xs text-[#8A8A93]">
                    <span>Progress</span>
                    <span className="font-mono-tabular text-white">
                      {completedLessons.length}/{LEARN_LESSONS.length}
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-[#1E1E22] overflow-hidden">
                    <motion.div
                      animate={{ width: `${lessonPct}%` }}
                      transition={{ type: 'spring', stiffness: 220, damping: 28 }}
                      className="h-full bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-8 lg:grid-cols-12 items-start">
                <div className="lg:col-span-5 divide-y divide-[#1A1A1E] border-y border-[#1E1E22]">
                  {LEARN_LESSONS.map((lesson) => {
                    const active = lesson.id === activeLesson.id;
                    const done = completedLessons.includes(lesson.id);
                    return (
                      <motion.button
                        key={lesson.id}
                        type="button"
                        whileHover={{ x: 3 }}
                        transition={{ duration: 0.15 }}
                        onClick={() => setActiveLessonId(lesson.id)}
                        className={`w-full text-left py-4 px-2 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          active ? 'text-white' : 'text-[#71717A] hover:text-[#D4D4D8]'
                        }`}
                      >
                        <span className="text-sm font-medium truncate">
                          <span className="font-mono-tabular text-xs mr-2.5 text-[#E07A2E]">
                            {lesson.num}
                          </span>
                          {lesson.title}
                        </span>
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            done ? 'text-emerald-400' : 'text-[#27272E]'
                          }`}
                        />
                      </motion.button>
                    );
                  })}
                </div>

                <div className="lg:col-span-7">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeLesson.id}
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      transition={{ duration: 0.22, ease: EASE }}
                      className="rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl p-5 sm:p-7 space-y-5 shadow-[0_18px_50px_rgba(0,0,0,0.35)]"
                    >
                      <div className="space-y-1">
                        <div className="text-xs text-[#71717A]">
                          {activeLesson.level} · {activeLesson.duration}
                        </div>
                        <h3 className="text-lg font-semibold text-white">{activeLesson.title}</h3>
                        <p className="text-sm text-[#A1A1AA]">{activeLesson.goal}</p>
                      </div>

                      <div className="space-y-3 border-t border-[#1E1E22] pt-4 text-xs leading-relaxed">
                        {activeLesson.steps.map((s, idx) => (
                          <div key={s.heading} className="space-y-0.5">
                            <div className="font-medium text-white">
                              {idx + 1}. {s.heading}
                            </div>
                            <p className="text-[#8A8A93]">{s.detail}</p>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E1E22] pt-4">
                        <button
                          type="button"
                          onClick={() => toggleLessonDone(activeLesson.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                            completedLessons.includes(activeLesson.id)
                              ? 'border-emerald-500/30 text-emerald-300'
                              : 'border-[#27272E] text-[#D4D4D8] hover:border-white'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {completedLessons.includes(activeLesson.id) ? 'Completed' : 'Mark done'}
                        </button>
                        <button
                          type="button"
                          onClick={onOpenStudio}
                          className="text-xs font-medium text-white underline underline-offset-4 cursor-pointer"
                        >
                          Try in Studio
                        </button>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </section>

          {/* Honest, Responsive Download & Verification Hub */}
          <section id="download" className="border-t border-white/[0.07] bg-white/[0.015] backdrop-blur-sm">
            <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 xl:px-16 py-20 sm:py-24 space-y-14">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-2 max-w-xl">
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                    Native desktop installers
                  </h2>
                  <p className="text-sm text-[#8A8A93]">
                    Real setup wizards for Windows (<span className="font-mono-tabular text-[#D4D4D8]">.exe</span>), macOS (<span className="font-mono-tabular text-[#D4D4D8]">.dmg</span>), and Linux (<span className="font-mono-tabular text-[#D4D4D8]">.AppImage / .deb</span>) with Terms &amp; Conditions and desktop shortcuts — built with Electron &amp;{' '}
                    <span className="font-mono-tabular text-[#D4D4D8]">electron-builder</span>.
                  </p>
                </div>

                <div
                  className="inline-flex items-center gap-1 rounded-lg border border-[#1E1E22] bg-[#111114] p-1 self-start sm:self-auto"
                  role="tablist"
                >
                  {(['windows', 'macos', 'linux'] as PlatformId[]).map((pid) => {
                    const Icon = pid === 'windows' ? Monitor : pid === 'macos' ? Laptop : Terminal;
                    const active = selectedOs === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedOs(pid)}
                        className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                          active ? 'text-[#09090B]' : 'text-[#8A8A93] hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="downloadOsBg"
                            transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                            className="absolute inset-0 rounded-md bg-white"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5" />
                        <span className="relative z-10">{PLATFORM_META[pid].shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedOs}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="divide-y divide-[#1A1A1E] border-y border-[#1E1E22]"
                >
                  {/* Native installer rows FIRST (like Blender's download portal) */}
                  {currentPlatform.installers.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-white">
                          {item.label}{' '}
                          <span className="font-mono-tabular text-xs font-normal text-[#E07A2E] ml-1">
                            {item.format} · {item.arch}
                          </span>
                        </div>
                        <p className="text-xs text-[#8A8A93] max-w-xl">{item.note}</p>
                        <p className="text-[11px] text-[#71717A]">
                          {HAS_REMOTE_RELEASES
                            ? 'Direct binary download · Includes License & Terms setup wizard · No admin needed.'
                            : 'Not yet published from GitHub Releases — clicking shows release/local build steps to generate this real installer.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setWizardTarget({ mode: 'builder', platformId: selectedOs, installer: item })
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-white hover:bg-[#E4E4E7] px-4 py-2 text-xs font-semibold text-[#09090B] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {HAS_REMOTE_RELEASES ? `Download ${item.format}` : `Build ${item.format}`}
                      </button>
                    </div>
                  ))}

                  {/* Optional secondary web app mode */}
                  {!HAS_REMOTE_RELEASES && (
                    <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-0.5">
                        <div className="text-xs font-medium text-[#A1A1AA]">
                          Optional: Browser-based app window (no native installer)
                        </div>
                        <p className="text-[11px] text-[#71717A] max-w-lg">
                          Only for quick access before you publish the real .exe / .dmg / .AppImage releases.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setWizardTarget({
                            mode: 'standalone',
                            platformId: selectedOs,
                            installer: primaryInstaller,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] hover:border-white/35 px-3.5 py-1.5 text-xs text-[#D4D4D8] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Laptop className="h-3.5 w-3.5" />
                        {pwaInstalled ? 'Web App Installed' : 'Web App Option'}
                      </button>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* SHA-256 verifier & build steps */}
              <div className="grid gap-10 lg:grid-cols-12 pt-2">
                <div className="lg:col-span-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#E07A2E]" />
                      Verify SHA-256 locally
                    </h3>
                    <a
                      href={getSumsHref()}
                      download="SHA256SUMS.txt"
                      className="text-xs text-[#8A8A93] hover:text-white underline underline-offset-4"
                    >
                      SHA256SUMS.txt
                    </a>
                  </div>
                  <input
                    type="text"
                    value={expectedHash}
                    onChange={(e) => setExpectedHash(e.target.value)}
                    placeholder={kitHash || 'Paste expected SHA-256 hash'}
                    className="w-full rounded-lg border border-[#222228] bg-[#111114] px-3 py-2 text-xs font-mono-tabular text-white placeholder:text-[#52525B] focus:outline-none focus:border-white"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => verifyInputRef.current?.click()}
                      disabled={verifying}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272E] bg-[#111114] hover:border-white px-3 py-1.5 text-xs text-white cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {verifying ? 'Checking…' : 'Pick file'}
                    </button>
                    {kitHash && (
                      <button
                        type="button"
                        onClick={() => setExpectedHash(kitHash)}
                        className="text-xs text-[#8A8A93] hover:text-white underline underline-offset-4 cursor-pointer"
                      >
                        Use kit hash
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void triggerInstantKitDownload()}
                      disabled={directDownloading}
                      className="text-xs text-[#8A8A93] hover:text-white underline underline-offset-4 cursor-pointer"
                    >
                      {directDownloading
                        ? `Saving ${directDownloadPct ?? 0}%`
                        : 'Direct builder .zip'}
                    </button>
                    <input
                      ref={verifyInputRef}
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleVerifyFile(f);
                      }}
                    />
                  </div>
                  {verifyFileName && computedHash && (
                    <div className="space-y-1 text-xs pt-1">
                      <div className="font-mono-tabular text-[11px] text-[#8A8A93] break-all">
                        {computedHash}
                      </div>
                      {hashMatchState === 'match' && (
                        <div className="flex items-center gap-1.5 text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verified intact
                        </div>
                      )}
                      {hashMatchState === 'mismatch' && (
                        <div className="flex items-center gap-1.5 text-red-400">
                          <AlertTriangle className="h-3.5 w-3.5" /> Mismatch — re-download file
                        </div>
                      )}
                    </div>
                  )}
                  {verifyError && <p className="text-xs text-amber-400">{verifyError}</p>}
                </div>

                <div className="lg:col-span-6 space-y-3">
                  <h3 className="text-sm font-semibold text-white">
                    Build signed .exe / .dmg / .deb
                  </h3>
                  <div className="space-y-2.5 text-xs text-[#8A8A93]">
                    {BUILD_STEPS.slice(0, 3).map((s) => (
                      <div key={s.num} className="space-y-1">
                        <div className="text-[#E4E4E7]">
                          <span className="font-mono-tabular text-[#E07A2E] mr-2">{s.num}</span>
                          {s.title}
                        </div>
                        {s.cmd && (
                          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#1E1E22] bg-[#111114] px-3 py-2">
                            <code className="font-mono-tabular text-[11px] text-[#D4D4D8] truncate">
                              {s.cmd}
                            </code>
                            <button
                              type="button"
                              onClick={() => copyText(`b-${s.num}`, s.cmd!)}
                              className="text-[#71717A] hover:text-white cursor-pointer shrink-0"
                              aria-label={`Copy ${s.title}`}
                            >
                              {copiedKey === `b-${s.num}` ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Compact Animated FAQ */}
          <section id="faq" className="border-t border-white/[0.07] bg-black/25 backdrop-blur-md">
            <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12 xl:px-16 py-20 sm:py-24 space-y-8">
              <h2 className="text-2xl font-semibold tracking-tight text-white">Questions</h2>
              <div className="divide-y divide-[#1A1A1E] border-y border-[#1E1E22]">
                {FAQ_ITEMS.map((item, idx) => {
                  const open = openFaqIndex === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(open ? null : idx)}
                        aria-expanded={open}
                        className="flex w-full items-center justify-between gap-4 py-4 text-left cursor-pointer"
                      >
                        <span className="text-sm font-medium text-white">{item.q}</span>
                        <motion.span
                          animate={{ rotate: open ? 180 : 0 }}
                          transition={{ duration: 0.18 }}
                        >
                          <ChevronDown className="h-4 w-4 text-[#71717A] shrink-0" />
                        </motion.span>
                      </button>
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.22, ease: EASE }}
                            className="overflow-hidden"
                          >
                            <p className="pb-5 text-sm leading-relaxed text-[#8A8A93] max-w-3xl">
                              {item.a}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </main>

        {/* Quiet Minimal Glass Footer */}
        <footer className="relative z-10 border-t border-white/[0.07] bg-[#09090B]/60 backdrop-blur-xl">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-5 sm:px-8 lg:px-12 xl:px-16 py-8 sm:flex-row sm:items-center sm:justify-between text-xs text-[#71717A]">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-white font-medium">Sraonex Studio</span>
              <span>·</span>
              <a
                href={CREATOR_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-white transition-colors"
              >
                Sravan Kumar <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button type="button" onClick={onOpenStudio} className="hover:text-white cursor-pointer">
                Web Studio
              </button>
              <a href={getSumsHref()} download="SHA256SUMS.txt" className="hover:text-white">
                SHA256SUMS.txt
              </a>
              <button
                type="button"
                onClick={() => setShowSupport(true)}
                className="inline-flex items-center gap-1 text-[#E4E4E7] hover:text-white cursor-pointer"
              >
                <Coffee className="h-3.5 w-3.5 text-[#E07A2E]" />
                Support / UPI
              </button>
            </div>
          </div>
        </footer>

        <AnimatePresence>
          {wizardTarget && (
            <InstallWizardModal
              mode={wizardTarget.mode}
              platformId={wizardTarget.platformId}
              installer={wizardTarget.installer}
              hasRemoteReleases={HAS_REMOTE_RELEASES}
              releaseBaseUrl={RELEASE_BASE_URL}
              installPromptEvent={installPromptEvent}
              onClearPrompt={() => setInstallPromptEvent(null)}
              onClose={() => setWizardTarget(null)}
            />
          )}
        </AnimatePresence>

        {showSupport && <SupportModal onClose={() => setShowSupport(false)} />}
      </div>
    </MotionConfig>
  );
};
