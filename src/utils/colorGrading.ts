import {
  CameraColorMode,
  CameraElement,
  ColorGradeSettings,
  DEFAULT_COLOR_GRADE,
} from '../types/previs';

export interface ColorModeMeta {
  id: CameraColorMode;
  label: string;
  shortLabel: string;
  isMonochrome: boolean;
  description: string;
  defaultGrade: Partial<ColorGradeSettings>;
  baseFilter: {
    grayscale: number;
    sepia: number;
    hueRotate: number;
    contrastMul: number;
    saturateMul: number;
    brightnessMul: number;
  };
}

export const COLOR_MODE_PRESETS: Record<CameraColorMode, ColorModeMeta> = {
  color: {
    id: 'color',
    label: 'Rec.709 Natural Color',
    shortLabel: 'Color',
    isMonochrome: false,
    description: 'Clean cinema color pipeline',
    defaultGrade: {},
    baseFilter: {
      grayscale: 0,
      sepia: 0,
      hueRotate: 0,
      contrastMul: 1,
      saturateMul: 1,
      brightnessMul: 1,
    },
  },
  bw_noir: {
    id: 'bw_noir',
    label: 'B&W Monochrome Noir',
    shortLabel: 'B&W Noir',
    isMonochrome: true,
    description: 'Classic silver-halide monochrome with deep blacks',
    defaultGrade: { contrast: 1.24, vignette: 0.36 },
    baseFilter: {
      grayscale: 1,
      sepia: 0,
      hueRotate: 0,
      contrastMul: 1.12,
      saturateMul: 0,
      brightnessMul: 0.96,
    },
  },
  bw_contrast: {
    id: 'bw_contrast',
    label: 'B&W High-Key Punch',
    shortLabel: 'B&W Punch',
    isMonochrome: true,
    description: 'Crisp high-contrast monochrome stock',
    defaultGrade: { contrast: 1.38, vignette: 0.22 },
    baseFilter: {
      grayscale: 1,
      sepia: 0,
      hueRotate: 0,
      contrastMul: 1.22,
      saturateMul: 0,
      brightnessMul: 1.04,
    },
  },
  warm_film: {
    id: 'warm_film',
    label: 'Warm Kodak 2383',
    shortLabel: 'Warm Film',
    isMonochrome: false,
    description: 'Rich golden highlights and filmic shadow roll-off',
    defaultGrade: { temperature: 16, saturation: 1.08, contrast: 1.08 },
    baseFilter: {
      grayscale: 0,
      sepia: 0.16,
      hueRotate: -4,
      contrastMul: 1.06,
      saturateMul: 1.08,
      brightnessMul: 1.01,
    },
  },
  teal_orange: {
    id: 'teal_orange',
    label: 'Blockbuster Teal & Amber',
    shortLabel: 'Teal/Amber',
    isMonochrome: false,
    description: 'Cool shadow separation with warm skin accents',
    defaultGrade: { contrast: 1.14, saturation: 1.16, temperature: 6 },
    baseFilter: {
      grayscale: 0,
      sepia: 0.08,
      hueRotate: -8,
      contrastMul: 1.1,
      saturateMul: 1.18,
      brightnessMul: 1,
    },
  },
  bleach_bypass: {
    id: 'bleach_bypass',
    label: 'Bleach Bypass ENR',
    shortLabel: 'Bleach',
    isMonochrome: false,
    description: 'Silver-retained desaturated gritty contrast',
    defaultGrade: { contrast: 1.3, saturation: 0.52, vignette: 0.32 },
    baseFilter: {
      grayscale: 0,
      sepia: 0.04,
      hueRotate: 0,
      contrastMul: 1.22,
      saturateMul: 0.55,
      brightnessMul: 0.98,
    },
  },
  cool_night: {
    id: 'cool_night',
    label: 'Tungsten / Moonlit Cool',
    shortLabel: 'Cool Night',
    isMonochrome: false,
    description: 'Crisp blue-hour night exterior look',
    defaultGrade: { temperature: -24, contrast: 1.1, exposure: -0.1 },
    baseFilter: {
      grayscale: 0,
      sepia: 0,
      hueRotate: 8,
      contrastMul: 1.06,
      saturateMul: 0.92,
      brightnessMul: 0.96,
    },
  },
};

export const COLOR_MODE_LIST: ColorModeMeta[] = Object.values(COLOR_MODE_PRESETS);

export function getEffectiveGrade(cam: CameraElement | null | undefined): {
  mode: CameraColorMode;
  grade: ColorGradeSettings;
} {
  const mode: CameraColorMode = cam?.colorMode ?? 'color';
  const grade: ColorGradeSettings = {
    ...DEFAULT_COLOR_GRADE,
    ...(cam?.colorGrade ?? {}),
  };
  return { mode, grade };
}

/**
 * Generates a compositor/Canvas2D filter string for 60fps hardware-accelerated
 * color mode & grading preview and identical snapshot/video export burn-in.
 */
export function buildCssFilterString(
  mode: CameraColorMode = 'color',
  grade: ColorGradeSettings = DEFAULT_COLOR_GRADE
): string {
  const preset = COLOR_MODE_PRESETS[mode] ?? COLOR_MODE_PRESETS.color;
  const bf = preset.baseFilter;

  const brightness = Math.max(
    0.25,
    Math.min(2.4, bf.brightnessMul * Math.pow(2, grade.exposure * 0.45))
  );
  const contrast = Math.max(0.4, Math.min(2.2, bf.contrastMul * grade.contrast));
  const saturate = preset.isMonochrome
    ? 0
    : Math.max(0, Math.min(2.2, bf.saturateMul * grade.saturation));

  // Temperature shift approximated cleanly with sepia + hue-rotate for GPU-composited zero-lag
  const warmRatio = Math.max(0, grade.temperature / 50);
  const coolRatio = Math.max(0, -grade.temperature / 50);
  const sepia = preset.isMonochrome
    ? 0
    : Math.min(0.65, bf.sepia + warmRatio * 0.24);
  const hueRotate = bf.hueRotate + grade.tint * 0.65 - warmRatio * 6 + coolRatio * 14;

  const parts: string[] = [];
  if (Math.abs(brightness - 1) > 0.01) parts.push(`brightness(${brightness.toFixed(3)})`);
  if (Math.abs(contrast - 1) > 0.01) parts.push(`contrast(${contrast.toFixed(3)})`);
  if (preset.isMonochrome) {
    parts.push('grayscale(1)');
  } else if (Math.abs(saturate - 1) > 0.01) {
    parts.push(`saturate(${saturate.toFixed(3)})`);
  }
  if (sepia > 0.01) parts.push(`sepia(${sepia.toFixed(3)})`);
  if (Math.abs(hueRotate) > 0.5 && !preset.isMonochrome) {
    parts.push(`hue-rotate(${hueRotate.toFixed(1)}deg)`);
  }

  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function computeCameraExposure(cam: CameraElement): number {
  const evShift =
    Math.log2(cam.iso / 800) -
    2 * Math.log2(cam.tStop / 2.8) -
    cam.ndStops +
    Math.log2(cam.shutterAngle / 180);
  const gradeExp = cam.colorGrade?.exposure ?? 0;
  return Math.max(0.32, Math.min(2.8, 1.05 * Math.pow(2, (evShift + gradeExp * 0.6) * 0.35)));
}
