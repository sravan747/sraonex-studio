import {
  AnamorphicFactor,
  AspectRatioPreset,
  CameraColorMode,
  ColorGradeSettings,
  DEFAULT_COLOR_GRADE,
  DeviceAiSettings,
  EnvironmentPreset,
  FloorMaterial,
  Keyframe,
  PrevisProject,
  PropType,
  RoadSegment,
  SceneElement,
  WallSegment,
  WallType,
} from '../types/previs';
import { PROP_ASSET_CATALOG } from '../data/assetCatalog';

const STORAGE_KEY = 'sraonex_studio_project_v1';
const THEME_KEY = 'sraonex_theme_v1';
const UI_MOOD_KEY = 'sraonex_ui_mood_v1';
const AI_KEY_STORAGE = 'sraonex_device_ai_v1';
const BYOK_KEY_STORAGE = 'sraonex_byok_gemini_v1';
const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB strict cap

export function cleanText(val: unknown, fallback: string, maxLen = 80): string {
  if (typeof val !== 'string') return fallback;
  const stripped = val.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  return stripped.slice(0, maxLen) || fallback;
}

export function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function cleanHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)) return val;
  return fallback;
}

export function cleanId(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^[a-zA-Z0-9_-]{1,48}$/.test(val)) return val;
  return fallback;
}

const VALID_ASPECTS = new Set<AspectRatioPreset>([
  '2.76:1',
  '2.39:1',
  '2.00:1',
  '1.85:1',
  '16:9',
  '1.66:1',
  '1.50:1',
  '1.43:1',
  '1.37:1',
  '1.33:1',
  '1:1',
  '4:5',
  '9:16',
]);
const VALID_ANAMORPHIC = new Set<AnamorphicFactor>([1.0, 1.33, 1.8, 2.0]);
const VALID_ENVS = new Set<EnvironmentPreset>(['soundstage', 'apartment', 'downtown', 'suburbs', 'countryside']);
const VALID_FLOORS = new Set<FloorMaterial>(['hardwood', 'concrete', 'tile', 'carpet', 'asphalt', 'grass']);
const VALID_WALL_TYPES = new Set<WallType>(['solid', 'door', 'window', 'archway']);
const VALID_COLOR_MODES = new Set<CameraColorMode>([
  'color',
  'bw_noir',
  'bw_contrast',
  'warm_film',
  'teal_orange',
  'bleach_bypass',
  'cool_night',
]);
export const VALID_PROP_TYPES = new Set<PropType>(PROP_ASSET_CATALOG.map((p) => p.propType));

export function sanitizeColorGrade(raw: unknown): ColorGradeSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_COLOR_GRADE };
  const r = raw as Record<string, unknown>;
  return {
    exposure: clampNum(r.exposure, -1.5, 1.5, 0),
    contrast: clampNum(r.contrast, 0.5, 1.8, 1),
    saturation: clampNum(r.saturation, 0, 2, 1),
    temperature: clampNum(r.temperature, -50, 50, 0),
    tint: clampNum(r.tint, -30, 30, 0),
    vignette: clampNum(r.vignette, 0, 0.9, 0.18),
    grain: clampNum(r.grain, 0, 0.5, 0),
  };
}

