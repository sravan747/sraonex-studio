import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera } from 'lucide-react';
import { ASPECT_RATIO_VALUES, CAMERA_TYPE_PRESETS } from '../../data/cameraDatabase';

export const CameraRatioMorph: React.FC<{ onOpenStudio: () => void }> = ({ onOpenStudio }) => {
  const [selectedId, setSelectedId] = useState(CAMERA_TYPE_PRESETS[0].id);
  const active =
    CAMERA_TYPE_PRESETS.find((c) => c.id === selectedId) ?? CAMERA_TYPE_PRESETS[0];

  // Fit active aspect ratio cleanly inside a 260x190 preview box
  const ratio = ASPECT_RATIO_VALUES[active.aspectRatio];
  const maxW = 240;
  const maxH = 160;
  const boxW = ratio >= maxW / maxH ? maxW : Math.round(maxH * ratio);
  const boxH = ratio >= maxW / maxH ? Math.round(maxW / ratio) : maxH;

  return (
    <div className="grid gap-8 lg:grid-cols-12 items-stretch">
      {/* Animated morphing viewfinder stage */}
      <div className="lg:col-span-5 rounded-2xl border border-[#1E1E22] bg-[#111114] p-6 flex flex-col justify-between gap-6 min-h-[280px]">
        <div className="flex items-center justify-between text-xs text-[#8A8A93]">
          <span className="inline-flex items-center gap-1.5 text-white font-medium">
            <Camera className="h-3.5 w-3.5 text-[#E07A2E]" />
            {active.label}
          </span>
          <span className="font-mono-tabular text-white">{active.aspectRatio}</span>
        </div>

        <div className="flex-1 flex items-center justify-center py-2">
          <motion.div
            animate={{ width: boxW, height: boxH }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="relative rounded-lg border border-white/60 bg-gradient-to-br from-[#1C1C22] to-[#0D0D10] flex flex-col items-center justify-center overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
          >
            {/* Optical guide lines */}
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/10" />
              <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/10" />
              <div className="absolute top-1/3 left-0 right-0 h-px bg-white/10" />
              <div className="absolute top-2/3 left-0 right-0 h-px bg-white/10" />
              <div className="absolute left-1/2 top-1/2 h-2.5 w-px -translate-x-1/2 -translate-y-1/2 bg-[#E07A2E]" />
              <div className="absolute left-1/2 top-1/2 h-px w-2.5 -translate-x-1/2 -translate-y-1/2 bg-[#E07A2E]" />
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.16 }}
                className="relative z-10 text-center font-mono-tabular"
              >
                <div className="text-sm font-semibold text-white">{active.aspectRatio}</div>
                <div className="text-[10px] text-[#A1A1AA]">{active.focalLength}mm</div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#8A8A93] border-t border-[#1E1E22] pt-3">
          <span>
            T{active.tStop.toFixed(1)} · ISO {active.iso} · {active.heightM.toFixed(1)}m
          </span>
          <button
            type="button"
            onClick={onOpenStudio}
            className="text-white hover:underline underline-offset-4 cursor-pointer font-sans"
          >
            Open live
          </button>
        </div>
      </div>

      {/* Interactive 8-camera list */}
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
        {CAMERA_TYPE_PRESETS.map((cam, idx) => {
          const isSelected = cam.id === active.id;
          return (
            <motion.button
              key={cam.id}
              type="button"
              onClick={() => setSelectedId(cam.id)}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ duration: 0.35, delay: idx * 0.035, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -2, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className={`relative text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-white/70 bg-[#17171C]'
                  : 'border-[#1E1E22] bg-[#111114] hover:border-[#34343C]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-white truncate">{cam.label}</span>
                <span
                  className={`font-mono-tabular text-[11px] shrink-0 ${
                    isSelected ? 'text-[#E07A2E]' : 'text-[#71717A]'
                  }`}
                >
                  {cam.aspectRatio}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#8A8A93] leading-relaxed line-clamp-2">
                {cam.summary}
              </p>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
