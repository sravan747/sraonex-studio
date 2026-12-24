export type AspectRatioPreset =
  | '2.76:1'
  | '2.39:1'
  | '2.00:1'
  | '1.85:1'
  | '16:9'
  | '1.66:1'
  | '1.50:1'
  | '1.43:1'
  | '1.37:1'
  | '1.33:1'
  | '1:1'
  | '4:5'
  | '9:16';

export type AnamorphicFactor = 1.0 | 1.33 | 1.8 | 2.0;

export type RigType = 'tripod' | 'steadicam' | 'dolly' | 'crane' | 'car_mount' | 'drone';

export type CameraColorMode =
  | 'color'
  | 'bw_noir'
  | 'bw_contrast'
  | 'warm_film'
  | 'teal_orange'
  | 'bleach_bypass'
  | 'cool_night';

export interface ColorGradeSettings {
  exposure: number;    // -1.5 to +1.5 stops
  contrast: number;    // 0.6 to 1.6
  saturation: number;  // 0 to 1.8
  temperature: number; // -50 (cool) to +50 (warm)
  tint: number;        // -30 to +30
  vignette: number;    // 0 to 0.85
  grain: number;       // 0 to 0.4
}

export const DEFAULT_COLOR_GRADE: ColorGradeSettings = {
  exposure: 0,
  contrast: 1,
  saturation: 1,
  temperature: 0,
  tint: 0,
  vignette: 0.18,
  grain: 0,
};

export type ActorPose =
  | 'standing'
  | 'walking'
  | 'running'
  | 'waving'
  | 'talking'
  | 'sitting'
  | 'pointing';
export type ActorGender = 'woman' | 'man' | 'child';
export type ActorBuild = 'slim' | 'average' | 'athletic' | 'heavy';
export type ActorHairStyle = 'short' | 'long' | 'bob' | 'ponytail' | 'bald';

export type CameraMotionPreset =
  | 'push_in'
  | 'pull_out'
  | 'truck_left'
  | 'truck_right'
  | 'orbit_arc'
  | 'crane_up'
  | 'rack_focus';

export type LightFixtureType = 'fresnel' | 'led_panel' | 'hmi' | 'softbox' | 'practical';

export type PropType =
  // Cinema Grip & Rigging (12)
  | 'dolly_track'
  | 'dolly_curved'
  | 'jib_crane'
  | 'c_stand'
  | 'neg_flag'
  | 'bounce_board'
  | 'diffusion_frame'
  | 'apple_box'
  | 'sandbag'
  | 'clapperboard'
  | 'monitor_cart'
  | 'truss_tower'
  // Living & Lounge (16)
  | 'sofa'
  | 'sectional_sofa'
  | 'chair'
  | 'armchair'
  | 'coffee_table'
  | 'side_table'
  | 'tv_console'
  | 'flatscreen_tv'
  | 'fireplace'
  | 'bookshelf'
  | 'area_rug'
  | 'floor_plant'
  | 'curtain_drape'
  | 'ottoman'
  | 'standing_mirror'
  | 'upright_piano'
  // Kitchen & Dining (14)
  | 'table'
  | 'dining_chair'
  | 'kitchen_island'
  | 'counter'
  | 'fridge'
  | 'stove_oven'
  | 'bar_stool'
  | 'microwave'
  | 'espresso_machine'
  | 'dining_booth'
  | 'wine_rack'
  | 'kitchen_cabinet'
  | 'kitchen_bin'
  | 'water_cooler'
  // Bedroom & Office (14)
  | 'bed'
  | 'single_bed'
  | 'nightstand'
  | 'wardrobe'
  | 'dresser'
  | 'desk'
  | 'office_chair'
  | 'dual_monitor'
  | 'laptop'
  | 'filing_cabinet'
  | 'conference_table'
  | 'whiteboard'
  | 'printer'
  | 'server_rack'
  // Props, Decor & Music (16)
  | 'table_lamp'
  | 'floor_lamp'
  | 'art_easel'
  | 'coat_rack'
  | 'speaker_tower'
  | 'guitar_stand'
  | 'drum_kit'
  | 'microphone_stand'
  | 'vase_pedestal'
  | 'wall_clock'
  | 'suitcase'
  | 'cardboard_box'
  | 'safe_vault'
  | 'podium'
  | 'trophy_case'
  | 'arcade_cabinet'
  // Architecture & Stage (14)
  | 'pillar'
  | 'concrete_column'
  | 'stairs'
  | 'spiral_stairs'
  | 'glass_partition'
  | 'railing'
  | 'stage_truss'
  | 'acoustic_panel'
  | 'crate'
  | 'pallet'
  | 'steel_barrel'
  | 'barrier_fence'
  | 'scaffolding'
  | 'green_screen'
  // Exterior, Nature & Vehicles (18)
  | 'car'
  | 'suv'
  | 'sports_car'
  | 'pickup_truck'
  | 'motorcycle'
  | 'bicycle'
  | 'bus_stop'
  | 'bench'
  | 'tree'
  | 'pine_tree'
  | 'bush'
  | 'hedge'
  | 'fire_hydrant'
  | 'mailbox'
  | 'traffic_cone'
  | 'dumpster'
  | 'picnic_table'
  | 'streetlight'
  // Blender Primitives & Imported Custom Meshes (9)
  | 'primitive_box'
  | 'primitive_sphere'
  | 'primitive_cylinder'
  | 'primitive_cone'
  | 'primitive_torus'
  | 'primitive_plane'
  | 'primitive_capsule'
  | 'primitive_ring'
  | 'blender_model';