export function sanitizeSceneElementsList(rawList: unknown[]): SceneElement[] {
  const elements: SceneElement[] = [];
  for (let i = 0; i < Math.min(rawList.length, 200); i++) {
    const item = rawList[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const id = cleanId(item.id, `el-${i}-${Math.random().toString(36).slice(2, 6)}`);
    const name = cleanText(item.name, `Item ${i + 1}`, 60);
    const x = clampNum(item.x, -80, 80, 0);
    const y = clampNum(item.y, 0, 20, 0);
    const z = clampNum(item.z, -80, 80, 0);
    const rotation = clampNum(item.rotation, -360, 360, 0);

    if (item.kind === 'camera') {
      elements.push({
        kind: 'camera',
        id,
        name,
        label: cleanText(item.label, 'A', 4),
        x,
        y: clampNum(item.y, 0.1, 15, 1.55),
        z,
        rotation,
        tilt: clampNum(item.tilt, -60, 60, 0),
        roll: clampNum(item.roll, -45, 45, 0),
        sensorId: cleanText(item.sensorId, 'arri-alexa-35', 40),
        focalLength: clampNum(item.focalLength, 10, 300, 35),
        anamorphic: VALID_ANAMORPHIC.has(item.anamorphic as AnamorphicFactor)
          ? (item.anamorphic as AnamorphicFactor)
          : 1.0,
        aspectRatio: VALID_ASPECTS.has(item.aspectRatio as AspectRatioPreset)
          ? (item.aspectRatio as AspectRatioPreset)
          : '2.39:1',
        tStop: clampNum(item.tStop, 1.0, 32, 2.8),
        iso: clampNum(item.iso, 50, 51200, 800),
        shutterAngle: clampNum(item.shutterAngle, 15, 360, 180),
        ndStops: clampNum(item.ndStops, 0, 8, 0),
        focusDistance: clampNum(item.focusDistance, 0.3, 100, 4.0),
        color: cleanHex(item.color, '#E07A2E'),
        rigType:
          item.rigType === 'dolly' ||
          item.rigType === 'steadicam' ||
          item.rigType === 'crane' ||
          item.rigType === 'car_mount'
            ? item.rigType
            : 'tripod',
        colorMode: VALID_COLOR_MODES.has(item.colorMode as CameraColorMode)
          ? (item.colorMode as CameraColorMode)
          : 'color',
        colorGrade: sanitizeColorGrade(item.colorGrade),
        lockedToId:
          typeof item.lockedToId === 'string'
            ? cleanId(item.lockedToId, '') || undefined
            : undefined,
        notes: cleanText(item.notes, '', 240),
      });
    } else if (item.kind === 'actor') {
      elements.push({
        kind: 'actor',
        id,
        name,
        x,
        y,
        z,
        rotation,
        pose:
          item.pose === 'walking' || item.pose === 'sitting' || item.pose === 'pointing'
            ? item.pose
            : 'standing',
        gender:
          item.gender === 'woman' || item.gender === 'man' || item.gender === 'child'
            ? item.gender
            : 'man',
        build:
          item.build === 'slim' ||
          item.build === 'athletic' ||
          item.build === 'heavy' ||
          item.build === 'average'
            ? item.build
            : 'average',
        hairStyle:
          item.hairStyle === 'short' ||
          item.hairStyle === 'long' ||
          item.hairStyle === 'bob' ||
          item.hairStyle === 'ponytail' ||
          item.hairStyle === 'bald'
            ? item.hairStyle
            : 'short',
        hairColor: cleanHex(item.hairColor, '#271c15'),
        shirtColor: cleanHex(item.shirtColor, '#c25929'),
        pantsColor: cleanHex(item.pantsColor, '#1f2937'),
        skinTone: cleanHex(item.skinTone, '#e2b693'),
        height: clampNum(item.height, 1.0, 2.2, 1.75),
        headScale:
          typeof item.headScale === 'number'
            ? clampNum(item.headScale, 0.7, 1.5, 1.0)
            : undefined,
        shoulderScale:
          typeof item.shoulderScale === 'number'
            ? clampNum(item.shoulderScale, 0.7, 1.5, 1.0)
            : undefined,
        scaleX:
          typeof item.scaleX === 'number' ? clampNum(item.scaleX, 0.3, 3.0, 1.0) : undefined,
        scaleY:
          typeof item.scaleY === 'number' ? clampNum(item.scaleY, 0.3, 3.0, 1.0) : undefined,
        scaleZ:
          typeof item.scaleZ === 'number' ? clampNum(item.scaleZ, 0.3, 3.0, 1.0) : undefined,
        showEyeline: item.showEyeline === undefined ? true : Boolean(item.showEyeline),
      });
    } else if (item.kind === 'light') {
      elements.push({
        kind: 'light',
        id,
        name,
        x,
        y: clampNum(item.y, 0.2, 15, 2.6),
        z,
        rotation,
        tilt: clampNum(item.tilt, -85, 60, -28),
        fixtureType:
          item.fixtureType === 'led_panel' ||
          item.fixtureType === 'hmi' ||
          item.fixtureType === 'softbox' ||
          item.fixtureType === 'practical'
            ? item.fixtureType
            : 'fresnel',
        colorTemp: clampNum(item.colorTemp, 1800, 10000, 5600),
        intensity: clampNum(item.intensity, 0.1, 8, 2.4),
        beamAngle: clampNum(item.beamAngle, 10, 120, 45),
        color: cleanHex(item.color, '#ffffff'),
      });
    } else if (item.kind === 'prop') {
      elements.push({
        kind: 'prop',
        id,
        name,
        propType: VALID_PROP_TYPES.has(item.propType as PropType)
          ? (item.propType as PropType)
          : 'crate',
        x,
        y,
        z,
        rotation,
        scale: clampNum(item.scale, 0.05, 10.0, 1.0),
        scaleX:
          typeof item.scaleX === 'number' ? clampNum(item.scaleX, 0.05, 10.0, 1.0) : undefined,
        scaleY:
          typeof item.scaleY === 'number' ? clampNum(item.scaleY, 0.05, 10.0, 1.0) : undefined,
        scaleZ:
          typeof item.scaleZ === 'number' ? clampNum(item.scaleZ, 0.05, 10.0, 1.0) : undefined,
        rotX:
          typeof item.rotX === 'number' ? clampNum(item.rotX, -180, 180, 0) : undefined,
        rotZ:
          typeof item.rotZ === 'number' ? clampNum(item.rotZ, -180, 180, 0) : undefined,
        color: cleanHex(item.color, '#785038'),
        metalness:
          typeof item.metalness === 'number' ? clampNum(item.metalness, 0, 1, 0.06) : undefined,
        roughness:
          typeof item.roughness === 'number' ? clampNum(item.roughness, 0.02, 1, 0.72) : undefined,
        opacity:
          typeof item.opacity === 'number' ? clampNum(item.opacity, 0.08, 1, 1) : undefined,
        wireframe: typeof item.wireframe === 'boolean' ? item.wireframe : undefined,
        customMeshId:
          typeof item.customMeshId === 'string'
            ? cleanId(item.customMeshId, '') || undefined
            : undefined,
        customModelName:
          typeof item.customModelName === 'string'
            ? cleanText(item.customModelName, 'Blender Model', 80)
            : undefined,
        meshTriangles:
          typeof item.meshTriangles === 'number'
            ? clampNum(Math.round(item.meshTriangles), 0, 2_000_000, 0)
            : undefined,
        meshDims:
          item.meshDims && typeof item.meshDims === 'object'
            ? {
                w: clampNum((item.meshDims as Record<string, unknown>).w, 0.01, 200, 1),
                h: clampNum((item.meshDims as Record<string, unknown>).h, 0.01, 200, 1),
                d: clampNum((item.meshDims as Record<string, unknown>).d, 0.01, 200, 1),
              }
            : undefined,
      });
    }
  }
  return elements;
}

export function sanitizeWallSegment(w: unknown, idx = 0): WallSegment | null {
  if (!w || typeof w !== 'object') return null;
  const wall = w as Record<string, unknown>;
  return {
    id: cleanId(wall.id, `wall-${idx}-${Math.random().toString(36).slice(2, 6)}`),
    x1: clampNum(wall.x1, -80, 80, 0),
    z1: clampNum(wall.z1, -80, 80, 0),
    x2: clampNum(wall.x2, -80, 80, 2),
    z2: clampNum(wall.z2, -80, 80, 0),
    height: clampNum(wall.height, 0.5, 10, 3.0),
    thickness: clampNum(wall.thickness, 0.08, 1.0, 0.2),
    wallType: VALID_WALL_TYPES.has(wall.wallType as WallType)
      ? (wall.wallType as WallType)
      : 'solid',
    color: cleanHex(wall.color, '#d6d3cd'),
  };
}

export function sanitizeImportedProject(rawText: string): PrevisProject | null {
  if (typeof rawText !== 'string' || rawText.length > MAX_IMPORT_BYTES) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.elements)) return null;

  const elements = sanitizeSceneElementsList(obj.elements);

  const walls: WallSegment[] = Array.isArray(obj.walls)
    ? obj.walls
        .slice(0, 120)
        .map((w, i) => sanitizeWallSegment(w, i))
        .filter((w): w is WallSegment => w !== null)
    : [];

  const roads: RoadSegment[] = Array.isArray(obj.roads)
    ? obj.roads.slice(0, 60).flatMap((r, i) => {
        if (!r || typeof r !== 'object') return [];
        const road = r as Record<string, unknown>;
        return [
          {
            id: cleanId(road.id, `road-${i}`),
            x1: clampNum(road.x1, -80, 80, 0),
            z1: clampNum(road.z1, -80, 80, 0),
            x2: clampNum(road.x2, -80, 80, 10),
            z2: clampNum(road.z2, -80, 80, 0),
            width: clampNum(road.width, 2, 20, 7),
            hasCrosswalk: Boolean(road.hasCrosswalk),
          },
        ];
      })
    : [];

  const keyframes: Keyframe[] = Array.isArray(obj.keyframes)
    ? obj.keyframes.slice(0, 500).flatMap((k, i) => {
        if (!k || typeof k !== 'object') return [];
        const kf = k as Record<string, unknown>;
        return [
          {
            id: cleanId(kf.id, `kf-${i}`),
            elementId: cleanId(kf.elementId, ''),
            time: clampNum(kf.time, 0, 600, 0),
            easing:
              kf.easing === 'linear' || kf.easing === 'easeIn' || kf.easing === 'easeOut'
                ? kf.easing
                : 'easeInOut',
            x: clampNum(kf.x, -80, 80, 0),
            y: clampNum(kf.y, 0, 20, 0),
            z: clampNum(kf.z, -80, 80, 0),
            rotation: clampNum(kf.rotation, -360, 360, 0),
            tilt: typeof kf.tilt === 'number' ? clampNum(kf.tilt, -60, 60, 0) : undefined,
            focalLength:
              typeof kf.focalLength === 'number'
                ? clampNum(kf.focalLength, 10, 300, 35)
                : undefined,
            focusDistance:
              typeof kf.focusDistance === 'number'
                ? clampNum(kf.focusDistance, 0.3, 100, 4)
                : undefined,
            intensity:
              typeof kf.intensity === 'number'
                ? clampNum(kf.intensity, 0.1, 8, 2)
                : undefined,
          },
        ];
      })
    : [];

  return {
    id: cleanId(obj.id, 'proj-imported'),
    name: cleanText(obj.name, 'Imported Studio Scene', 80),
    fps: obj.fps === 25 || obj.fps === 30 ? obj.fps : 24,
    duration: clampNum(obj.duration, 1, 600, 8),
    environment: VALID_ENVS.has(obj.environment as EnvironmentPreset)
      ? (obj.environment as EnvironmentPreset)
      : 'soundstage',
    floorMaterial: VALID_FLOORS.has(obj.floorMaterial as FloorMaterial)
      ? (obj.floorMaterial as FloorMaterial)
      : 'concrete',
    ambientLight: clampNum(obj.ambientLight, 0.05, 1.5, 0.45),
    elements,
    walls,
    roads,
    keyframes,
    updatedAt: Date.now(),
  };
}

