import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Grid,
  Maximize2,
  Minus,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ActorElement,
  CameraElement,
  EditorTool,
  Keyframe,
  LightElement,
  PropElement,
  RoadSegment,
  SceneElement,
  WallSegment,
  WallType,
} from '../types/previs';
import { calculateOpticalFOV, kelvinToHex } from '../data/cameraDatabase';

interface FloorPlanCanvasProps {
  elements: SceneElement[];
  walls: WallSegment[];
  roads: RoadSegment[];
  keyframes: Keyframe[];
  selectedId: string | null;
  selectedWallId: string | null;
  selectedRoadId: string | null;
  activeCameraId: string | null;
  activeTool: EditorTool;
  wallDrawType: WallType;
  show180Line: boolean;
  snapToGrid: boolean;
  theme: 'light' | 'dark';
  onSelectElement: (id: string | null) => void;
  onSelectWall: (id: string | null) => void;
  onSelectRoad: (id: string | null) => void;
  onSelectCamera: (id: string) => void;
  onUpdateElement: (id: string, patch: Partial<SceneElement>) => void;
  onAddWall: (wall: Omit<WallSegment, 'id'>) => void;
  onAddRoad: (road: Omit<RoadSegment, 'id'>) => void;
  onDeleteWall: (id: string) => void;
  onDeleteRoad: (id: string) => void;
  onToggleSnap: () => void;
  onToggle180Line: () => void;
}

const PIXELS_PER_METER_BASE = 46;

