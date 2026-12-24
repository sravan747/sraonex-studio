import { AnamorphicFactor, AspectRatioPreset, CameraSensor } from '../types/previs';

export const CAMERA_SENSORS: CameraSensor[] = [
  {
    id: 'arri-alexa-35',
    brand: 'ARRI',
    model: 'ALEXA 35',
    formatName: 'Super 35 Open Gate',
    widthMm: 27.99,
    heightMm: 19.22,
    cocMm: 0.021,
    nativeIso: 800,
  },
  {
    id: 'arri-alexa-mini-lf',
    brand: 'ARRI',
    model: 'ALEXA Mini LF',
    formatName: 'Large Format Open Gate',
    widthMm: 36.7,
    heightMm: 25.54,
    cocMm: 0.029,
    nativeIso: 800,
  },
  {
    id: 'red-v-raptor-vv',
    brand: 'RED',
    model: 'V-RAPTOR 8K VV',
    formatName: 'Vista Vision',
    widthMm: 40.96,
    heightMm: 21.6,
    cocMm: 0.03,
    nativeIso: 800,
  },
  {
    id: 'sony-venice-2',
    brand: 'Sony',
    model: 'VENICE 2 8K',
    formatName: 'Full Frame 36x24',
    widthMm: 36.0,
    heightMm: 24.0,
    cocMm: 0.029,
    nativeIso: 800,
  },
  {
    id: 'blackmagic-12k',
    brand: 'Blackmagic',
    model: 'URSA Mini Pro 12K',
    formatName: 'Super 35 17:9',
    widthMm: 27.03,
    heightMm: 14.25,
    cocMm: 0.02,
    nativeIso: 800,
  },
  {
    id: 'canon-c70',
    brand: 'Canon',
    model: 'EOS C70',
    formatName: 'Super 35 DGO',
    widthMm: 26.2,
    heightMm: 13.8,
    cocMm: 0.019,
    nativeIso: 800,
  },
  {
    id: 'panasonic-gh6',
    brand: 'Panasonic',
    model: 'LUMIX GH6',
    formatName: 'Micro Four Thirds',
    widthMm: 17.3,
    heightMm: 13.0,
    cocMm: 0.015,
    nativeIso: 250,
  },
  {
    id: 'arri-416-s16',
    brand: 'ARRI',
    model: 'Arriflex 416',
    formatName: 'Super 16mm Film',
    widthMm: 12.52,
    heightMm: 7.41,
    cocMm: 0.011,
    nativeIso: 500,
  },
  {
    id: 'imax-1570-film',
    brand: 'IMAX',
    model: '15/70mm Film',
    formatName: 'Large Format 15-Perf',
    widthMm: 70.41,
    heightMm: 52.63,
    cocMm: 0.058,
    nativeIso: 500,
  },
  {
    id: 'dslr-fullframe',
    brand: 'Mirrorless',
    model: 'Full Frame 3:2',
    formatName: '35mm Stills / Video',
    widthMm: 36.0,
    heightMm: 24.0,
    cocMm: 0.03,
    nativeIso: 400,
  },
  {
    id: 'smartphone-13',
    brand: 'Mobile',
    model: 'Smartphone 1/1.3"',
    formatName: 'Vertical / Reel Sensor',
    widthMm: 9.8,
    heightMm: 7.3,
    cocMm: 0.008,
    nativeIso: 100,
  },
  {
    id: 'drone-43-cinema',
    brand: 'Aerial',
    model: 'Drone 4/3 Cinema',
    formatName: 'Micro Four Thirds Aerial',
    widthMm: 17.3,
    heightMm: 13.0,
    cocMm: 0.015,
    nativeIso: 400,
  },
  {
    id: 'action-cctv-wide',
    brand: 'Compact',
    model: 'Action / CCTV Wide',
    formatName: '1/2.3" Ultra-Wide',
    widthMm: 6.17,
    heightMm: 4.55,
    cocMm: 0.005,
    nativeIso: 200,
  },
];

export const FOCAL_LENGTH_PRESETS = [
  14, 18, 21, 24, 28, 32, 35, 40, 50, 65, 75, 85, 100, 135, 180,
];

export const T_STOP_PRESETS = [1.4, 2.0, 2.8, 4.0, 5.6, 8.0, 11.0, 16.0, 22.0];

export const ASPECT_RATIO_VALUES: Record<AspectRatioPreset, number> = {
  '2.76:1': 2.76,
  '2.39:1': 2.39,
  '2.00:1': 2.0,
  '1.85:1': 1.85,
  '16:9': 16 / 9,
  '1.66:1': 1.66,
  '1.50:1': 1.5,
  '1.43:1': 1.43,
  '1.37:1': 1.37,
  '1.33:1': 4 / 3,
  '1:1': 1.0,
  '4:5': 4 / 5,
  '9:16': 9 / 16,
};

export interface AspectRatioOption {
  value: AspectRatioPreset;
  label: string;
}

