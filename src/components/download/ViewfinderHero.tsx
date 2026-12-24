import React, { useState } from 'react';
import { motion } from 'framer-motion';
import heroImg from '../../assets/images/sraonex_desktop_hero_1797868933697.jpg';

type LensMm = 24 | 35 | 50 | 85;
type PreviewRatio = '2.76:1' | '2.39:1' | '16:9' | '1.43:1' | '4:3' | '9:16';

const LENS_OPTIONS: LensMm[] = [24, 35, 50, 85];
const RATIO_OPTIONS: PreviewRatio[] = ['2.76:1', '2.39:1', '16:9', '1.43:1', '4:3', '9:16'];

const CAMERA_RIG_SHORTCUTS: { label: string; lens: LensMm; ratio: PreviewRatio }[] = [
  { label: 'Cinema 35mm', lens: 35, ratio: '2.39:1' },
  { label: 'IMAX 70mm', lens: 50, ratio: '1.43:1' },
  { label: 'Phone 9:16', lens: 24, ratio: '9:16' },
  { label: 'Drone 16:9', lens: 24, ratio: '16:9' },
];

function getMatteScales(ratio: PreviewRatio): { topBottom: number; leftRight: number } {
  const containerRatio = 16 / 9;
  const numericMap: Record<PreviewRatio, number> = {
    '2.76:1': 2.76,
    '2.39:1': 2.39,
    '16:9': 16 / 9,
    '1.43:1': 1.43,
    '4:3': 4 / 3,
    '9:16': 9 / 16,
  };
  const target = numericMap[ratio];
  if (target > containerRatio) {
    const visibleFrac = containerRatio / target;
    return { topBottom: (1 - visibleFrac) / 2, leftRight: 0 };
  }
  if (target < containerRatio) {
    const visibleFrac = target / containerRatio;
    return { topBottom: 0, leftRight: (1 - visibleFrac) / 2 };
  }
  return { topBottom: 0, leftRight: 0 };
}

interface ViewfinderHeroProps {
  parallaxY: number;
  onOpenStudio: () => void;
}

export const ViewfinderHero: React.FC<ViewfinderHeroProps> = ({ parallaxY, onOpenStudio }) => {
  const [lens, setLens] = useState<LensMm>(35);
  const [ratio, setRatio] = useState<PreviewRatio>('2.39:1');
  const [showGrid, setShowGrid] = useState(true);
  const [imgFailed, setImgFailed] = useState(false);

  const opticalScale = Number((1 + ((lens - 24) / 100) * 0.72).toFixed(3));
  const { topBottom, leftRight } = getMatteScales(ratio);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#1E1E22] bg-[#111114] p-1"
          role="group"
          aria-label="Quick camera body preview"
        >
          {CAMERA_RIG_SHORTCUTS.map((cam) => {
            const active = cam.lens === lens && cam.ratio === ratio;
            return (
              <button
                key={cam.label}
                type="button"
                onClick={() => {
                  setLens(cam.lens);
                  setRatio(cam.ratio);
                }}
                className={`relative rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'text-[#09090B]' : 'text-[#8A8A93] hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="heroCamPresetBg"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-white"
                  />
                )}
                <span className="relative z-10">{cam.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenStudio}
          className="text-xs text-[#8A8A93] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          Try live in Studio
        </button>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-[#1E1E22] bg-[#0D0D10]">
        <div className="relative aspect-video w-full overflow-hidden">
          {imgFailed ? (
            <div className="flex h-full w-full items-center justify-center bg-[#111114] px-6 text-center">
              <span className="text-sm text-[#8A8A93]">
                Sraonex Studio 3D cinema pre-visualization stage
              </span>
            </div>
          ) : (
            <motion.img
              src={heroImg}
              alt="Sraonex Studio 3D cinema soundstage pre-visualization frame with camera dolly and warm tungsten lighting"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              animate={{ scale: opticalScale, y: parallaxY }}
              transition={{ type: 'spring', stiffness: 170, damping: 24, mass: 0.9 }}
              className="h-full w-full object-cover will-change-transform"
            />
          )}

          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/20 to-transparent"
            aria-hidden="true"
          />

          <motion.div
            aria-hidden="true"
            animate={{ scaleY: topBottom / 0.5 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className="pointer-events-none absolute inset-x-0 top-0 h-1/2 origin-top bg-black/92"
          />
          <motion.div
            aria-hidden="true"
            animate={{ scaleY: topBottom / 0.5 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 origin-bottom bg-black/92"
          />
          <motion.div
            aria-hidden="true"
            animate={{ scaleX: leftRight / 0.5 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 origin-left bg-black/92"
          />
          <motion.div
            aria-hidden="true"
            animate={{ scaleX: leftRight / 0.5 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className="pointer-events-none absolute inset-y-0 right-0 w-1/2 origin-right bg-black/92"
          />

          <motion.div
            aria-hidden="true"
            animate={{ opacity: showGrid ? 1 : 0 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none absolute inset-0"
          >
            <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/15" />
            <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/15" />
            <div className="absolute top-1/3 left-0 right-0 h-px bg-white/15" />
            <div className="absolute top-2/3 left-0 right-0 h-px bg-white/15" />
            <div className="absolute left-1/2 top-1/2 h-3.5 w-px -translate-x-1/2 -translate-y-1/2 bg-[#E07A2E]/90" />
            <div className="absolute left-1/2 top-1/2 h-px w-3.5 -translate-x-1/2 -translate-y-1/2 bg-[#E07A2E]/90" />
          </motion.div>

          <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono-tabular text-white/90">
            <span>{lens}mm · {ratio}</span>
            <span className="hidden sm:inline text-white/60">Optical framing preview</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center rounded-lg border border-[#1E1E22] bg-[#111114] p-0.5"
            role="group"
            aria-label="Preview lens focal length"
          >
            {LENS_OPTIONS.map((mm) => (
              <button
                key={mm}
                type="button"
                onClick={() => setLens(mm)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
                  lens === mm ? 'bg-[#232329] text-white font-medium' : 'text-[#71717A] hover:text-white'
                }`}
              >
                {mm}mm
              </button>
            ))}
          </div>

          <div
            className="inline-flex flex-wrap items-center rounded-lg border border-[#1E1E22] bg-[#111114] p-0.5"
            role="group"
            aria-label="Preview aspect ratio mask"
          >
            {RATIO_OPTIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRatio(r)}
                className={`rounded-md px-2 py-1 text-[11px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
                  ratio === r ? 'bg-[#232329] text-white font-medium' : 'text-[#71717A] hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowGrid((prev) => !prev)}
          className="px-2 py-1 text-[11px] text-[#8A8A93] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          {showGrid ? 'Hide grid' : 'Show grid'}
        </button>
      </div>
    </div>
  );
};
