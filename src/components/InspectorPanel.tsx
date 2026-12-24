import React from 'react';
import { Copy, Link2, RotateCcw, Trash2 } from 'lucide-react';
import {
  ActorBuild,
  ActorGender,
  ActorHairStyle,
  ActorPose,
  AnamorphicFactor,
  AspectRatioPreset,
  CameraColorMode,
  CameraElement,
  ColorGradeSettings,
  DEFAULT_COLOR_GRADE,
  EnvironmentPreset,
  FloorMaterial,
  Keyframe,
  LightFixtureType,
  RigType,
  RoadSegment,
  SceneElement,
  WallSegment,
  WallType,
} from '../types/previs';
import {
  ASPECT_RATIO_OPTIONS,
  CAMERA_SENSORS,
  calculateDepthOfField,
  calculateOpticalFOV,
  FOCAL_LENGTH_PRESETS,
  kelvinToHex,
  T_STOP_PRESETS,
} from '../data/cameraDatabase';
import {
  COLOR_MODE_LIST,
  COLOR_MODE_PRESETS,
  getEffectiveGrade,
} from '../utils/colorGrading';
import { formatTimecode } from '../utils/interpolation';

interface InspectorPanelProps {
  selectedElement: SceneElement | null;
  selectedWall: WallSegment | null;
  selectedRoad: RoadSegment | null;
  allElements: SceneElement[];
  keyframes: Keyframe[];
  currentTime: number;
  fps: number;
  environment: EnvironmentPreset;
  floorMaterial: FloorMaterial;
  ambientLight: number;
  onUpdateElement: (id: string, patch: Partial<SceneElement>) => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onUpdateWall: (id: string, patch: Partial<WallSegment>) => void;
  onDeleteWall: (id: string) => void;
  onUpdateRoad: (id: string, patch: Partial<RoadSegment>) => void;
  onDeleteRoad: (id: string) => void;
  onSeek: (time: number) => void;
  onDeleteKeyframe: (id: string) => void;
  onClearElementKeyframes: (elementId: string) => void;
  onChangeEnvironment: (env: EnvironmentPreset) => void;
  onChangeFloor: (floor: FloorMaterial) => void;
  onChangeAmbient: (val: number) => void;
  onOpenSetBuilder: () => void;
}