export const ASPECT_RATIO_OPTIONS: AspectRatioOption[] = [
  { value: '2.76:1', label: '2.76:1 Ultra Panavision' },
  { value: '2.39:1', label: '2.39:1 CinemaScope' },
  { value: '2.00:1', label: '2.00:1 Univisium' },
  { value: '1.85:1', label: '1.85:1 Theatrical Flat' },
  { value: '16:9', label: '16:9 Widescreen UHD' },
  { value: '1.66:1', label: '1.66:1 European Flat' },
  { value: '1.50:1', label: '1.50:1 Photo (3:2)' },
  { value: '1.43:1', label: '1.43:1 IMAX Film' },
  { value: '1.37:1', label: '1.37:1 Academy' },
  { value: '1.33:1', label: '1.33:1 Standard (4:3)' },
  { value: '1:1', label: '1:1 Square' },
  { value: '4:5', label: '4:5 Social Portrait' },
  { value: '9:16', label: '9:16 Vertical Reel' },
];

export interface CameraTypePreset {
  id: string;
  label: string;
  shortLabel: string;
  summary: string;
  sensorId: string;
  focalLength: number;
  anamorphic: AnamorphicFactor;
  aspectRatio: AspectRatioPreset;
  tStop: number;
  iso: number;
  shutterAngle: number;
  heightM: number;
  tiltDeg: number;
  rigType: 'tripod' | 'steadicam' | 'dolly' | 'crane' | 'car_mount';
  colorMode: 'color' | 'warm_film' | 'cool_night' | 'bw_noir';
}

export const CAMERA_TYPE_PRESETS: CameraTypePreset[] = [
  {
    id: 'cinema_35',
    label: 'Cinema 35mm',
    shortLabel: 'Cinema',
    summary: 'Super 35 ARRI ALEXA 35 · 35mm · 2.39:1 Scope',
    sensorId: 'arri-alexa-35',
    focalLength: 35,
    anamorphic: 1.0,
    aspectRatio: '2.39:1',
    tStop: 2.8,
    iso: 800,
    shutterAngle: 180,
    heightM: 1.55,
    tiltDeg: 0,
    rigType: 'tripod',
    colorMode: 'color',
  },
  {
    id: 'anamorphic_2x',
    label: 'Anamorphic 2x',
    shortLabel: 'Anamorphic',
    summary: 'Large Format · 40mm 2.0x squeeze · 2.39:1 Dolly',
    sensorId: 'arri-alexa-mini-lf',
    focalLength: 40,
    anamorphic: 2.0,
    aspectRatio: '2.39:1',
    tStop: 2.0,
    iso: 800,
    shutterAngle: 180,
    heightM: 1.45,
    tiltDeg: 0,
    rigType: 'dolly',
    colorMode: 'color',
  },
  {
    id: 'imax_70',
    label: 'IMAX 70mm',
    shortLabel: 'IMAX 70',
    summary: '15/70mm Large Format · 50mm · 1.43:1 Tall',
    sensorId: 'imax-1570-film',
    focalLength: 50,
    anamorphic: 1.0,
    aspectRatio: '1.43:1',
    tStop: 4.0,
    iso: 500,
    shutterAngle: 180,
    heightM: 1.65,
    tiltDeg: 0,
    rigType: 'tripod',
    colorMode: 'color',
  },
  {
    id: 'film_16mm',
    label: 'Super 16mm',
    shortLabel: '16mm Film',
    summary: 'Arriflex 416 · 25mm · 1.66:1 Warm Film',
    sensorId: 'arri-416-s16',
    focalLength: 25,
    anamorphic: 1.0,
    aspectRatio: '1.66:1',
    tStop: 2.8,
    iso: 500,
    shutterAngle: 180,
    heightM: 1.5,
    tiltDeg: 0,
    rigType: 'steadicam',
    colorMode: 'warm_film',
  },
  {
    id: 'dslr_32',
    label: 'DSLR / Mirror',
    shortLabel: 'DSLR 3:2',
    summary: 'Full Frame 3:2 · 50mm T2.0 · 1.50:1',
    sensorId: 'dslr-fullframe',
    focalLength: 50,
    anamorphic: 1.0,
    aspectRatio: '1.50:1',
    tStop: 2.0,
    iso: 400,
    shutterAngle: 180,
    heightM: 1.55,
    tiltDeg: 0,
    rigType: 'tripod',
    colorMode: 'color',
  },
  {
    id: 'phone_vertical',
    label: 'Phone Vertical',
    shortLabel: '9:16 Phone',
    summary: 'Smartphone 1/1.3" · 24mm eq · 9:16 Reel',
    sensorId: 'smartphone-13',
    focalLength: 24,
    anamorphic: 1.0,
    aspectRatio: '9:16',
    tStop: 1.8,
    iso: 100,
    shutterAngle: 180,
    heightM: 1.5,
    tiltDeg: 0,
    rigType: 'steadicam',
    colorMode: 'color',
  },
  {
    id: 'drone_aerial',
    label: 'Drone Aerial',
    shortLabel: 'Drone',
    summary: '4/3 Aerial Gimbal · 24mm · 16:9 High Angle',
    sensorId: 'drone-43-cinema',
    focalLength: 24,
    anamorphic: 1.0,
    aspectRatio: '16:9',
    tStop: 2.8,
    iso: 400,
    shutterAngle: 180,
    heightM: 5.5,
    tiltDeg: -22,
    rigType: 'crane',
    colorMode: 'color',
  },
  {
    id: 'action_cctv',
    label: 'Action / CCTV',
    shortLabel: 'Wide CCTV',
    summary: 'Ultra-Wide 14mm · 4:3 High Corner Security',
    sensorId: 'action-cctv-wide',
    focalLength: 14,
    anamorphic: 1.0,
    aspectRatio: '1.33:1',
    tStop: 4.0,
    iso: 800,
    shutterAngle: 180,
    heightM: 2.9,
    tiltDeg: -25,
    rigType: 'car_mount',
    colorMode: 'cool_night',
  },
];