export type WallType = 'solid' | 'door' | 'window' | 'archway';

export type FloorMaterial =
  | 'hardwood'
  | 'concrete'
  | 'tile'
  | 'carpet'
  | 'asphalt'
  | 'grass';

export type EnvironmentPreset =
  | 'soundstage'
  | 'apartment'
  | 'downtown'
  | 'suburbs'
  | 'countryside';

export type EasingType = 'linear' | 'easeInOut' | 'easeIn' | 'easeOut';

export interface CameraSensor {
  id: string;
  brand: string;
  model: string;
  formatName: string;
  widthMm: number;
  heightMm: number;
  cocMm: number;
  nativeIso: number;
}

export interface CameraElement {
  kind: 'camera';
  id: string;
  name: string;
  label: string;
  x: number;
  z: number;
  y: number;
  rotation: number;
  tilt: number;
  roll: number;
  sensorId: string;
  focalLength: number;
  anamorphic: AnamorphicFactor;
  aspectRatio: AspectRatioPreset;
  tStop: number;
  iso: number;
  shutterAngle: number;
  ndStops: number;
  focusDistance: number;
  color: string;
  rigType: RigType;
  colorMode?: CameraColorMode;
  colorGrade?: ColorGradeSettings;
  lockedToId?: string;
  notes?: string;
}

export interface ActorElement {
  kind: 'actor';
  id: string;
  name: string;
  x: number;
  z: number;
  y: number;
  rotation: number;
  pose: ActorPose;
  gender?: ActorGender;
  build?: ActorBuild;
  hairStyle?: ActorHairStyle;
  hairColor?: string;
  shirtColor: string;
  pantsColor?: string;
  skinTone: string;
  height: number;
  headScale?: number;
  shoulderScale?: number;
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
  showEyeline: boolean;
}

export interface LightElement {
  kind: 'light';
  id: string;
  name: string;
  x: number;
  z: number;
  y: number;
  rotation: number;
  tilt: number;
  fixtureType: LightFixtureType;
  colorTemp: number;
  intensity: number;
  beamAngle: number;
  color: string;
}

export interface PropElement {
  kind: 'prop';
  id: string;
  name: string;
  propType: PropType;
  x: number;
  z: number;
  y: number;
  rotation: number;
  scale: number;
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
  rotX?: number;
  rotZ?: number;
  color: string;
  metalness?: number;
  roughness?: number;
  opacity?: number;
  wireframe?: boolean;
  customMeshId?: string;
  customModelName?: string;
  meshTriangles?: number;
  meshDims?: { w: number; h: number; d: number };
}

export type SceneElement = CameraElement | ActorElement | LightElement | PropElement;

export interface WallSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  height: number;
  thickness: number;
  wallType: WallType;
  color: string;
}

export interface RoadSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  hasCrosswalk: boolean;
}

export interface Keyframe {
  id: string;
  elementId: string;
  time: number;
  easing: EasingType;
  x: number;
  y: number;
  z: number;
  rotation: number;
  tilt?: number;
  focalLength?: number;
  focusDistance?: number;
  intensity?: number;
  pose?: ActorPose;
}

export interface PrevisProject {
  id: string;
  name: string;
  fps: 24 | 25 | 30;
  duration: number;
  environment: EnvironmentPreset;
  floorMaterial?: FloorMaterial;
  ambientLight: number;
  elements: SceneElement[];
  walls: WallSegment[];
  roads: RoadSegment[];
  keyframes: Keyframe[];
  updatedAt: number;
}

export type EditorTool = 'select' | 'wall' | 'road' | 'measure';

export type GuideOverlayMode = 'thirds' | 'golden' | 'crosshair' | 'none';

export interface ViewfinderHUDSettings {
  guideMode: GuideOverlayMode;
  showSafeZones: boolean;
  showTelemetry: boolean;
  showDoFBar: boolean;
  show180Line: boolean;
}

export interface ShotSnapshot {
  cameraId: string;
  cameraLabel: string;
  cameraName: string;
  sensorName: string;
  focalLength: number;
  tStop: number;
  aspectRatio: AspectRatioPreset;
  anamorphic: AnamorphicFactor;
  shotSizeEstimate: string;
  timecode: string;
  dataUrl: string;
  notes: string;
}

export interface DeviceAiSettings {
  isOver18: boolean;
  acceptedTerms: boolean;
  acceptedAt: number | null;
  keyStorageMode?: 'session' | 'local';
}

export interface AiScenePatch {
  summary: string;
  replaceScene?: boolean;
  environment?: EnvironmentPreset;
  floorMaterial?: FloorMaterial;
  ambientLight?: number;
  walls?: Omit<WallSegment, 'id'>[];
  elements?: SceneElement[];
}
