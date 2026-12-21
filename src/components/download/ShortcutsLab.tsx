import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Keyboard, Printer, Search } from 'lucide-react';
import { SHORTCUTS_LIST, ShortcutCategory } from './portalData';

const LIVE_KEY_MAP: { code: string; label: string; action: string; category: string }[] = [
  { code: 'Space', label: 'Space', action: 'Play or pause timeline playback', category: 'Timeline' },
  { code: 'K', label: 'K', action: 'Set or update keyframe at playhead', category: 'Timeline' },
  { code: 'ArrowLeft', label: '←', action: 'Step playhead 0.5 seconds back', category: 'Timeline' },
  { code: 'ArrowRight', label: '→', action: 'Step playhead 0.5 seconds forward', category: 'Timeline' },
  { code: 'G', label: 'G', action: 'Move / Grab gizmo in 3D Orbit view', category: 'Transform' },
  { code: 'E', label: 'E', action: 'Rotate gizmo in 3D Orbit view', category: 'Transform' },
  { code: 'S', label: 'S', action: 'Scale gizmo in 3D Orbit view', category: 'Transform' },
  { code: 'Z', label: 'Z', action: 'Toggle wireframe viewport shading', category: 'Viewport' },
  { code: 'V', label: 'V', action: 'Select, move, and rotate tool', category: 'Viewport' },
  { code: 'W', label: 'W', action: 'Draw wall tool in floor plan', category: 'Viewport' },
  { code: 'R', label: 'R', action: 'Draw road tool in floor plan', category: 'Viewport' },
  { code: 'M', label: 'M', action: 'Measure distance tool', category: 'Viewport' },
  { code: '?', label: '?', action: 'Open or close the in-app User Guide', category: 'Help' },
];

export const ShortcutsLab: React.FC = () => {
  const [filter, setFilter] = useState<ShortcutCategory>('all');
  const [query, setQuery] = useState('');
  const [activeKey, setActiveKey] = useState(LIVE_KEY_MAP[0]);
  const [pressedCode, setPressedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Real keyboard press listener (ignored while typing inside an input/textarea)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }

      const normalized =
        e.code === 'Space'
          ? 'Space'
          : e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === '?'
            ? e.key
            : e.key.toUpperCase();

      const matched = LIVE_KEY_MAP.find((k) => k.code === normalized);
      if (matched) {
        setActiveKey(matched);
        setPressedCode(matched.code);
        window.setTimeout(() => setPressedCode((p) => (p === matched.code ? null : p)), 220);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SHORTCUTS_LIST.filter((item) => {
      const matchCat = filter === 'all' || item.category === filter;
      const matchQ =
        !q || item.key.toLowerCase().includes(q) || item.action.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [filter, query]);

  const handleCopySheet = () => {
    const md = [
      '# Sraonex Studio Keyboard Shortcuts',
      '',
      '| Key | Action | Category |',
      '| --- | --- | --- |',
      ...SHORTCUTS_LIST.map((s) => `| \`${s.key}\` | ${s.action} | ${s.category} |`),
    ].join('\n');
    navigator.clipboard?.writeText(md).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-10">
      {/* Live Interactive Keycap Tester */}
      <div className="rounded-2xl border border-[#1E1E22] bg-[#111114] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
            <Keyboard className="h-4 w-4 text-[#E07A2E]" />
            <span>Press any key below on your keyboard — or click a keycap</span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeKey.code}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="text-xs text-[#E4E4E7]"
            >
              <span className="font-mono-tabular text-[#E07A2E] mr-2">{activeKey.label}</span>
              <span>{activeKey.action}</span>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex flex-wrap gap-2">
          {LIVE_KEY_MAP.map((item) => {
            const isActive = activeKey.code === item.code;
            const isPressed = pressedCode === item.code;
            return (
              <motion.button
                key={item.code}
                type="button"
                onClick={() => {
                  setActiveKey(item);
                  setPressedCode(item.code);
                  window.setTimeout(() => setPressedCode((p) => (p === item.code ? null : p)), 180);
                }}
                animate={{
                  y: isPressed ? 3 : 0,
                  scale: isPressed ? 0.94 : 1,
                }}
                whileHover={{ y: -2 }}
                transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                className={`min-w-[46px] rounded-lg border px-3.5 py-2.5 text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#E07A2E] bg-white text-[#09090B]'
                    : 'border-[#27272E] bg-[#18181C] text-[#D4D4D8] hover:border-[#3F3F48]'
                }`}
              >
                {item.label}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Search, filter & export row */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter shortcuts…"
            className="w-full rounded-lg border border-[#222228] bg-[#111114] pl-9 pr-3 py-2 text-xs text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#52525B]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E1E22] bg-[#111114] p-1"
            role="tablist"
            aria-label="Shortcut category"
          >
            {([
              ['all', 'All'],
              ['viewport', 'Viewport'],
              ['transform', 'Transform'],
              ['timeline', 'Timeline'],
            ] as [ShortcutCategory, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  filter === id ? 'text-[#09090B]' : 'text-[#8A8A93] hover:text-white'
                }`}
              >
                {filter === id && (
                  <motion.span
                    layoutId="shortcutsLabTab"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-white"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopySheet}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#222228] bg-[#111114] hover:border-[#3F3F48] px-3 py-2 text-xs text-[#D4D4D8] cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy sheet'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#222228] bg-[#111114] hover:border-[#3F3F48] px-3 py-2 text-xs text-[#D4D4D8] cursor-pointer whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Clean aligned 2-column list */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${filter}-${query}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
          className="grid gap-x-12 divide-y divide-[#1A1A1E] border-y border-[#1E1E22] md:grid-cols-2"
        >
          {filtered.map((entry) => (
            <div
              key={entry.key}
              className="flex items-center justify-between gap-4 py-3.5 text-sm"
            >
              <span className="text-[#A1A1AA]">{entry.action}</span>
              <kbd className="rounded-md border border-[#27272E] bg-[#111114] px-2.5 py-1 font-mono-tabular text-[11px] font-medium text-white whitespace-nowrap shrink-0">
                {entry.key}
              </kbd>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="col-span-2 py-8 text-center text-xs text-[#71717A]">
              No shortcuts match &ldquo;{query}&rdquo;.
            </p>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