const INPUT_CLASS =
  'st-well w-full rounded-lg px-2 py-1 text-[11px] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-[#E07A2E]';

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selectedElement,
  selectedWall,
  selectedRoad,
  allElements,
  keyframes,
  currentTime,
  fps,
  environment,
  floorMaterial,
  ambientLight,
  onUpdateElement,
  onDuplicateElement,
  onDeleteElement,
  onUpdateWall,
  onDeleteWall,
  onUpdateRoad,
  onDeleteRoad,
  onSeek,
  onDeleteKeyframe,
  onClearElementKeyframes,
  onChangeEnvironment,
  onChangeFloor,
  onChangeAmbient,
  onOpenSetBuilder,
}) => {
  if (selectedWall) {
    const lengthM = Math.hypot(selectedWall.x2 - selectedWall.x1, selectedWall.z2 - selectedWall.z1);
    return (
      <div className="h-full overflow-y-auto p-3 space-y-3 text-[11px]">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#cfd4dc] dark:border-[#2e3138]">
          <div className="min-w-0 flex-1">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 capitalize">
              {selectedWall.wallType} Wall
            </h2>
            <div className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 font-mono-tabular">
              Length {lengthM.toFixed(2)}m
            </div>
          </div>
          <button
            onClick={() => onDeleteWall(selectedWall.id)}
            className="rounded p-1 text-red-500 hover:bg-red-500/15 cursor-pointer"
            title="Delete Wall (Del)"
            aria-label="Delete wall"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div>
          <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
            Wall Type
          </label>
          <div className="grid grid-cols-2 gap-1">
            {(['solid', 'door', 'window', 'archway'] as WallType[]).map((wt) => (
              <button
                key={wt}
                onClick={() => onUpdateWall(selectedWall.id, { wallType: wt })}
                className={`rounded py-1 capitalize text-[10px] font-medium cursor-pointer ${
                  selectedWall.wallType === wt
                    ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                    : 'bg-white dark:bg-[#16171a] border border-[#cfd4dc] dark:border-[#2e3138] text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {wt}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Height (m)"
            value={selectedWall.height}
            step={0.1}
            min={0.5}
            max={10}
            onChange={(v) => onUpdateWall(selectedWall.id, { height: v })}
          />
          <NumberField
            label="Thickness (m)"
            value={selectedWall.thickness}
            step={0.05}
            min={0.05}
            max={1.0}
            onChange={(v) => onUpdateWall(selectedWall.id, { thickness: v })}
          />
        </div>

        <div>
          <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
            Surface Color
          </label>
          <input
            type="color"
            value={selectedWall.color}
            onChange={(e) => onUpdateWall(selectedWall.id, { color: e.target.value })}
            className="w-full h-7 rounded border border-[#cfd4dc] dark:border-[#2e3138] bg-transparent cursor-pointer"
          />
        </div>

        <button
          onClick={() => onDeleteWall(selectedWall.id)}
          className="w-full flex items-center justify-center gap-1.5 rounded-md bg-red-600 hover:bg-red-500 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete Wall
        </button>
      </div>
    );
  }

  if (selectedRoad) {
    const lengthM = Math.hypot(selectedRoad.x2 - selectedRoad.x1, selectedRoad.z2 - selectedRoad.z1);
    return (
      <div className="h-full overflow-y-auto p-3 space-y-3 text-[11px]">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#cfd4dc] dark:border-[#2e3138]">
          <div className="min-w-0 flex-1">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Road Segment
            </h2>
            <div className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 font-mono-tabular">
              Length {lengthM.toFixed(2)}m
            </div>
          </div>
          <button
            onClick={() => onDeleteRoad(selectedRoad.id)}
            className="rounded p-1 text-red-500 hover:bg-red-500/15 cursor-pointer"
            title="Delete Road (Del)"
            aria-label="Delete road"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <NumberField
          label="Road Width (m)"
          value={selectedRoad.width}
          step={0.5}
          min={2}
          max={20}
          onChange={(v) => onUpdateRoad(selectedRoad.id, { width: v })}
        />

        <label className="flex items-center justify-between text-zinc-700 dark:text-zinc-300 cursor-pointer pt-0.5">
          <span>Show Crosswalk</span>
          <input
            type="checkbox"
            checked={selectedRoad.hasCrosswalk}
            onChange={(e) => onUpdateRoad(selectedRoad.id, { hasCrosswalk: e.target.checked })}
            className="accent-[#E07A2E]"
          />
        </label>

        <button
          onClick={() => onDeleteRoad(selectedRoad.id)}
          className="w-full flex items-center justify-center gap-1.5 rounded-md bg-red-600 hover:bg-red-500 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete Road
        </button>
      </div>
    );
  }

  if (!selectedElement) {
    return (
      <div className="h-full overflow-y-auto p-3 space-y-4 text-[11px]">
        <div>
          <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            Stage &amp; Environment
          </h2>
          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
            Select any camera, performer, light, or prop on the floor plan to edit.
          </p>
        </div>

        <button
          onClick={onOpenSetBuilder}
          className="w-full rounded-md bg-[#C85A17] dark:bg-[#E07A2E] hover:opacity-90 py-1.5 text-[11px] font-semibold text-white transition-opacity cursor-pointer"
        >
          Build Custom Room / Set
        </button>

        <div className="space-y-1">
          <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
            Floor Surface
          </label>
          <select
            value={floorMaterial}
            onChange={(e) => onChangeFloor(e.target.value as FloorMaterial)}
            className={INPUT_CLASS}
          >
            <option value="concrete">Studio Concrete</option>
            <option value="hardwood">Hardwood Oak</option>
            <option value="tile">Ceramic Tile</option>
            <option value="carpet">Woven Carpet</option>
            <option value="asphalt">Street Asphalt</option>
            <option value="grass">Outdoor Grass</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
            Atmosphere &amp; Sky
          </label>
          <div className="grid grid-cols-1 gap-1">
            {(
              [
                ['soundstage', 'Indoor Soundstage'],
                ['apartment', 'Interior Apartment'],
                ['downtown', 'Downtown Night Street'],
                ['suburbs', 'Suburban Daylight'],
                ['countryside', 'Open Countryside'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                onClick={() => onChangeEnvironment(val)}
                className={`text-left rounded-md px-2.5 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                  environment === val
                    ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white border-[#C85A17] dark:border-[#E07A2E]'
                    : 'bg-white dark:bg-[#16171a] border-[#cfd4dc] dark:border-[#2e3138] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-zinc-500 dark:text-zinc-400">Ambient Exposure</span>
            <span className="font-mono-tabular text-zinc-900 dark:text-zinc-100 font-medium">
              {Math.round(ambientLight * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.05}
            max={1.2}
            step={0.05}
            value={ambientLight}
            onChange={(e) => onChangeAmbient(parseFloat(e.target.value))}
            className="w-full accent-[#E07A2E] cursor-pointer"
          />
        </div>
      </div>
    );
  }

  const update = (patch: Partial<SceneElement>) =>
    onUpdateElement(selectedElement.id, patch);

  return (
    <div className="h-full overflow-y-auto p-3 space-y-3 text-[11px]">
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#cfd4dc] dark:border-[#2e3138]">
        <div className="min-w-0 flex-1">
          <input
            type="text"
            value={selectedElement.name}
            onChange={(e) => update({ name: e.target.value })}
            className="w-full bg-transparent text-xs font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-[#E07A2E] rounded px-1 -ml-1"
          />
          <div className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 capitalize font-mono-tabular">
            {selectedElement.kind} · X {selectedElement.x.toFixed(1)}m / Z{' '}
            {selectedElement.z.toFixed(1)}m
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={() => onDuplicateElement(selectedElement.id)}
            className="rounded p-1 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-[#2b2e35] hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            title="Duplicate (Ctrl+D)"
            aria-label="Duplicate selected item"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDeleteElement(selectedElement.id)}
            className="rounded p-1 text-zinc-500 dark:text-zinc-400 hover:bg-red-500/15 hover:text-red-500 cursor-pointer"
            title="Delete (Del)"
            aria-label="Delete selected item"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Height (m)"
          value={selectedElement.y}
          step={0.05}
          min={0}
          max={12}
          onChange={(v) => update({ y: v })}
        />
        <NumberField
          label="Pan / Yaw (°)"
          value={selectedElement.rotation}
          step={1}
          min={-360}
          max={360}
          onChange={(v) => update({ rotation: v })}
        />
      </div>

      {selectedElement.kind === 'camera' && (
        <CameraInspector
          cam={selectedElement}
          allElements={allElements}
          onUpdate={(patch) => update(patch)}
        />
      )}

      {selectedElement.kind === 'actor' && (
        <div className="space-y-2.5 pt-2 border-t border-[#cfd4dc] dark:border-[#2e3138]">
          <div>
            <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
              Character Type
            </label>
            <div className="grid grid-cols-3 gap-1">
              {(['woman', 'man', 'child'] as ActorGender[]).map((g) => (
                <button
                  key={g}
                  onClick={() =>
                    update({
                      gender: g,
                      height: g === 'child' ? 1.32 : g === 'woman' ? 1.68 : 1.82,
                      hairStyle: g === 'woman' ? 'long' : 'short',
                    })
                  }
                  className={`rounded py-1 capitalize text-[10px] font-medium cursor-pointer ${
                    (selectedElement.gender ?? 'man') === g
                      ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                      : 'bg-white dark:bg-[#16171a] border border-[#cfd4dc] dark:border-[#2e3138] text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
              Body Build
            </label>
            <div className="grid grid-cols-4 gap-1">
              {(['slim', 'average', 'athletic', 'heavy'] as ActorBuild[]).map((b) => (
                <button
                  key={b}
                  onClick={() => update({ build: b })}
                  className={`rounded py-1 capitalize text-[10px] font-medium cursor-pointer ${
                    (selectedElement.build ?? 'average') === b
                      ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                      : 'bg-white dark:bg-[#16171a] border border-[#cfd4dc] dark:border-[#2e3138] text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {b === 'average' ? 'Avg' : b === 'athletic' ? 'Fit' : b}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[10px] text-zinc-500 dark:text-zinc-400">
                Action / Pose
              </label>
              <span className="text-[9px] text-[#C85A17] dark:text-[#E07A2E]">
                Keyframeable (K)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['standing', 'Standing'],
                  ['walking', 'Walk Cycle'],
                  ['running', 'Run Cycle'],
                  ['waving', 'Wave Hi'],
                  ['talking', 'Talking'],
                  ['pointing', 'Pointing'],
                  ['sitting', 'Sitting'],
                ] as [ActorPose, string][]
              ).map(([pose, label]) => (
                <button
                  key={pose}
                  onClick={() => update({ pose })}
                  className={`rounded py-1 text-[10px] font-medium cursor-pointer ${
                    selectedElement.pose === pose
                      ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                      : 'bg-white dark:bg-[#16171a] border border-[#cfd4dc] dark:border-[#2e3138] text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[9px] text-zinc-500 dark:text-zinc-400 leading-snug">
              Pick an action and press <strong className="text-zinc-700 dark:text-zinc-200">K</strong> to switch actions along the timeline (e.g. Walk → Wave Hi → Talk).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="Stature (m)"
              value={selectedElement.height}
              step={0.02}
              min={1.05}
              max={2.1}
              onChange={(v) => update({ height: v })}
            />
            <div>
              <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
                Hair Style
              </label>
              <select
                value={selectedElement.hairStyle ?? 'short'}
                onChange={(e) => update({ hairStyle: e.target.value as ActorHairStyle })}
                className={INPUT_CLASS}
              >
                <option value="short">Short Crop</option>
                <option value="long">Long Flowing</option>
                <option value="bob">Shoulder Bob</option>
                <option value="ponytail">Ponytail</option>
                <option value="bald">Clean / Bald</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <div>
              <label className="block text-[9px] text-zinc-500 dark:text-zinc-400 mb-0.5">
                Skin
              </label>
              <input
                type="color"
                value={selectedElement.skinTone}
                onChange={(e) => update({ skinTone: e.target.value })}
                className="w-full h-7 rounded border border-[#cfd4dc] dark:border-[#2e3138] bg-transparent cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[9px] text-zinc-500 dark:text-zinc-400 mb-0.5">
                Hair
              </label>
              <input
                type="color"
                value={selectedElement.hairColor ?? '#241a14'}
                onChange={(e) => update({ hairColor: e.target.value })}
                className="w-full h-7 rounded border border-[#cfd4dc] dark:border-[#2e3138] bg-transparent cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[9px] text-zinc-500 dark:text-zinc-400 mb-0.5">
                Top
              </label>
              <input
                type="color"
                value={selectedElement.shirtColor}
                onChange={(e) => update({ shirtColor: e.target.value })}
                className="w-full h-7 rounded border border-[#cfd4dc] dark:border-[#2e3138] bg-transparent cursor-pointer"
              />
            </div>
            <div>
              <label className="block text-[9px] text-zinc-500 dark:text-zinc-400 mb-0.5">
                Bottom
              </label>
              <input
                type="color"
                value={selectedElement.pantsColor ?? '#1e293b'}
                onChange={(e) => update({ pantsColor: e.target.value })}
                className="w-full h-7 rounded border border-[#cfd4dc] dark:border-[#2e3138] bg-transparent cursor-pointer"
              />
            </div>
          </div>

          <div className="rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-white dark:bg-[#16171a] p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-700 dark:text-zinc-200 uppercase tracking-wide">
                Proportions &amp; Scale
              </span>
              <button
                type="button"
                onClick={() =>
                  update({ headScale: 1, shoulderScale: 1, scaleX: 1, scaleY: 1, scaleZ: 1 })
                }
                className="text-[10px] text-zinc-400 hover:text-[#E07A2E] flex items-center gap-0.5 cursor-pointer"
                title="Reset actor proportions"
              >
                <RotateCcw className="w-2.5 h-2.5" /> Reset
              </button>
            </div>
            <GradeRange
              label="Head Scale"
              value={selectedElement.headScale ?? 1}
              min={0.75}
              max={1.4}
              step={0.05}
              onChange={(v) => update({ headScale: v })}
            />
            <GradeRange
              label="Shoulders"
              value={selectedElement.shoulderScale ?? 1}
              min={0.75}
              max={1.4}
              step={0.05}
              onChange={(v) => update({ shoulderScale: v })}
            />
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              <NumberField
                label="Scale X"
                value={selectedElement.scaleX ?? 1}
                step={0.05}
                min={0.3}
                max={3.0}
                onChange={(v) => update({ scaleX: v })}
              />
              <NumberField
                label="Scale Y"
                value={selectedElement.scaleY ?? 1}
                step={0.05}
                min={0.3}
                max={3.0}
                onChange={(v) => update({ scaleY: v })}
              />
              <NumberField
                label="Scale Z"
                value={selectedElement.scaleZ ?? 1}
                step={0.05}
                min={0.3}
                max={3.0}
                onChange={(v) => update({ scaleZ: v })}
              />
            </div>
          </div>

          <label className="flex items-center justify-between text-zinc-700 dark:text-zinc-300 cursor-pointer pt-0.5">
            <span>Show Eyeline Ray</span>
            <input
              type="checkbox"
              checked={selectedElement.showEyeline}
              onChange={(e) => update({ showEyeline: e.target.checked })}
              className="accent-[#E07A2E]"
            />
          </label>
        </div>
      )}

      {selectedElement.kind === 'light' && (
        <div className="space-y-2.5 pt-2 border-t border-[#cfd4dc] dark:border-[#2e3138]">
          <div>
            <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
              Fixture Type
            </label>
            <select
              value={selectedElement.fixtureType}
              onChange={(e) => update({ fixtureType: e.target.value as LightFixtureType })}
              className={INPUT_CLASS}
            >
              <option value="fresnel">Tungsten / Fresnel Spot</option>
              <option value="led_panel">LED Panel (1x1)</option>
              <option value="hmi">HMI Par / Daylight</option>
              <option value="softbox">Softbox / Chimera</option>
              <option value="practical">Practical Lamp</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between text-[10px] mb-0.5">
              <span className="text-zinc-500 dark:text-zinc-400">Color Temp</span>
              <span
                className="font-mono-tabular font-semibold"
                style={{ color: kelvinToHex(selectedElement.colorTemp) }}
              >
                {selectedElement.colorTemp}K
              </span>
            </div>
            <input
              type="range"
              min={2700}
              max={7500}
              step={100}
              value={selectedElement.colorTemp}
              onChange={(e) => update({ colorTemp: parseInt(e.target.value, 10) })}
              className="w-full accent-[#E07A2E] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-[10px] mb-0.5">
              <span className="text-zinc-500 dark:text-zinc-400">Intensity</span>
              <span className="font-mono-tabular text-zinc-900 dark:text-zinc-100">
                {selectedElement.intensity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={5.0}
              step={0.1}
              value={selectedElement.intensity}
              onChange={(e) => update({ intensity: parseFloat(e.target.value) })}
              className="w-full accent-[#E07A2E] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="Beam (°)"
              value={selectedElement.beamAngle}
              step={2}
              min={15}
              max={110}
              onChange={(v) => update({ beamAngle: v })}
            />
            <NumberField
              label="Tilt (°)"
              value={selectedElement.tilt}
              step={2}
              min={-80}
              max={45}
              onChange={(v) => update({ tilt: v })}
            />
          </div>
        </div>
      )}

      {selectedElement.kind === 'prop' && (
        <div className="space-y-2.5 pt-2 border-t border-[#cfd4dc] dark:border-[#2e3138]">
          {selectedElement.propType === 'blender_model' && (
            <div className="rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-white dark:bg-[#16171a] p-2 space-y-1 text-[10px]">
              <div className="font-semibold text-zinc-800 dark:text-zinc-100 truncate">
                {selectedElement.customModelName || 'Imported Blender Mesh'}
              </div>
              <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400 font-mono-tabular">
                <span>
                  {selectedElement.meshTriangles
                    ? `${selectedElement.meshTriangles.toLocaleString()} tris`
                    : 'Local IndexedDB mesh'}
                </span>
                {selectedElement.meshDims && (
                  <span>
                    {selectedElement.meshDims.w}×{selectedElement.meshDims.h}×{selectedElement.meshDims.d}m
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="Master Scale"
              value={selectedElement.scale}
              step={0.1}
              min={0.05}
              max={10.0}
              onChange={(v) => update({ scale: v })}
            />
            <div>
              <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
                Base Color
              </label>
              <input
                type="color"
                value={selectedElement.color}
                onChange={(e) => update({ color: e.target.value })}
                className="w-full h-7 rounded border border-[#cfd4dc] dark:border-[#2e3138] bg-transparent cursor-pointer"
              />
            </div>
          </div>

          <div className="rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-white dark:bg-[#16171a] p-2 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-700 dark:text-zinc-200 uppercase tracking-wide">
                Transform (XYZ)
              </span>
              <button
                type="button"
                onClick={() =>
                  update({ scaleX: 1, scaleY: 1, scaleZ: 1, rotX: 0, rotZ: 0 })
                }
                className="text-[10px] text-zinc-400 hover:text-[#E07A2E] flex items-center gap-0.5 cursor-pointer"
                title="Reset non-uniform scale & tilt"
              >
                <RotateCcw className="w-2.5 h-2.5" /> Reset
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <NumberField
                label="Scale X"
                value={selectedElement.scaleX ?? 1}
                step={0.1}
                min={0.05}
                max={10.0}
                onChange={(v) => update({ scaleX: v })}
              />
              <NumberField
                label="Scale Y"
                value={selectedElement.scaleY ?? 1}
                step={0.1}
                min={0.05}
                max={10.0}
                onChange={(v) => update({ scaleY: v })}
              />
              <NumberField
                label="Scale Z"
                value={selectedElement.scaleZ ?? 1}
                step={0.1}
                min={0.05}
                max={10.0}
                onChange={(v) => update({ scaleZ: v })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Pitch X (°)"
                value={selectedElement.rotX ?? 0}
                step={5}
                min={-180}
                max={180}
                onChange={(v) => update({ rotX: v })}
              />
              <NumberField
                label="Roll Z (°)"
                value={selectedElement.rotZ ?? 0}
                step={5}
                min={-180}
                max={180}
                onChange={(v) => update({ rotZ: v })}
              />
            </div>
          </div>

          <div className="rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-white dark:bg-[#16171a] p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-zinc-700 dark:text-zinc-200 uppercase tracking-wide">
                Material / Shading
              </span>
              <button
                type="button"
                onClick={() =>
                  update({
                    metalness: undefined,
                    roughness: undefined,
                    opacity: undefined,
                    wireframe: false,
                  })
                }
                className="text-[10px] text-zinc-400 hover:text-[#E07A2E] flex items-center gap-0.5 cursor-pointer"
                title="Reset material shading"
              >
                <RotateCcw className="w-2.5 h-2.5" /> Reset
              </button>
            </div>
            <GradeRange
              label="Metalness"
              value={selectedElement.metalness ?? 0.06}
              min={0}
              max={1}
              step={0.02}
              onChange={(v) => update({ metalness: v })}
            />
            <GradeRange
              label="Roughness"
              value={selectedElement.roughness ?? 0.72}
              min={0.04}
              max={1}
              step={0.02}
              onChange={(v) => update({ roughness: v })}
            />
            <GradeRange
              label="Opacity"
              value={selectedElement.opacity ?? 1}
              min={0.1}
              max={1}
              step={0.02}
              onChange={(v) => update({ opacity: v })}
            />
            <label className="flex items-center justify-between text-[10px] text-zinc-700 dark:text-zinc-300 cursor-pointer pt-0.5">
              <span>Wireframe Mesh</span>
              <input
                type="checkbox"
                checked={Boolean(selectedElement.wireframe)}
                onChange={(e) => update({ wireframe: e.target.checked })}
                className="accent-[#E07A2E]"
              />
            </label>
          </div>
        </div>
      )}

      {(() => {
        const elKeyframes = keyframes
          .filter((k) => k.elementId === selectedElement.id)
          .sort((a, b) => a.time - b.time);
        if (elKeyframes.length === 0) return null;
        return (
          <div className="space-y-1.5 pt-2 border-t border-[#cfd4dc] dark:border-[#2e3138]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Keyframes ({elKeyframes.length})
              </span>
              <button
                type="button"
                onClick={() => onClearElementKeyframes(selectedElement.id)}
                className="text-[10px] font-medium text-red-500 hover:underline cursor-pointer"
              >
                Clear All
              </button>
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {elKeyframes.map((k) => {
                const isNear = Math.abs(k.time - currentTime) < 0.12;
                return (
                  <div
                    key={k.id}
                    className={`flex items-center justify-between rounded-md px-2 py-1 text-[10px] border ${
                      isNear
                        ? 'border-[#E07A2E] bg-[#E07A2E]/10 text-zinc-900 dark:text-zinc-100'
                        : 'border-[#cfd4dc] dark:border-[#2e3138] bg-white dark:bg-[#16171a] text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSeek(k.time)}
                      className="flex-1 text-left font-mono-tabular cursor-pointer"
                      title="Jump to this keyframe"
                    >
                      {formatTimecode(k.time, fps)} · ({k.x.toFixed(1)}, {k.z.toFixed(1)})
                      {k.pose ? ` · ${k.pose}` : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteKeyframe(k.id)}
                      className="ml-1 rounded p-0.5 text-red-500 hover:bg-red-500/15 cursor-pointer"
                      title="Delete keyframe"
                      aria-label={`Delete keyframe at ${k.time.toFixed(2)} seconds`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
};

const CameraInspector: React.FC<{
  cam: CameraElement;
  allElements: SceneElement[];
  onUpdate: (patch: Partial<CameraElement>) => void;
}> = ({ cam, allElements, onUpdate }) => {
  const fov = calculateOpticalFOV(cam.sensorId, cam.focalLength, cam.anamorphic, cam.aspectRatio);
  const dof = calculateDepthOfField(cam.sensorId, cam.focalLength, cam.tStop, cam.focusDistance);
  const lockableTargets = allElements.filter(
    (e) => e.id !== cam.id && (e.kind === 'prop' || e.kind === 'actor')
  );
  const { mode: colorMode, grade } = getEffectiveGrade(cam);

  const patchGrade = (gPatch: Partial<ColorGradeSettings>) => {
    onUpdate({ colorGrade: { ...grade, ...gPatch } });
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-[#cfd4dc] dark:border-[#2e3138]">
      {/* Color Mode & Monochrome Camera Stock */}
      <div className="rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-white dark:bg-[#16171a] p-2 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold text-zinc-700 dark:text-zinc-200 uppercase tracking-wide">
            Color / B&amp;W Look &amp; Grade
          </span>
          <button
            onClick={() =>
              onUpdate({ colorMode: 'color', colorGrade: { ...DEFAULT_COLOR_GRADE } })
            }
            className="text-[10px] text-zinc-400 hover:text-[#E07A2E] flex items-center gap-0.5 cursor-pointer"
            title="Reset color grade"
          >
            <RotateCcw className="w-2.5 h-2.5" /> Reset
          </button>
        </div>
        <select
          value={colorMode}
          onChange={(e) => {
            const nextMode = e.target.value as CameraColorMode;
            const preset = COLOR_MODE_PRESETS[nextMode];
            onUpdate({
              colorMode: nextMode,
              colorGrade: { ...DEFAULT_COLOR_GRADE, ...preset.defaultGrade },
            });
          }}
          className={INPUT_CLASS}
        >
          {COLOR_MODE_LIST.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <div className="space-y-1.5 pt-0.5">
          <GradeRange
            label="Grade EV"
            value={grade.exposure}
            min={-1.5}
            max={1.5}
            step={0.05}
            onChange={(v) => patchGrade({ exposure: v })}
          />
          <GradeRange
            label="Contrast"
            value={grade.contrast}
            min={0.6}
            max={1.6}
            step={0.02}
            onChange={(v) => patchGrade({ contrast: v })}
          />
          <GradeRange
            label="Saturation"
            value={grade.saturation}
            min={0}
            max={1.8}
            step={0.05}
            onChange={(v) => patchGrade({ saturation: v })}
          />
          <GradeRange
            label="Temp (K)"
            value={grade.temperature}
            min={-50}
            max={50}
            step={2}
            onChange={(v) => patchGrade({ temperature: v })}
          />
          <GradeRange
            label="Vignette"
            value={grade.vignette}
            min={0}
            max={0.8}
            step={0.02}
            onChange={(v) => patchGrade({ vignette: v })}
          />
          <GradeRange
            label="Film Grain"
            value={grade.grain}
            min={0}
            max={0.4}
            step={0.02}
            onChange={(v) => patchGrade({ grain: v })}
          />
        </div>
      </div>

      <div>
        <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
          Camera Sensor Format
        </label>
        <select
          value={cam.sensorId}
          onChange={(e) => onUpdate({ sensorId: e.target.value })}
          className={INPUT_CLASS}
        >
          {CAMERA_SENSORS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.brand} {s.model} ({s.widthMm}×{s.heightMm}mm)
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between text-[10px] mb-0.5">
          <span className="text-zinc-500 dark:text-zinc-400">Focal Length</span>
          <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-100">
            {Math.round(cam.focalLength)}mm · {fov.hFovDeg.toFixed(1)}°
          </span>
        </div>
        <input
          type="range"
          min={14}
          max={200}
          step={1}
          value={cam.focalLength}
          onChange={(e) => onUpdate({ focalLength: parseInt(e.target.value, 10) })}
          className="w-full accent-[#E07A2E] cursor-pointer"
        />
        <div className="mt-1 flex flex-wrap gap-1">
          {FOCAL_LENGTH_PRESETS.filter((f) => [18, 24, 35, 50, 85, 135].includes(f)).map((mm) => (
            <button
              key={mm}
              onClick={() => onUpdate({ focalLength: mm })}
              className={`rounded px-1.5 py-0.5 text-[10px] font-mono-tabular cursor-pointer ${
                Math.round(cam.focalLength) === mm
                  ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                  : 'bg-white dark:bg-[#16171a] border border-[#cfd4dc] dark:border-[#2e3138] text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {mm}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
            Aspect Ratio
          </label>
          <select
            value={cam.aspectRatio}
            onChange={(e) => onUpdate({ aspectRatio: e.target.value as AspectRatioPreset })}
            className={`${INPUT_CLASS} font-mono-tabular`}
          >
            {ASPECT_RATIO_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
            Anamorphic
          </label>
          <select
            value={cam.anamorphic}
            onChange={(e) =>
              onUpdate({ anamorphic: parseFloat(e.target.value) as AnamorphicFactor })
            }
            className={`${INPUT_CLASS} font-mono-tabular`}
          >
            <option value={1}>1.0x Spherical</option>
            <option value={1.33}>1.33x</option>
            <option value={1.8}>1.8x</option>
            <option value={2}>2.0x Scope</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Tilt (°)"
          value={cam.tilt}
          step={1}
          min={-60}
          max={60}
          onChange={(v) => onUpdate({ tilt: v })}
        />
        <NumberField
          label="Roll (°)"
          value={cam.roll}
          step={1}
          min={-45}
          max={45}
          onChange={(v) => onUpdate({ roll: v })}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
            T-Stop
          </label>
          <select
            value={cam.tStop}
            onChange={(e) => onUpdate({ tStop: parseFloat(e.target.value) })}
            className={`${INPUT_CLASS} font-mono-tabular`}
          >
            {T_STOP_PRESETS.map((t) => (
              <option key={t} value={t}>
                T{t.toFixed(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
            ISO
          </label>
          <select
            value={cam.iso}
            onChange={(e) => onUpdate({ iso: parseInt(e.target.value, 10) })}
            className={`${INPUT_CLASS} font-mono-tabular`}
          >
            {[200, 400, 800, 1600, 3200, 6400].map((iso) => (
              <option key={iso} value={iso}>
                ISO {iso}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Shutter (°)"
          value={cam.shutterAngle}
          step={15}
          min={45}
          max={360}
          onChange={(v) => onUpdate({ shutterAngle: v })}
        />
        <NumberField
          label="ND (Stops)"
          value={cam.ndStops}
          step={1}
          min={0}
          max={6}
          onChange={(v) => onUpdate({ ndStops: v })}
        />
      </div>

      <div className="rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-white dark:bg-[#16171a] p-2 space-y-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-zinc-500 dark:text-zinc-400">Focus Distance</span>
          <span className="font-mono-tabular text-zinc-900 dark:text-zinc-100 font-semibold">
            {cam.focusDistance.toFixed(1)}m
          </span>
        </div>
        <input
          type="range"
          min={0.5}
          max={25}
          step={0.1}
          value={cam.focusDistance}
          onChange={(e) => onUpdate({ focusDistance: parseFloat(e.target.value) })}
          className="w-full accent-[#E07A2E] cursor-pointer"
        />
        <div className="grid grid-cols-3 gap-1 text-[10px] font-mono-tabular text-zinc-500 dark:text-zinc-400">
          <div>
            <div>Near</div>
            <div className="text-zinc-900 dark:text-zinc-100">{dof.nearM.toFixed(1)}m</div>
          </div>
          <div>
            <div>Far</div>
            <div className="text-zinc-900 dark:text-zinc-100">
              {dof.farM !== null ? `${dof.farM.toFixed(1)}m` : '∞'}
            </div>
          </div>
          <div>
            <div>Hyper</div>
            <div className="text-zinc-900 dark:text-zinc-100">{dof.hyperfocalM.toFixed(1)}m</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
            Rig Mount
          </label>
          <select
            value={cam.rigType}
            onChange={(e) => onUpdate({ rigType: e.target.value as RigType })}
            className={INPUT_CLASS}
          >
            <option value="tripod">Tripod</option>
            <option value="dolly">Wheeled Dolly</option>
            <option value="drone">Flying Drone</option>
            <option value="steadicam">Steadicam</option>
            <option value="crane">Jib / Crane</option>
            <option value="car_mount">Car Mount</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1 flex items-center gap-1">
            <Link2 className="w-3 h-3" /> Lock To
          </label>
          <select
            value={cam.lockedToId ?? ''}
            onChange={(e) => onUpdate({ lockedToId: e.target.value || undefined })}
            className={INPUT_CLASS}
          >
            <option value="">Free / Unlinked</option>
            {lockableTargets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-1">
          Shot Notes
        </label>
        <textarea
          rows={2}
          value={cam.notes ?? ''}
          onChange={(e) => onUpdate({ notes: e.target.value })}
          placeholder="Action, lens cues, blocking beat..."
          className={INPUT_CLASS}
        />
      </div>
    </div>
  );
};

const GradeRange: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, onChange }) => (
  <div className="flex items-center gap-2">
    <span className="w-16 text-[10px] text-zinc-500 dark:text-zinc-400 shrink-0">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="flex-1 h-1 accent-[#E07A2E] cursor-pointer"
    />
    <span className="w-9 text-right text-[10px] font-mono-tabular text-zinc-700 dark:text-zinc-300">
      {value.toFixed(1)}
    </span>
  </div>
);

const NumberField: React.FC<{
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
}> = ({ label, value, step, min, max, onChange }) => (
  <div>
    <label className="block text-[10px] text-zinc-500 dark:text-zinc-400 mb-0.5">
      {label}
    </label>
    <input
      type="number"
      value={Number(value.toFixed(2))}
      step={step}
      min={min}
      max={max}
      onChange={(e) => {
        const parsed = parseFloat(e.target.value);
        if (!Number.isNaN(parsed)) onChange(Math.max(min, Math.min(max, parsed)));
      }}
      className={`${INPUT_CLASS} font-mono-tabular`}
    />
  </div>
);