export function saveProjectLocal(project: PrevisProject): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadProjectLocal(): PrevisProject | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return sanitizeImportedProject(raw);
  } catch {
    return null;
  }
}

export function saveThemeLocal(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

export function loadThemeLocal(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore
  }
  return 'dark';
}

export type UiMood = 'neumorphism' | 'glassmorphism';

export function saveUiMoodLocal(mood: UiMood): void {
  try {
    localStorage.setItem(UI_MOOD_KEY, mood);
  } catch {
    // Ignore
  }
}

export function loadUiMoodLocal(): UiMood {
  try {
    const saved = localStorage.getItem(UI_MOOD_KEY);
    if (saved === 'neumorphism' || saved === 'glassmorphism') return saved;
  } catch {
    // Ignore
  }
  return 'neumorphism';
}

export function loadDeviceAiSettings(): DeviceAiSettings {
  try {
    const raw = localStorage.getItem(AI_KEY_STORAGE);
    if (!raw) {
      return { isOver18: false, acceptedTerms: false, acceptedAt: null };
    }
    const parsed = JSON.parse(raw) as Partial<DeviceAiSettings>;
    return {
      isOver18: Boolean(parsed.isOver18),
      acceptedTerms: Boolean(parsed.acceptedTerms),
      acceptedAt: typeof parsed.acceptedAt === 'number' ? parsed.acceptedAt : null,
      keyStorageMode: parsed.keyStorageMode === 'local' ? 'local' : 'session',
    };
  } catch {
    return { isOver18: false, acceptedTerms: false, acceptedAt: null, keyStorageMode: 'session' };
  }
}

