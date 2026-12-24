import React, { useMemo, useState } from 'react';
import {
  Box,
  Camera,
  Copy,
  Lightbulb,
  Route,
  Search,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { PrevisProject, SceneElement } from '../types/previs';

type OutlinerFilter = 'all' | 'camera' | 'actor' | 'light' | 'prop' | 'set';

interface SceneOutlinerProps {
  project: PrevisProject;
  selectedId: string | null;
  selectedWallId: string | null;
  selectedRoadId: string | null;
  activeCameraId: string | null;
  onSelectElement: (el: SceneElement) => void;
  onSelectWall: (wallId: string) => void;
  onSelectRoad: (roadId: string) => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onDeleteWall: (id: string) => void;
  onDeleteRoad: (id: string) => void;
}

export const SceneOutliner: React.FC<SceneOutlinerProps> = ({
  project,
  selectedId,
  selectedWallId,
  selectedRoadId,
  activeCameraId,
  onSelectElement,
  onSelectWall,
  onSelectRoad,
  onDuplicateElement,
  onDeleteElement,
  onDeleteWall,
  onDeleteRoad,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<OutlinerFilter>('all');

  const q = query.trim().toLowerCase();

  const grouped = useMemo(() => {
    const matchText = (text: string) => !q || text.toLowerCase().includes(q);

    const cameras =
      filter === 'all' || filter === 'camera'
        ? project.elements.filter(
            (e): e is Extract<SceneElement, { kind: 'camera' }> =>
              e.kind === 'camera' &&
              matchText(`${e.name} ${e.label} ${e.aspectRatio} ${e.focalLength}mm`)
          )
        : [];

    const actors =
      filter === 'all' || filter === 'actor'
        ? project.elements.filter(
            (e): e is Extract<SceneElement, { kind: 'actor' }> =>
              e.kind === 'actor' && matchText(`${e.name} ${e.pose} ${e.gender ?? ''}`)
          )
        : [];

    const lights =
      filter === 'all' || filter === 'light'
        ? project.elements.filter(
            (e): e is Extract<SceneElement, { kind: 'light' }> =>
              e.kind === 'light' && matchText(`${e.name} ${e.fixtureType}`)
          )
        : [];

    const props =
      filter === 'all' || filter === 'prop'
        ? project.elements.filter(
            (e): e is Extract<SceneElement, { kind: 'prop' }> =>
              e.kind === 'prop' &&
              matchText(`${e.name} ${e.propType} ${e.customModelName ?? ''}`)
          )
        : [];

    const walls =
      filter === 'all' || filter === 'set'
        ? project.walls.filter((w, idx) =>
            matchText(`wall ${idx + 1} ${w.wallType} ${w.id}`)
          )
        : [];

    const roads =
      filter === 'all' || filter === 'set'
        ? project.roads.filter((r, idx) => matchText(`road ${idx + 1} ${r.id}`))
        : [];

    return { cameras, actors, lights, props, walls, roads };
  }, [project.elements, project.walls, project.roads, filter, q]);

  const totalMatches =
    grouped.cameras.length +
    grouped.actors.length +
    grouped.lights.length +
    grouped.props.length +
    grouped.walls.length +
    grouped.roads.length;

  const renderElementRow = (
    el: SceneElement,
    Icon: React.FC<{ className?: string }>,
    detail: string,
    extraBadge?: string
  ) => {
    const isSelected = selectedId === el.id;
    const isActiveCam = el.kind === 'camera' && activeCameraId === el.id;
    return (
      <div
        key={el.id}
        className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] transition-colors border ${
          isSelected
            ? 'bg-[#E07A2E]/18 border-[#E07A2E]/55 text-[#181A1F] dark:text-white font-semibold'
            : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5 text-zinc-700 dark:text-zinc-300'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectElement(el)}
          className="flex flex-1 min-w-0 items-center gap-1.5 text-left cursor-pointer"
          title={`Select ${el.name} (${detail})`}
        >
          <Icon
            className={`w-3.5 h-3.5 shrink-0 ${
              isSelected || isActiveCam
                ? 'text-[#C85A17] dark:text-[#E07A2E]'
                : 'text-zinc-400 dark:text-zinc-500'
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="truncate leading-tight">
              {el.name}
              {extraBadge ? (
                <span className="ml-1 text-[9px] font-mono-tabular text-[#C85A17] dark:text-[#E07A2E]">
                  {extraBadge}
                </span>
              ) : null}
            </div>
            <div className="truncate text-[9px] font-mono-tabular text-zinc-500 dark:text-zinc-400 font-normal">
              {detail}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicateElement(el.id);
            }}
            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            title={`Duplicate ${el.name}`}
            aria-label={`Duplicate ${el.name}`}
          >
            <Copy className="w-2.5 h-2.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteElement(el.id);
            }}
            className="p-1 rounded hover:bg-red-500/15 text-zinc-500 hover:text-red-500 cursor-pointer"
            title={`Delete ${el.name}`}
            aria-label={`Delete ${el.name}`}
          >
            <Trash2 className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-snug">
        Select any object directly by name — even if it sits underneath another item.
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-3 h-3 text-zinc-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search object name..."
          className="st-well w-full rounded-lg pl-6 pr-6 py-1.5 text-[10px] text-[#181A1F] dark:text-[#ECEEF2] placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-[#E07A2E]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear object search"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Filter strip */}
      <div className="flex flex-wrap gap-1">
        {(
          [
            ['all', 'All'],
            ['camera', 'Cam'],
            ['actor', 'Cast'],
            ['light', 'Light'],
            ['prop', 'Prop'],
            ['set', 'Set'],
          ] as [OutlinerFilter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-md px-1.5 py-0.5 text-[9px] font-medium cursor-pointer transition-colors ${
              filter === id
                ? 'st-pill-active font-semibold'
                : 'st-tile text-zinc-600 dark:text-zinc-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Grouped list */}
      <div className="space-y-2.5">
        {grouped.cameras.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Cameras ({grouped.cameras.length})
            </div>
            {grouped.cameras.map((cam) =>
              renderElementRow(
                cam,
                Camera,
                `${Math.round(cam.focalLength)}mm · ${cam.aspectRatio}`,
                activeCameraId === cam.id ? 'LIVE' : undefined
              )
            )}
          </div>
        )}

        {grouped.actors.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Cast ({grouped.actors.length})
            </div>
            {grouped.actors.map((actor) =>
              renderElementRow(
                actor,
                User,
                `${actor.pose} · (${actor.x.toFixed(1)}, ${actor.z.toFixed(1)})`
              )
            )}
          </div>
        )}

        {grouped.lights.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Lights ({grouped.lights.length})
            </div>
            {grouped.lights.map((light) =>
              renderElementRow(
                light,
                Lightbulb,
                `${light.fixtureType} · ${light.colorTemp}K · y=${light.y.toFixed(1)}m`
              )
            )}
          </div>
        )}

        {grouped.props.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Props &amp; Models ({grouped.props.length})
            </div>
            {grouped.props.map((prop) =>
              renderElementRow(
                prop,
                Box,
                prop.customModelName
                  ? `${prop.customModelName} · y=${prop.y.toFixed(1)}m`
                  : `${prop.propType.replace(/_/g, ' ')} · y=${prop.y.toFixed(1)}m`
              )
            )}
          </div>
        )}

        {grouped.walls.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Walls ({grouped.walls.length})
            </div>
            {grouped.walls.map((w, idx) => {
              const isSelected = selectedWallId === w.id;
              const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
              return (
                <div
                  key={w.id}
                  className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] border ${
                    isSelected
                      ? 'bg-[#E07A2E]/18 border-[#E07A2E]/55 text-[#181A1F] dark:text-white font-semibold'
                      : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectWall(w.id)}
                    className="flex flex-1 min-w-0 items-center gap-1.5 text-left cursor-pointer"
                  >
                    <Square className="w-3 h-3 shrink-0 text-zinc-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate leading-tight capitalize">
                        Wall {idx + 1} · {w.wallType}
                      </div>
                      <div className="text-[9px] font-mono-tabular text-zinc-500 dark:text-zinc-400 font-normal">
                        {len.toFixed(1)}m long
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteWall(w.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/15 text-zinc-500 hover:text-red-500 cursor-pointer shrink-0"
                    title={`Delete Wall ${idx + 1}`}
                    aria-label={`Delete Wall ${idx + 1}`}
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {grouped.roads.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-1 text-[9px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Roads ({grouped.roads.length})
            </div>
            {grouped.roads.map((r, idx) => {
              const isSelected = selectedRoadId === r.id;
              const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
              return (
                <div
                  key={r.id}
                  className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] border ${
                    isSelected
                      ? 'bg-[#E07A2E]/18 border-[#E07A2E]/55 text-[#181A1F] dark:text-white font-semibold'
                      : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectRoad(r.id)}
                    className="flex flex-1 min-w-0 items-center gap-1.5 text-left cursor-pointer"
                  >
                    <Route className="w-3 h-3 shrink-0 text-zinc-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate leading-tight">Road {idx + 1}</div>
                      <div className="text-[9px] font-mono-tabular text-zinc-500 dark:text-zinc-400 font-normal">
                        {len.toFixed(1)}m · {r.width.toFixed(1)}m wide
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteRoad(r.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/15 text-zinc-500 hover:text-red-500 cursor-pointer shrink-0"
                    title={`Delete Road ${idx + 1}`}
                    aria-label={`Delete Road ${idx + 1}`}
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {totalMatches === 0 && (
          <div className="py-6 text-center text-[10px] text-zinc-400">
            No objects match your filter.
          </div>
        )}
      </div>
    </div>
  );
};