export function getSensorById(id: string): CameraSensor {
  return CAMERA_SENSORS.find((s) => s.id === id) ?? CAMERA_SENSORS[0];
}

export interface OpticalMetrics {
  hFovDeg: number;
  vFovDeg: number;
  dFovDeg: number;
  effectiveWidthMm: number;
  effectiveHeightMm: number;
  eq35mm: number;
}

export function calculateOpticalFOV(
  sensorId: string,
  focalLengthMm: number,
  anamorphic: AnamorphicFactor,
  aspectRatio: AspectRatioPreset
): OpticalMetrics {
  const sensor = getSensorById(sensorId);
  const targetRatio = ASPECT_RATIO_VALUES[aspectRatio];

  // With anamorphic squeeze, horizontal capture widens by the squeeze factor
  const sensorNativeRatio = (sensor.widthMm * anamorphic) / sensor.heightMm;

  let activeWidth = sensor.widthMm;
  let activeHeight = sensor.heightMm;

  if (targetRatio > sensorNativeRatio) {
    // Cropped vertically to achieve wider aspect ratio
    activeHeight = (sensor.widthMm * anamorphic) / targetRatio;
  } else {
    // Cropped horizontally for narrower aspect ratio (e.g. 1.33:1 or 9:16)
    activeWidth = (sensor.heightMm * targetRatio) / anamorphic;
  }

  const effectiveHorizontalWidth = activeWidth * anamorphic;
  const hFovRad = 2 * Math.atan(effectiveHorizontalWidth / (2 * focalLengthMm));
  const vFovRad = 2 * Math.atan(activeHeight / (2 * focalLengthMm));
  const diag = Math.hypot(effectiveHorizontalWidth, activeHeight);
  const dFovRad = 2 * Math.atan(diag / (2 * focalLengthMm));

  const eq35mm = focalLengthMm * (36 / effectiveHorizontalWidth);

  return {
    hFovDeg: (hFovRad * 180) / Math.PI,
    vFovDeg: (vFovRad * 180) / Math.PI,
    dFovDeg: (dFovRad * 180) / Math.PI,
    effectiveWidthMm: effectiveHorizontalWidth,
    effectiveHeightMm: activeHeight,
    eq35mm,
  };
}

export interface DepthOfFieldMetrics {
  nearM: number;
  farM: number | null; // null = infinity
  totalM: number | null;
  hyperfocalM: number;
}

export function calculateDepthOfField(
  sensorId: string,
  focalLengthMm: number,
  tStop: number,
  focusDistanceM: number
): DepthOfFieldMetrics {
  const sensor = getSensorById(sensorId);
  const f = focalLengthMm;
  const N = tStop;
  const c = sensor.cocMm;
  const sMm = Math.max(300, focusDistanceM * 1000);

  // Hyperfocal distance in mm
  const hMm = (f * f) / (N * c) + f;
  const nearMm = (sMm * (hMm - f)) / (hMm + sMm - 2 * f);
  const denom = hMm - sMm;
  const farMm = denom > 0 ? (sMm * (hMm - f)) / denom : null;

  return {
    nearM: Math.max(0.1, nearMm / 1000),
    farM: farMm !== null ? farMm / 1000 : null,
    totalM: farMm !== null ? (farMm - nearMm) / 1000 : null,
    hyperfocalM: hMm / 1000,
  };
}

export function kelvinToHex(kelvin: number): string {
  const temp = Math.max(1800, Math.min(10000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  const clamp = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');

  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

export function estimateShotSize(focalLengthMm: number, distanceM: number): string {
  const eq = focalLengthMm;
  // Approximate vertical span at distance for Super 35
  const vSpan = (distanceM * 18.7) / Math.max(10, eq);
  if (vSpan < 0.35) return 'ECU (Extreme Close-Up)';
  if (vSpan < 0.65) return 'CU (Close-Up)';
  if (vSpan < 1.05) return 'MCU (Medium Close-Up)';
  if (vSpan < 1.55) return 'MS (Medium Shot)';
  if (vSpan < 2.2) return 'MLS (Medium Long)';
  if (vSpan < 3.5) return 'WS (Wide Shot)';
  return 'EWS (Extreme Wide)';
}