export function saveDeviceAiSettings(settings: DeviceAiSettings): void {
  try {
    localStorage.setItem(AI_KEY_STORAGE, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function clearDeviceAiKey(): void {
  try {
    localStorage.removeItem(AI_KEY_STORAGE);
    clearByokApiKey();
  } catch {
    // Ignore
  }
}

export function loadByokApiKey(): { key: string; mode: 'session' | 'local' } | null {
  try {
    const sess = sessionStorage.getItem(BYOK_KEY_STORAGE);
    if (sess && sess.trim().length > 0) {
      return { key: sess.trim(), mode: 'session' };
    }
    const loc = localStorage.getItem(BYOK_KEY_STORAGE);
    if (loc && loc.trim().length > 0) {
      return { key: loc.trim(), mode: 'local' };
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function saveByokApiKey(key: string, mode: 'session' | 'local'): void {
  const cleaned = key.trim();
  try {
    sessionStorage.removeItem(BYOK_KEY_STORAGE);
    localStorage.removeItem(BYOK_KEY_STORAGE);
    if (!cleaned) return;
    if (mode === 'local') {
      localStorage.setItem(BYOK_KEY_STORAGE, cleaned);
    } else {
      sessionStorage.setItem(BYOK_KEY_STORAGE, cleaned);
    }
  } catch {
    // Ignore
  }
}

export function clearByokApiKey(): void {
  try {
    sessionStorage.removeItem(BYOK_KEY_STORAGE);
    localStorage.removeItem(BYOK_KEY_STORAGE);
  } catch {
    // Ignore
  }
}

export function maskApiKey(key: string): string {
  const t = key.trim();
  if (!t) return '';
  if (t.length <= 8) return '••••';
  return `${t.slice(0, 4)}••••${t.slice(-4)}`;
}

export function clearLocalWorkspaceDraft(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

const RECENT_COOKIE = 'sraonex_recent';
const PREFS_COOKIE = 'sraonex_prefs';
const CLEAR_ON_CLOSE_KEY = 'sraonex_clear_on_close_v1';

export interface RecentSceneEntry {
  id: string;
  name: string;
  environment: EnvironmentPreset;
  savedAt: number;
}

function readCookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function writeCookieValue(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === 'undefined') return;
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'SameSite=Strict',
  ];
  if (isHttps) parts.push('Secure');
  document.cookie = parts.join('; ');
}

export function loadRecentScenesCookie(): RecentSceneEntry[] {
  try {
    const raw = readCookieValue(RECENT_COOKIE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const entries: RecentSceneEntry[] = [];
    for (const item of parsed.slice(0, 5)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      entries.push({
        id: cleanId(obj.id, `rec-${entries.length}`),
        name: cleanText(obj.name, 'Untitled Scene', 48),
        environment: VALID_ENVS.has(obj.environment as EnvironmentPreset)
          ? (obj.environment as EnvironmentPreset)
          : 'soundstage',
        savedAt: typeof obj.savedAt === 'number' && Number.isFinite(obj.savedAt) ? obj.savedAt : Date.now(),
      });
    }
    return entries;
  } catch {
    return [];
  }
}

export function recordRecentSceneCookie(project: PrevisProject): RecentSceneEntry[] {
  const nextEntry: RecentSceneEntry = {
    id: cleanId(project.id, 'proj-recent'),
    name: cleanText(project.name, 'Studio Scene', 48),
    environment: VALID_ENVS.has(project.environment) ? project.environment : 'soundstage',
    savedAt: Date.now(),
  };
  const existing = loadRecentScenesCookie().filter(
    (e) => e.id !== nextEntry.id && e.name.toLowerCase() !== nextEntry.name.toLowerCase()
  );
  const next = [nextEntry, ...existing].slice(0, 5);
  try {
    writeCookieValue(RECENT_COOKIE, JSON.stringify(next), 60 * 60 * 24 * 14);
  } catch {
    // Ignore cookie write limits
  }
  return next;
}

export function clearRecentScenesCookie(): void {
  writeCookieValue(RECENT_COOKIE, '[]', 0);
}

export function loadClearOnClosePref(): boolean {
  try {
    const cookieVal = readCookieValue(PREFS_COOKIE);
    if (cookieVal) {
      const parsed = JSON.parse(cookieVal) as { clearOnClose?: unknown };
      if (typeof parsed.clearOnClose === 'boolean') return parsed.clearOnClose;
    }
    return localStorage.getItem(CLEAR_ON_CLOSE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveClearOnClosePref(enabled: boolean): void {
  try {
    localStorage.setItem(CLEAR_ON_CLOSE_KEY, enabled ? '1' : '0');
    writeCookieValue(PREFS_COOKIE, JSON.stringify({ clearOnClose: enabled }), 60 * 60 * 24 * 30);
  } catch {
    // Ignore
  }
}

export function downloadProjectJSON(project: PrevisProject): void {
  const safeSlug =
    project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'scene';
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeSlug}.sraonex.json`;
  a.click();
  URL.revokeObjectURL(url);
}
