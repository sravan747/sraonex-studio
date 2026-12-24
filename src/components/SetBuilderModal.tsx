import React, { useState } from 'react';
import { Layers, X } from 'lucide-react';
import { FloorMaterial, WallSegment, WallType } from '../types/previs';

interface SetBuilderModalProps {
  currentFloor: FloorMaterial;
  onClose: () => void;
  onGenerateRoom: (config: {
    width: number;
    depth: number;
    height: number;
    wallColor: string;
    floorMaterial: FloorMaterial;
    northWall: WallType | 'none';
    southWall: WallType | 'none';
    eastWall: WallType | 'none';
    westWall: WallType | 'none';
    replaceExisting: boolean;
  }) => void;
  onUpdateFloor: (floor: FloorMaterial) => void;
}

const WALL_COLORS = [
  { label: 'Warm Plaster', hex: '#d8d3c8' },
  { label: 'Gallery White', hex: '#ecece8' },
  { label: 'Sage Gray', hex: '#9aa39c' },
  { label: 'Slate Studio', hex: '#4b5260' },
  { label: 'Terracotta', hex: '#a8654e' },
  { label: 'Exposed Brick', hex: '#7c3f34' },
];

export const SetBuilderModal: React.FC<SetBuilderModalProps> = ({
  currentFloor,
  onClose,
  onGenerateRoom,
  onUpdateFloor,
}) => {
  const [width, setWidth] = useState(10);
  const [depth, setDepth] = useState(8);
  const [height, setHeight] = useState(3.1);
  const [wallColor, setWallColor] = useState('#d8d3c8');
  const [floorMaterial, setFloorMaterial] = useState<FloorMaterial>(currentFloor);
  const [northWall, setNorthWall] = useState<WallType | 'none'>('window');
  const [southWall, setSouthWall] = useState<WallType | 'none'>('none');
  const [eastWall, setEastWall] = useState<WallType | 'none'>('door');
  const [westWall, setWestWall] = useState<WallType | 'none'>('solid');
  const [replaceExisting, setReplaceExisting] = useState(true);

  const handleBuild = () => {
    onGenerateRoom({
      width,
      depth,
      height,
      wallColor,
      floorMaterial,
      northWall,
      southWall,
      eastWall,
      westWall,
      replaceExisting,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={onClose}
    >
      <div
        className="st-modal w-full max-w-lg rounded-2xl border p-5 space-y-4 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#C85A17] dark:text-[#E07A2E]" />
            <h2 className="text-sm font-semibold">
              Custom Set &amp; Room Builder
            </h2>
          </div>
          <button
            onClick={onClose}
            className="st-tile rounded-lg p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            aria-label="Close set builder"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Dimensions */}
        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Width (m)
            </label>
            <input
              type="number"
              min={3}
              max={30}
              step={0.5}
              value={width}
              onChange={(e) => setWidth(Math.max(3, Math.min(30, Number(e.target.value) || 8)))}
              className="w-full rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2.5 py-1.5 font-mono-tabular text-[#181A1F] dark:text-[#ECEEF2]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Depth (m)
            </label>
            <input
              type="number"
              min={3}
              max={30}
              step={0.5}
              value={depth}
              onChange={(e) => setDepth(Math.max(3, Math.min(30, Number(e.target.value) || 6)))}
              className="w-full rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2.5 py-1.5 font-mono-tabular text-[#181A1F] dark:text-[#ECEEF2]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Wall Height (m)
            </label>
            <input
              type="number"
              min={2}
              max={8}
              step={0.1}
              value={height}
              onChange={(e) => setHeight(Math.max(2, Math.min(8, Number(e.target.value) || 3)))}
              className="w-full rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2.5 py-1.5 font-mono-tabular text-[#181A1F] dark:text-[#ECEEF2]"
            />
          </div>
        </div>

        {/* Floor Surface */}
        <div>
          <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
            Stage Floor Surface
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['hardwood', 'Hardwood Oak'],
                ['concrete', 'Studio Concrete'],
                ['tile', 'Ceramic Tile'],
                ['carpet', 'Woven Carpet'],
                ['asphalt', 'Street Asphalt'],
                ['grass', 'Outdoor Grass'],
              ] as [FloorMaterial, string][]
            ).map(([mat, label]) => (
              <button
                key={mat}
                onClick={() => {
                  setFloorMaterial(mat);
                  onUpdateFloor(mat);
                }}
                className={`rounded-md px-2 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                  floorMaterial === mat
                    ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white border-[#C85A17] dark:border-[#E07A2E]'
                    : 'bg-[#EAECEF] dark:bg-[#16171A] border-[#CFD4DC] dark:border-[#2E3138] text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Wall Paint / Finish */}
        <div>
          <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
            Wall Finish
          </label>
          <div className="flex flex-wrap gap-1.5">
            {WALL_COLORS.map((c) => (
              <button
                key={c.hex}
                onClick={() => setWallColor(c.hex)}
                className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] cursor-pointer ${
                  wallColor === c.hex
                    ? 'border-[#C85A17] dark:border-[#E07A2E] bg-[#C85A17]/10 dark:bg-[#E07A2E]/15 font-semibold text-[#181A1F] dark:text-[#ECEEF2]'
                    : 'border-[#CFD4DC] dark:border-[#2E3138] text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-black/15"
                  style={{ backgroundColor: c.hex }}
                />
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Wall Openings per side */}
        <div>
          <label className="block text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
            Perimeter Walls (Leave 1 open for Camera access)
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['North (Back)', northWall, setNorthWall],
                ['South (Front)', southWall, setSouthWall],
                ['West (Left)', westWall, setWestWall],
                ['East (Right)', eastWall, setEastWall],
              ] as const
            ).map(([sideLabel, val, setter]) => (
              <div
                key={sideLabel}
                className="flex items-center justify-between gap-2 rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2.5 py-1.5"
              >
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400">{sideLabel}</span>
                <select
                  value={val}
                  onChange={(e) => setter(e.target.value as WallType | 'none')}
                  className="bg-transparent text-[11px] font-medium text-[#181A1F] dark:text-[#ECEEF2] focus:outline-none"
                >
                  <option value="solid">Solid Wall</option>
                  <option value="window">Window Wall</option>
                  <option value="door">Doorway</option>
                  <option value="archway">Archway</option>
                  <option value="none">Open (No Wall)</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between text-zinc-700 dark:text-zinc-300 cursor-pointer pt-0.5">
          <span>Replace existing walls when generating</span>
          <input
            type="checkbox"
            checked={replaceExisting}
            onChange={(e) => setReplaceExisting(e.target.checked)}
            className="accent-[#E07A2E]"
          />
        </label>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            onClick={onClose}
            className="rounded-md border border-[#CFD4DC] dark:border-[#2E3138] px-3.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleBuild}
            className="rounded-md bg-[#C85A17] hover:bg-[#B24E12] dark:bg-[#E07A2E] dark:hover:bg-[#CE6A20] px-4 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Build Custom Set
          </button>
        </div>
      </div>
    </div>
  );
};

export function createRoomWalls(config: {
  width: number;
  depth: number;
  height: number;
  wallColor: string;
  northWall: WallType | 'none';
  southWall: WallType | 'none';
  eastWall: WallType | 'none';
  westWall: WallType | 'none';
}): WallSegment[] {
  const hw = config.width / 2;
  const hd = config.depth / 2;
  const out: WallSegment[] = [];
  const mkId = (s: string) => `set-${s}-${Math.random().toString(36).slice(2, 6)}`;

  if (config.northWall !== 'none') {
    out.push({
      id: mkId('n'),
      x1: -hw,
      z1: -hd,
      x2: hw,
      z2: -hd,
      height: config.height,
      thickness: 0.2,
      wallType: config.northWall,
      color: config.wallColor,
    });
  }
  if (config.southWall !== 'none') {
    out.push({
      id: mkId('s'),
      x1: -hw,
      z1: hd,
      x2: hw,
      z2: hd,
      height: config.height,
      thickness: 0.2,
      wallType: config.southWall,
      color: config.wallColor,
    });
  }
  if (config.westWall !== 'none') {
    out.push({
      id: mkId('w'),
      x1: -hw,
      z1: -hd,
      x2: -hw,
      z2: hd,
      height: config.height,
      thickness: 0.2,
      wallType: config.westWall,
      color: config.wallColor,
    });
  }
  if (config.eastWall !== 'none') {
    out.push({
      id: mkId('e'),
      x1: hw,
      z1: -hd,
      x2: hw,
      z2: hd,
      height: config.height,
      thickness: 0.2,
      wallType: config.eastWall,
      color: config.wallColor,
    });
  }
  return out;
}