export const FloorPlanCanvas: React.FC<FloorPlanCanvasProps> = ({
  elements,
  walls,
  roads,
  keyframes,
  selectedId,
  selectedWallId,
  selectedRoadId,
  activeCameraId,
  activeTool,
  wallDrawType,
  show180Line,
  snapToGrid,
  theme,
  onSelectElement,
  onSelectWall,
  onSelectRoad,
  onSelectCamera,
  onUpdateElement,
  onAddWall,
  onAddRoad,
  onDeleteWall,
  onDeleteRoad,
  onToggleSnap,
  onToggle180Line,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const isDark = theme === 'dark';

  const dragRef = useRef<
    | {
        mode: 'move';
        elementId: string;
        startWorldX: number;
        startWorldZ: number;
        origX: number;
        origZ: number;
      }
    | {
        mode: 'rotate';
        elementId: string;
        centerX: number;
        centerZ: number;
      }
    | {
        mode: 'pan';
        startClientX: number;
        startClientY: number;
        origPanX: number;
        origPanY: number;
        moved: boolean;
        capturePointerId: number | null;
      }
    | {
        mode: 'draw-wall' | 'draw-road' | 'measure';
        startX: number;
        startZ: number;
        currX: number;
        currZ: number;
        moved: boolean;
        capturePointerId: number | null;
      }
    | null
  >(null);

  const [draftLine, setDraftLine] = useState<{
    kind: 'wall' | 'road' | 'measure';
    x1: number;
    z1: number;
    x2: number;
    z2: number;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setSize({
          width: Math.max(200, entry.contentRect.width),
          height: Math.max(200, entry.contentRect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ppm = PIXELS_PER_METER_BASE * zoom;
  const centerX = size.width / 2 + pan.x;
  const centerY = size.height / 2 + pan.y;

  const worldToScreen = useCallback(
    (wx: number, wz: number) => ({
      sx: centerX + wx * ppm,
      sy: centerY + wz * ppm,
    }),
    [centerX, centerY, ppm]
  );

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { wx: 0, wz: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        wx: (sx - centerX) / ppm,
        wz: (sy - centerY) / ppm,
      };
    },
    [centerX, centerY, ppm]
  );

  const snapValue = useCallback(
    (v: number) => (snapToGrid ? Math.round(v * 4) / 4 : v),
    [snapToGrid]
  );

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((z) => Math.max(0.35, Math.min(3.5, z * factor)));
  };

  const handlePointerDownCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 1 || e.button === 2) {
      dragRef.current = {
        mode: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
        moved: false,
        capturePointerId: e.pointerId,
      };
      return;
    }

    if (e.button !== 0) return;

    const { wx, wz } = screenToWorld(e.clientX, e.clientY);
    const sx = snapValue(wx);
    const sz = snapValue(wz);

    if (activeTool === 'wall' || activeTool === 'road' || activeTool === 'measure') {
      const mode =
        activeTool === 'wall'
          ? 'draw-wall'
          : activeTool === 'road'
          ? 'draw-road'
          : 'measure';
      dragRef.current = {
        mode,
        startX: sx,
        startZ: sz,
        currX: sx,
        currZ: sz,
        moved: false,
        capturePointerId: e.pointerId,
      };
      return;
    }

    // Defer setPointerCapture until actual drag begins so child click/dblclick events fire reliably
    dragRef.current = {
      mode: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
      moved: false,
      capturePointerId: e.pointerId,
    };
  };

  const handlePointerMoveCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.mode === 'pan') {
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      if (Math.hypot(dx, dy) > 3) {
        drag.moved = true;
        if (drag.capturePointerId !== null) {
          try {
            e.currentTarget.setPointerCapture(drag.capturePointerId);
          } catch {
            // ignore
          }
          drag.capturePointerId = null;
        }
      }
      if (drag.moved) {
        setPan({
          x: drag.origPanX + dx,
          y: drag.origPanY + dy,
        });
      }
      return;
    }

    const { wx, wz } = screenToWorld(e.clientX, e.clientY);

    if (drag.mode === 'move') {
      const dx = wx - drag.startWorldX;
      const dz = wz - drag.startWorldZ;
      onUpdateElement(drag.elementId, {
        x: snapValue(drag.origX + dx),
        z: snapValue(drag.origZ + dz),
      });
      return;
    }

    if (drag.mode === 'rotate') {
      const dx = wx - drag.centerX;
      const dz = wz - drag.centerZ;
      let deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
      if (e.shiftKey) {
        deg = Math.round(deg / 15) * 15;
      } else {
        deg = Math.round(deg);
      }
      onUpdateElement(drag.elementId, { rotation: deg });
      return;
    }

    if (drag.mode === 'draw-wall' || drag.mode === 'draw-road' || drag.mode === 'measure') {
      let tx = snapValue(wx);
      let tz = snapValue(wz);
      if (e.shiftKey) {
        const dx = tx - drag.startX;
        const dz = tz - drag.startZ;
        if (Math.abs(dx) > Math.abs(dz) * 2) tz = drag.startZ;
        else if (Math.abs(dz) > Math.abs(dx) * 2) tx = drag.startX;
      }
      if (!drag.moved && Math.hypot(tx - drag.startX, tz - drag.startZ) > 0.15) {
        drag.moved = true;
        if (drag.capturePointerId !== null) {
          try {
            e.currentTarget.setPointerCapture(drag.capturePointerId);
          } catch {
            // ignore
          }
          drag.capturePointerId = null;
        }
      }
      drag.currX = tx;
      drag.currZ = tz;
      if (drag.moved) {
        setDraftLine({
          kind: drag.mode === 'draw-wall' ? 'wall' : drag.mode === 'draw-road' ? 'road' : 'measure',
          x1: drag.startX,
          z1: drag.startZ,
          x2: tx,
          z2: tz,
        });
      }
    }
  };

  const handlePointerUpCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.mode === 'draw-wall') {
      const len = Math.hypot(drag.currX - drag.startX, drag.currZ - drag.startZ);
      if (len >= 0.4) {
        onAddWall({
          x1: drag.startX,
          z1: drag.startZ,
          x2: drag.currX,
          z2: drag.currZ,
          height: 3.1,
          thickness: 0.2,
          wallType: wallDrawType,
          color: '#d8d3c8',
        });
      }
      setDraftLine(null);
    } else if (drag.mode === 'draw-road') {
      const len = Math.hypot(drag.currX - drag.startX, drag.currZ - drag.startZ);
      if (len >= 1.0) {
        onAddRoad({
          x1: drag.startX,
          z1: drag.startZ,
          x2: drag.currX,
          z2: drag.currZ,
          width: 7.0,
          hasCrosswalk: false,
        });
      }
      setDraftLine(null);
    } else if (drag.mode === 'pan' && !drag.moved) {
      onSelectElement(null);
      onSelectWall(null);
      onSelectRoad(null);
    }

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = null;
  };

  const startElementMove = (e: React.PointerEvent, el: SceneElement) => {
    if (activeTool !== 'select' || e.button !== 0) return;
    e.stopPropagation();
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    onSelectElement(el.id);
    if (el.kind === 'camera') {
      onSelectCamera(el.id);
    }
    const { wx, wz } = screenToWorld(e.clientX, e.clientY);
    dragRef.current = {
      mode: 'move',
      elementId: el.id,
      startWorldX: wx,
      startWorldZ: wz,
      origX: el.x,
      origZ: el.z,
    };
  };

  const startElementRotate = (e: React.PointerEvent, el: SceneElement) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = {
      mode: 'rotate',
      elementId: el.id,
      centerX: el.x,
      centerZ: el.z,
    };
  };

  const gridLines = useMemo(() => {
    const minWx = Math.floor(-centerX / ppm) - 1;
    const maxWx = Math.ceil((size.width - centerX) / ppm) + 1;
    const minWz = Math.floor(-centerY / ppm) - 1;
    const maxWz = Math.ceil((size.height - centerY) / ppm) + 1;

    const verticals: number[] = [];
    for (let x = minWx; x <= maxWx; x++) verticals.push(x);
    const horizontals: number[] = [];
    for (let z = minWz; z <= maxWz; z++) horizontals.push(z);
    return { verticals, horizontals };
  }, [centerX, centerY, ppm, size.width, size.height]);

  const actors = elements.filter((el): el is ActorElement => el.kind === 'actor');
  const axisLine = useMemo(() => {
    if (!show180Line || actors.length < 2) return null;
    const a = actors[0];
    const b = actors[1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return null;
    const ux = dx / len;
    const uz = dz / len;
    return {
      x1: a.x - ux * 8,
      z1: a.z - uz * 8,
      x2: b.x + ux * 8,
      z2: b.z + uz * 8,
    };
  }, [actors, show180Line]);

  const selectedKeyframes = useMemo(() => {
    if (!selectedId) return [];
    return keyframes
      .filter((k) => k.elementId === selectedId)
      .sort((a, b) => a.time - b.time);
  }, [keyframes, selectedId]);

  const elementMap = useMemo(
    () => new Map(elements.map((e) => [e.id, e])),
    [elements]
  );

  const labelFill = isDark ? '#D4D4D8' : '#3F3F46';
  const mutedLabelFill = isDark ? '#A1A1AA' : '#71717A';

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-[#EAECEF] dark:bg-[#131418] select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg
        ref={svgRef}
        width={size.width}
        height={size.height}
        className={`block w-full h-full ${
          activeTool === 'select' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
        onWheel={handleWheel}
        onPointerDown={handlePointerDownCanvas}
        onPointerMove={handlePointerMoveCanvas}
        onPointerUp={handlePointerUpCanvas}
      >
        {/* Minimalist Architectural Grid */}
        <g>
          {gridLines.verticals.map((x) => {
            const { sx } = worldToScreen(x, 0);
            const isMajor = x % 5 === 0;
            const stroke = isDark
              ? x === 0
                ? '#2E7D8A'
                : isMajor
                ? '#262930'
                : '#1B1D22'
              : x === 0
              ? '#5B9AA4'
              : isMajor
              ? '#D4DAE2'
              : '#E2E6EC';
            return (
              <line
                key={`vx-${x}`}
                x1={sx}
                y1={0}
                x2={sx}
                y2={size.height}
                stroke={stroke}
                strokeWidth={x === 0 ? 1.4 : 1}
              />
            );
          })}
          {gridLines.horizontals.map((z) => {
            const { sy } = worldToScreen(0, z);
            const isMajor = z % 5 === 0;
            const stroke = isDark
              ? z === 0
                ? '#993D3D'
                : isMajor
                ? '#262930'
                : '#1B1D22'
              : z === 0
              ? '#C96868'
              : isMajor
              ? '#D4DAE2'
              : '#E2E6EC';
            return (
              <line
                key={`hz-${z}`}
                x1={0}
                y1={sy}
                x2={size.width}
                y2={sy}
                stroke={stroke}
                strokeWidth={z === 0 ? 1.4 : 1}
              />
            );
          })}
        </g>

        {/* Roads */}
        <g>
          {roads.map((road) => {
            const p1 = worldToScreen(road.x1, road.z1);
            const p2 = worldToScreen(road.x2, road.z2);
            const wPx = road.width * ppm;
            const isSelected = road.id === selectedRoadId;
            return (
              <g
                key={road.id}
                onPointerDown={(e) => {
                  if (activeTool === 'select' && e.button === 0) {
                    e.stopPropagation();
                    onSelectRoad(road.id);
                  }
                }}
                onClick={(e) => {
                  if (activeTool === 'select') {
                    e.stopPropagation();
                    onSelectRoad(road.id);
                  }
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onDeleteRoad(road.id);
                }}
                className="cursor-pointer"
              >
                <title>Click to select · Press Delete or Double-click to remove road</title>
                <line
                  x1={p1.sx}
                  y1={p1.sy}
                  x2={p2.sx}
                  y2={p2.sy}
                  stroke={isSelected ? '#E07A2E' : isDark ? '#1E2026' : '#D4D4D8'}
                  strokeWidth={wPx + 1.8 * ppm}
                  strokeOpacity={isSelected ? 0.55 : 1}
                />
                <line
                  x1={p1.sx}
                  y1={p1.sy}
                  x2={p2.sx}
                  y2={p2.sy}
                  stroke={isDark ? '#272A32' : '#52525B'}
                  strokeWidth={wPx}
                />
                <line
                  x1={p1.sx}
                  y1={p1.sy}
                  x2={p2.sx}
                  y2={p2.sy}
                  stroke={isSelected ? '#E07A2E' : '#F59E0B'}
                  strokeOpacity={isSelected ? 0.95 : 0.6}
                  strokeWidth={isSelected ? 3 : 2}
                  strokeDasharray="10 10"
                />
              </g>
            );
          })}
        </g>

        {/* 180-degree Action Line */}
        {axisLine && (() => {
          const p1 = worldToScreen(axisLine.x1, axisLine.z1);
          const p2 = worldToScreen(axisLine.x2, axisLine.z2);
          return (
            <g pointerEvents="none">
              <line
                x1={p1.sx}
                y1={p1.sy}
                x2={p2.sx}
                y2={p2.sy}
                stroke="#C26D3D"
                strokeOpacity={0.5}
                strokeWidth={1.5}
                strokeDasharray="6 6"
              />
              <text
                x={(p1.sx + p2.sx) / 2}
                y={(p1.sy + p2.sy) / 2 - 8}
                fill="#C26D3D"
                fillOpacity={0.85}
                fontSize={10}
                textAnchor="middle"
                className="font-mono-tabular"
              >
                180° AXIS LINE
              </text>
            </g>
          );
        })()}

        {/* Walls */}
        <g>
          {walls.map((wall) => {
            const p1 = worldToScreen(wall.x1, wall.z1);
            const p2 = worldToScreen(wall.x2, wall.z2);
            const isSelected = wall.id === selectedWallId;
            const strokeColor = isSelected
              ? '#E07A2E'
              : wall.wallType === 'window'
              ? '#0284C7'
              : wall.wallType === 'door'
              ? '#C26D3D'
              : wall.wallType === 'archway'
              ? '#7C3AED'
              : isDark
              ? '#A1A1AA'
              : '#27272A';
            return (
              <g
                key={wall.id}
                onPointerDown={(e) => {
                  if (activeTool === 'select' && e.button === 0) {
                    e.stopPropagation();
                    onSelectWall(wall.id);
                  }
                }}
                onClick={(e) => {
                  if (activeTool === 'select') {
                    e.stopPropagation();
                    onSelectWall(wall.id);
                  }
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onDeleteWall(wall.id);
                }}
                className="cursor-pointer"
              >
                <title>
                  {wall.wallType.toUpperCase()} Wall (Click to select · Delete or Double-click to remove)
                </title>
                {/* Wide invisible hit target so thin walls are easy to click & double-click */}
                <line
                  x1={p1.sx}
                  y1={p1.sy}
                  x2={p2.sx}
                  y2={p2.sy}
                  stroke="transparent"
                  strokeWidth={Math.max(18, wall.thickness * ppm + 12)}
                  strokeLinecap="square"
                />
                <line
                  x1={p1.sx}
                  y1={p1.sy}
                  x2={p2.sx}
                  y2={p2.sy}
                  stroke={isSelected ? '#E07A2E' : isDark ? '#0B0B0D' : '#FFFFFF'}
                  strokeOpacity={isSelected ? 0.35 : 1}
                  strokeWidth={Math.max(isSelected ? 12 : 8, wall.thickness * ppm + (isSelected ? 8 : 4))}
                  strokeLinecap="square"
                />
                <line
                  x1={p1.sx}
                  y1={p1.sy}
                  x2={p2.sx}
                  y2={p2.sy}
                  stroke={strokeColor}
                  strokeWidth={Math.max(4, wall.thickness * ppm)}
                  strokeDasharray={
                    wall.wallType === 'door' || wall.wallType === 'archway'
                      ? '7 4'
                      : undefined
                  }
                  strokeLinecap="square"
                />
              </g>
            );
          })}
        </g>

        {/* Keyframe Motion Path */}
        {selectedKeyframes.length >= 2 && (
          <g pointerEvents="none">
            <polyline
              fill="none"
              stroke="#C26D3D"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              points={selectedKeyframes
                .map((k) => {
                  const p = worldToScreen(k.x, k.z);
                  return `${p.sx},${p.sy}`;
                })
                .join(' ')}
            />
            {selectedKeyframes.map((k) => {
              const p = worldToScreen(k.x, k.z);
              return (
                <g key={k.id} transform={`translate(${p.sx}, ${p.sy})`}>
                  <rect
                    x={-4}
                    y={-4}
                    width={8}
                    height={8}
                    fill="#C26D3D"
                    transform="rotate(45)"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Parent Lock Tethers */}
        {elements
          .filter((el): el is CameraElement => el.kind === 'camera' && !!el.lockedToId)
          .map((cam) => {
            const target = elementMap.get(cam.lockedToId!);
            if (!target) return null;
            const p1 = worldToScreen(cam.x, cam.z);
            const p2 = worldToScreen(target.x, target.z);
            return (
              <line
                key={`lock-${cam.id}`}
                x1={p1.sx}
                y1={p1.sy}
                x2={p2.sx}
                y2={p2.sy}
                stroke="#7C3AED"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                pointerEvents="none"
              />
            );
          })}

        {/* Lights */}
        {elements
          .filter((el): el is LightElement => el.kind === 'light')
          .map((light) => {
            const { sx, sy } = worldToScreen(light.x, light.z);
            const isSelected = light.id === selectedId;
            const hex = kelvinToHex(light.colorTemp);
            const halfAngle = ((light.beamAngle / 2) * Math.PI) / 180;
            const rangePx = (2.8 + light.intensity * 1.1) * ppm;
            const bx = Math.sin(halfAngle) * rangePx;
            const by = -Math.cos(halfAngle) * rangePx;

            return (
              <g
                key={light.id}
                transform={`translate(${sx}, ${sy})`}
                onPointerDown={(e) => startElementMove(e, light)}
                className="cursor-move"
              >
                <g transform={`rotate(${light.rotation})`}>
                  <path
                    d={`M 0 0 L ${-bx} ${by} A ${rangePx} ${rangePx} 0 0 1 ${bx} ${by} Z`}
                    fill={hex}
                    fillOpacity={isDark ? 0.14 : 0.22}
                    stroke={hex}
                    strokeOpacity={0.5}
                    strokeWidth={1}
                  />
                  {light.fixtureType === 'softbox' || light.fixtureType === 'led_panel' ? (
                    <rect
                      x={-13}
                      y={-7}
                      width={26}
                      height={14}
                      rx={2}
                      fill={isDark ? '#1F2126' : '#FFFFFF'}
                      stroke={isSelected ? '#E07A2E' : hex}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                  ) : (
                    <circle
                      cx={0}
                      cy={0}
                      r={10}
                      fill={isDark ? '#1F2126' : '#FFFFFF'}
                      stroke={isSelected ? '#E07A2E' : hex}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                  )}
                  <circle cx={0} cy={-5} r={3} fill={hex} />
                </g>
                <text
                  y={22}
                  textAnchor="middle"
                  fill={mutedLabelFill}
                  fontSize={10}
                  className="pointer-events-none"
                >
                  {light.name}
                </text>
              </g>
            );
          })}

        {/* Props */}
        {elements
          .filter((el): el is PropElement => el.kind === 'prop')
          .map((prop) => {
            const { sx, sy } = worldToScreen(prop.x, prop.z);
            const isSelected = prop.id === selectedId;
            return (
              <g
                key={prop.id}
                transform={`translate(${sx}, ${sy})`}
                onPointerDown={(e) => startElementMove(e, prop)}
                className="cursor-move"
              >
                <g transform={`rotate(${prop.rotation}) scale(${prop.scale})`}>
                  {renderPropSymbol(prop, ppm, isSelected, isDark)}
                </g>
                <text
                  y={Math.max(22, ppm * 0.6)}
                  textAnchor="middle"
                  fill={mutedLabelFill}
                  fontSize={10}
                  className="pointer-events-none"
                >
                  {prop.name}
                </text>
              </g>
            );
          })}

        {/* Actors */}
        {actors.map((actor) => {
          const { sx, sy } = worldToScreen(actor.x, actor.z);
          const isSelected = actor.id === selectedId;
          const r = Math.max(11, 0.25 * ppm);
          return (
            <g
              key={actor.id}
              transform={`translate(${sx}, ${sy})`}
              onPointerDown={(e) => startElementMove(e, actor)}
              className="cursor-move"
            >
              <g transform={`rotate(${actor.rotation})`}>
                {actor.showEyeline && (
                  <line
                    x1={0}
                    y1={-r}
                    x2={0}
                    y2={-r - 1.8 * ppm}
                    stroke={isDark ? '#A1A1AA' : '#52525B'}
                    strokeOpacity={0.5}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                )}
                <ellipse
                  cx={0}
                  cy={0}
                  rx={r * 1.15}
                  ry={r * 0.68}
                  fill={actor.shirtColor}
                  stroke={isSelected ? '#E07A2E' : isDark ? '#F4F4F5' : '#18181B'}
                  strokeWidth={isSelected ? 2.5 : 1.2}
                />
                <polygon
                  points={`0,${-r * 0.98} ${-r * 0.3},${-r * 0.4} ${r * 0.3},${-r * 0.4}`}
                  fill={actor.skinTone}
                />
                <circle
                  cx={0}
                  cy={-r * 0.12}
                  r={r * 0.48}
                  fill={actor.skinTone}
                  stroke="#18181B"
                  strokeWidth={1}
                />
              </g>
              <text
                y={r + 14}
                textAnchor="middle"
                fill={labelFill}
                fontSize={10}
                fontWeight={500}
                className="pointer-events-none"
              >
                {actor.name}
              </text>
            </g>
          );
        })}

        {/* Cameras & Optical FOV Cones */}
        {elements
          .filter((el): el is CameraElement => el.kind === 'camera')
          .map((cam) => {
            const { sx, sy } = worldToScreen(cam.x, cam.z);
            const isSelected = cam.id === selectedId;
            const isActiveCam = cam.id === activeCameraId;
            const fov = calculateOpticalFOV(
              cam.sensorId,
              cam.focalLength,
              cam.anamorphic,
              cam.aspectRatio
            );
            const halfRad = ((fov.hFovDeg / 2) * Math.PI) / 180;
            const coneLen = Math.max(3.8, cam.focusDistance + 1.4) * ppm;
            const cx = Math.sin(halfRad) * coneLen;
            const cy = -Math.cos(halfRad) * coneLen;

            const focusPx = cam.focusDistance * ppm;
            const fx = Math.sin(halfRad) * focusPx;
            const fy = -Math.cos(halfRad) * focusPx;

            return (
              <g
                key={cam.id}
                transform={`translate(${sx}, ${sy})`}
                onPointerDown={(e) => startElementMove(e, cam)}
                className="cursor-move"
              >
                <g transform={`rotate(${cam.rotation})`}>
                  <path
                    d={`M 0 0 L ${-cx} ${cy} A ${coneLen} ${coneLen} 0 0 1 ${cx} ${cy} Z`}
                    fill={cam.color}
                    fillOpacity={isActiveCam ? 0.14 : 0.06}
                    stroke={cam.color}
                    strokeOpacity={isActiveCam ? 0.8 : 0.38}
                    strokeWidth={isActiveCam ? 1.5 : 1}
                  />
                  <path
                    d={`M ${-fx} ${fy} A ${focusPx} ${focusPx} 0 0 1 ${fx} ${fy}`}
                    fill="none"
                    stroke={cam.color}
                    strokeOpacity={0.85}
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                  <rect
                    x={-5}
                    y={-18}
                    width={10}
                    height={9}
                    rx={1.5}
                    fill={isDark ? '#D4D4D8' : '#3F3F46'}
                    stroke={isDark ? '#0B0B0D' : '#FFFFFF'}
                    strokeWidth={1}
                  />
                  <rect
                    x={-11}
                    y={-10}
                    width={22}
                    height={20}
                    rx={4}
                    fill={isActiveCam ? cam.color : isDark ? '#27272A' : '#18181B'}
                    stroke={isSelected ? '#C26D3D' : isDark ? '#F4F4F5' : '#FFFFFF'}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />
                </g>
                <text
                  y={4}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={10}
                  fontWeight={700}
                  className="pointer-events-none font-mono-tabular"
                >
                  {cam.label}
                </text>
                <text
                  y={24}
                  textAnchor="middle"
                  fill={cam.color}
                  fontSize={10}
                  fontWeight={600}
                  className="pointer-events-none font-mono-tabular"
                >
                  {cam.label}-Cam · {Math.round(cam.focalLength)}mm
                </text>
              </g>
            );
          })}

        {/* Rotation Handle */}
        {selectedId &&
          (() => {
            const sel = elementMap.get(selectedId);
            if (!sel) return null;
            const { sx, sy } = worldToScreen(sel.x, sel.z);
            const handleDist = Math.max(36, 0.85 * ppm);
            const rad = (sel.rotation * Math.PI) / 180;
            const hx = sx + Math.sin(rad) * handleDist;
            const hy = sy - Math.cos(rad) * handleDist;
            return (
              <g>
                <circle
                  cx={sx}
                  cy={sy}
                  r={handleDist}
                  fill="none"
                  stroke="#C26D3D"
                  strokeOpacity={0.55}
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                  pointerEvents="none"
                />
                <line
                  x1={sx}
                  y1={sy}
                  x2={hx}
                  y2={hy}
                  stroke="#C26D3D"
                  strokeOpacity={0.75}
                  strokeWidth={1.2}
                  pointerEvents="none"
                />
                <circle
                  cx={hx}
                  cy={hy}
                  r={7}
                  fill="#C26D3D"
                  stroke={isDark ? '#0B0B0D' : '#FFFFFF'}
                  strokeWidth={2}
                  className="cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => startElementRotate(e, sel)}
                >
                  <title>Drag to rotate (Hold Shift for 15° snap)</title>
                </circle>
              </g>
            );
          })()}

        {/* Draft line */}
        {draftLine &&
          (() => {
            const p1 = worldToScreen(draftLine.x1, draftLine.z1);
            const p2 = worldToScreen(draftLine.x2, draftLine.z2);
            const dist = Math.hypot(
              draftLine.x2 - draftLine.x1,
              draftLine.z2 - draftLine.z1
            );
            const feet = dist * 3.28084;
            return (
              <g pointerEvents="none">
                <line
                  x1={p1.sx}
                  y1={p1.sy}
                  x2={p2.sx}
                  y2={p2.sy}
                  stroke={
                    draftLine.kind === 'measure'
                      ? '#38BDF8'
                      : draftLine.kind === 'road'
                      ? '#71717A'
                      : '#E07A2E'
                  }
                  strokeWidth={draftLine.kind === 'road' ? 7 * ppm : 4}
                  strokeOpacity={draftLine.kind === 'road' ? 0.35 : 0.9}
                  strokeDasharray={draftLine.kind === 'measure' ? '5 4' : undefined}
                />
                <rect
                  x={(p1.sx + p2.sx) / 2 - 44}
                  y={(p1.sy + p2.sy) / 2 - 24}
                  width={88}
                  height={20}
                  rx={4}
                  fill={isDark ? '#1F2126' : '#FFFFFF'}
                  stroke="#E07A2E"
                  strokeWidth={1}
                />
                <text
                  x={(p1.sx + p2.sx) / 2}
                  y={(p1.sy + p2.sy) / 2 - 11}
                  fill={isDark ? '#F4F4F5' : '#18181B'}
                  fontSize={10}
                  textAnchor="middle"
                  className="font-mono-tabular"
                >
                  {dist.toFixed(2)}m ({feet.toFixed(1)}ft)
                </text>
              </g>
            );
          })()}
      </svg>

      {/* Minimalist Floor Plan Tag */}
      <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-2 pointer-events-auto">
        <span className="rounded bg-[#f7f8fa]/95 dark:bg-[#1f2126]/95 border border-[#cfd4dc] dark:border-[#2e3138] px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-300 font-mono-tabular shadow-xs">
          Floor Plan · 1sq = 1m
        </span>
        {activeTool !== 'select' && (
          <span className="rounded bg-[#C85A17] dark:bg-[#E07A2E] text-white px-2 py-0.5 text-[10px] font-medium shadow-xs">
            {activeTool === 'wall'
              ? `Drag to draw ${wallDrawType} wall · Double-click wall to remove`
              : activeTool === 'road'
              ? 'Drag to draw road · Double-click road to remove'
              : 'Drag between two points to measure'}
          </span>
        )}
        {selectedWallId && (
          <button
            onClick={() => onDeleteWall(selectedWallId)}
            className="flex items-center gap-1 rounded bg-red-600 hover:bg-red-500 text-white px-2 py-0.5 text-[10px] font-medium shadow-xs cursor-pointer"
            title="Delete selected wall (Del)"
          >
            <Trash2 className="w-3 h-3" />
            Delete Wall
          </button>
        )}
        {selectedRoadId && (
          <button
            onClick={() => onDeleteRoad(selectedRoadId)}
            className="flex items-center gap-1 rounded bg-red-600 hover:bg-red-500 text-white px-2 py-0.5 text-[10px] font-medium shadow-xs cursor-pointer"
            title="Delete selected road (Del)"
          >
            <Trash2 className="w-3 h-3" />
            Delete Road
          </button>
        )}
      </div>

      {/* Bottom Right Minimalist Controls */}
      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-0.5 rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-[#f7f8fa]/95 dark:bg-[#1f2126]/95 p-0.5 shadow-sm">
        <button
          onClick={onToggle180Line}
          className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
            show180Line
              ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
          }`}
          title="Toggle 180° Axis of Action Line"
        >
          <Compass className="w-3 h-3" />
          180°
        </button>
        <button
          onClick={onToggleSnap}
          className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
            snapToGrid
              ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
          }`}
          title="Snap to 0.25m Grid"
        >
          <Grid className="w-3 h-3" />
          Snap
        </button>
        <div className="h-3.5 w-px bg-[#cfd4dc] dark:bg-[#2e3138] mx-0.5" />
        <button
          onClick={() => setZoom((z) => Math.max(0.35, z - 0.15))}
          className="rounded p-1 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-[#2b2e35] cursor-pointer"
          aria-label="Zoom out floor plan"
        >
          <Minus className="w-3 h-3" />
        </button>
        <span className="w-9 text-center text-[10px] text-zinc-700 dark:text-zinc-300 font-mono-tabular">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom((z) => Math.min(3.5, z + 0.15))}
          className="rounded p-1 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-[#2b2e35] cursor-pointer"
          aria-label="Zoom in floor plan"
        >
          <Plus className="w-3 h-3" />
        </button>
        <button
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="rounded p-1 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-[#2b2e35] cursor-pointer"
          title="Reset view"
          aria-label="Reset floor plan view"
        >
          <Maximize2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

function renderPropSymbol(prop: PropElement, ppm: number, isSelected: boolean, isDark: boolean) {
  const stroke = isSelected ? '#E07A2E' : isDark ? '#A1A1AA' : '#3F3F46';
  const sw = isSelected ? 2.4 : 1.2;

  switch (prop.propType) {
    case 'table':
    case 'picnic_table':
      return <rect x={-0.85 * ppm} y={-0.45 * ppm} width={1.7 * ppm} height={0.9 * ppm} rx={3} fill={prop.color} stroke={stroke} strokeWidth={sw} />;
    case 'conference_table':
      return <rect x={-1.5 * ppm} y={-0.6 * ppm} width={3.0 * ppm} height={1.2 * ppm} rx={4} fill={prop.color} stroke={stroke} strokeWidth={sw} />;
    case 'coffee_table':
      return <rect x={-0.62 * ppm} y={-0.35 * ppm} width={1.24 * ppm} height={0.7 * ppm} rx={3} fill={prop.color} stroke={stroke} strokeWidth={sw} />;
    case 'desk':
      return <rect x={-0.75 * ppm} y={-0.375 * ppm} width={1.5 * ppm} height={0.75 * ppm} rx={2} fill={prop.color} stroke={stroke} strokeWidth={sw} />;
    case 'bed':
    case 'single_bed': {
      const bw = prop.propType === 'single_bed' ? 1.05 : 1.65;
      return (
        <g>
          <rect x={-(bw / 2) * ppm} y={-1.05 * ppm} width={bw * ppm} height={2.1 * ppm} rx={4} fill={prop.color} stroke={stroke} strokeWidth={sw} />
          <rect x={-(bw / 2 - 0.1) * ppm} y={-0.9 * ppm} width={(bw - 0.2) * ppm} height={0.4 * ppm} rx={2} fill="#F4F4F5" />
        </g>
      );
    }
    case 'bookshelf':
    case 'wardrobe':
    case 'dresser':
      return <rect x={-0.62 * ppm} y={-0.24 * ppm} width={1.24 * ppm} height={0.48 * ppm} rx={1} fill={prop.color} stroke={stroke} strokeWidth={sw} />;
    case 'counter':
    case 'kitchen_island':
    case 'tv_console':
      return <rect x={-1.0 * ppm} y={-0.35 * ppm} width={2.0 * ppm} height={0.7 * ppm} rx={2} fill={prop.color} stroke={stroke} strokeWidth={sw} />;
    case 'area_rug':
      return <rect x={-1.4 * ppm} y={-1.0 * ppm} width={2.8 * ppm} height={2.0 * ppm} rx={2} fill={prop.color} fillOpacity={0.35} stroke={stroke} strokeWidth={sw} />;
    case 'pillar':
    case 'concrete_column':
    case 'floor_plant':
    case 'tree':
    case 'pine_tree':
    case 'bush': {
      const r = prop.propType === 'tree' || prop.propType === 'pine_tree' ? 1.1 * ppm : prop.propType === 'bush' ? 0.55 * ppm : 0.3 * ppm;
      return (
        <g>
          <circle cx={0} cy={0} r={r} fill={prop.color} fillOpacity={0.75} stroke={stroke} strokeWidth={sw} />
          <circle cx={0} cy={0} r={r * 0.25} fill="#52341E" />
        </g>
      );
    }
    case 'stairs':
    case 'spiral_stairs':
      return (
        <g>
          <rect x={-0.55 * ppm} y={-1.15 * ppm} width={1.1 * ppm} height={2.3 * ppm} fill={prop.color} stroke={stroke} strokeWidth={sw} />
          {[-0.8, -0.4, 0, 0.4, 0.8].map((y) => (
            <line key={y} x1={-0.55 * ppm} y1={y * ppm} x2={0.55 * ppm} y2={y * ppm} stroke="#18181B" strokeWidth={1} />
          ))}
        </g>
      );
    case 'bench':
    case 'dining_booth':
      return <rect x={-0.8 * ppm} y={-0.3 * ppm} width={1.6 * ppm} height={0.6 * ppm} rx={2} fill={prop.color} stroke={stroke} strokeWidth={sw} />;
    case 'streetlight':
      return <circle cx={0} cy={0} r={0.2 * ppm} fill="#FEF08A" stroke={stroke} strokeWidth={sw} />;
    case 'chair':
    case 'armchair':
    case 'dining_chair':
    case 'office_chair':
    case 'bar_stool': {
      const s = 0.55 * ppm;
      return (
        <g>
          <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={2} fill={prop.color} stroke={stroke} strokeWidth={sw} />
          <rect x={-s / 2} y={s / 2 - 4} width={s} height={4} fill="#D4D4D8" />
        </g>
      );
    }
    case 'sofa':
    case 'sectional_sofa': {
      const w = 2.1 * ppm;
      const h = 0.9 * ppm;
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={4} fill={prop.color} stroke={stroke} strokeWidth={sw} />
          <rect x={-w / 2} y={h / 2 - h * 0.25} width={w} height={h * 0.25} rx={2} fill="#27272A" />
        </g>
      );
    }
    case 'car':
    case 'suv':
    case 'sports_car':
    case 'pickup_truck': {
      const w = 1.9 * ppm;
      const l = prop.propType === 'pickup_truck' ? 4.9 * ppm : 4.3 * ppm;
      return (
        <g>
          <rect x={-w / 2} y={-l / 2} width={w} height={l} rx={8} fill={prop.color} stroke={stroke} strokeWidth={sw} />
          <rect x={-w * 0.38} y={-l * 0.26} width={w * 0.76} height={l * 0.22} rx={2} fill="#18181B" />
          <rect x={-w * 0.38} y={l * 0.14} width={w * 0.76} height={l * 0.16} rx={2} fill="#18181B" />
        </g>
      );
    }
    case 'dolly_track':
    case 'dolly_curved': {
      const w = 0.75 * ppm;
      const l = 4.0 * ppm;
      return (
        <g>
          <line x1={-w / 2} y1={-l / 2} x2={-w / 2} y2={l / 2} stroke="#94A3B8" strokeWidth={3} />
          <line x1={w / 2} y1={-l / 2} x2={w / 2} y2={l / 2} stroke="#94A3B8" strokeWidth={3} />
          {[-1.5, -0.75, 0, 0.75, 1.5].map((yOff) => (
            <line key={yOff} x1={-w / 2} y1={yOff * ppm} x2={w / 2} y2={yOff * ppm} stroke="#64748B" strokeWidth={2} />
          ))}
        </g>
      );
    }
    case 'neg_flag':
    case 'bounce_board':
    case 'diffusion_frame':
    case 'green_screen': {
      const half = prop.propType === 'green_screen' || prop.propType === 'diffusion_frame' ? 1.4 : 0.65;
      return <line x1={-half * ppm} y1={0} x2={half * ppm} y2={0} stroke={isSelected ? '#E07A2E' : prop.color} strokeWidth={6} />;
    }
    default: {
      const s = 0.75 * ppm;
      return <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={2} fill={prop.color} stroke={stroke} strokeWidth={sw} />;
    }
  }
}
