import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Baby,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Coffee,
  Columns2,
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  Hammer,
  HelpCircle,
  Layers,
  Lightbulb,
  Maximize2,
  Moon,
  MousePointer2,
  Route,
  Ruler,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Upload,
  User,
  UserRound,
  Users,
  WifiOff,
} from 'lucide-react';
import {
  ActorElement,
  ActorGender,
  AiScenePatch,
  CameraElement,
  CameraMotionPreset,
  DeviceAiSettings,
  EasingType,
  EditorTool,
  EnvironmentPreset,
  FloorMaterial,
  Keyframe,
  LightElement,
  PrevisProject,
  PropElement,
  PropType,
  RoadSegment,
  SceneElement,
  ShotSnapshot,
  ViewfinderHUDSettings,
  WallSegment,
  WallType,
} from './types/previs';
import {
  ASSET_CATEGORIES,
  AssetCategoryId,
  PROP_ASSET_CATALOG,
} from './data/assetCatalog';
import { SCENE_PRESETS } from './data/presets';
import { CAMERA_TYPE_PRESETS, CameraTypePreset, estimateShotSize, getSensorById } from './data/cameraDatabase';
import { evaluateSceneAtTime, formatTimecode, interpolateElementAtTime } from './utils/interpolation';
import {
  clearByokApiKey,
  clearLocalWorkspaceDraft,
  clearRecentScenesCookie,
  downloadProjectJSON,
  loadClearOnClosePref,
  loadDeviceAiSettings,
  loadProjectLocal,
  loadRecentScenesCookie,
  loadThemeLocal,
  loadUiMoodLocal,
  RecentSceneEntry,
  recordRecentSceneCookie,
  sanitizeImportedProject,
  saveClearOnClosePref,
  saveDeviceAiSettings,
  saveProjectLocal,
  saveThemeLocal,
  saveUiMoodLocal,
  UiMood,
} from './utils/storage';
import { importBlenderFile } from './utils/blenderImport';
import { FloorPlanCanvas } from './components/FloorPlanCanvas';
import { Viewfinder3D, Viewfinder3DHandle } from './components/Viewfinder3D';
import { InspectorPanel } from './components/InspectorPanel';
import { SceneOutliner } from './components/SceneOutliner';
import { TimelineBar } from './components/TimelineBar';
import { ShotListModal } from './components/ShotListModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SetBuilderModal, createRoomWalls } from './components/SetBuilderModal';
import { SecurityModal } from './components/SecurityModal';
import { HelpModal } from './components/HelpModal';
import { VideoStudioModal } from './components/VideoStudioModal';
import { AiAssistantModal } from './components/AiAssistantModal';
import { CollabRoomDock, CollabRoomModal } from './components/CollabRoomModal';
import {
  CREATOR_PROFILE_URL,
  SupportModal,
} from './components/SupportModal';
import { useCollabRoom } from './hooks/useCollabRoom';
import { useOnlineStatus } from './hooks/useOnlineStatus';

const CAMERA_COLORS = ['#E07A2E', '#38BDF8', '#10B981', '#F59E0B', '#EC4899'];

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const { isOnline } = useOnlineStatus();

  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemeLocal());
  const [uiMood, setUiMood] = useState<UiMood>(() => loadUiMoodLocal());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#16181D' : '#E6E9EF');
    }
    saveThemeLocal(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-ui-mood', uiMood);
    saveUiMoodLocal(uiMood);
  }, [uiMood]);

  const [project, setProject] = useState<PrevisProject>(() => {
    return loadProjectLocal() ?? SCENE_PRESETS[0].build();
  });

  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const firstCam = (loadProjectLocal() ?? SCENE_PRESETS[0].build()).elements.find(
      (e) => e.kind === 'camera'
    );
    return firstCam?.id ?? null;
  });
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [selectedRoadId, setSelectedRoadId] = useState<string | null>(null);

  const [activeCameraId, setActiveCameraId] = useState<string | null>(() => {
    const firstCam = (loadProjectLocal() ?? SCENE_PRESETS[0].build()).elements.find(
      (e) => e.kind === 'camera'
    );
    return firstCam?.id ?? null;
  });

  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [wallDrawType, setWallDrawType] = useState<WallType>('solid');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [layoutMode, setLayoutMode] = useState<'split' | 'floor' | 'viewfinder'>('split');

  const [leftDrawerOpen, setLeftDrawerOpen] = useState(true);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(true);
  const [leftSidebarTab, setLeftSidebarTab] = useState<'assets' | 'objects'>('assets');

  const [assetCategory, setAssetCategory] = useState<AssetCategoryId>('all');
  const [assetSearch, setAssetSearch] = useState('');

  const [showPresetsMenu, setShowPresetsMenu] = useState(false);
  const [showSetBuilder, setShowSetBuilder] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showVideoStudio, setShowVideoStudio] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [roomDockOpen, setRoomDockOpen] = useState(true);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [deviceAiSettings, setDeviceAiSettings] = useState<DeviceAiSettings>(() =>
    loadDeviceAiSettings()
  );
  const [clearOnClose, setClearOnClose] = useState<boolean>(() => loadClearOnClosePref());
  const [recentScenes, setRecentScenes] = useState<RecentSceneEntry[]>(() =>
    loadRecentScenesCookie()
  );

  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [keyframeNotice, setKeyframeNotice] = useState<string | null>(null);

  const [hud, setHud] = useState<ViewfinderHUDSettings>({
    guideMode: 'thirds',
    showSafeZones: true,
    showTelemetry: true,
    showDoFBar: true,
    show180Line: true,
  });

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [easing, setEasing] = useState<EasingType>('easeInOut');

  const [shotSnapshots, setShotSnapshots] = useState<ShotSnapshot[] | null>(null);
  const viewfinderRef = useRef<Viewfinder3DHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const blenderInputRef = useRef<HTMLInputElement>(null);
  const keyNoticeTimerRef = useRef<number | null>(null);
  const [blenderImporting, setBlenderImporting] = useState(false);
  const latestProjectRef = useRef<PrevisProject>(project);
  latestProjectRef.current = project;
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const easingRef = useRef(easing);
  easingRef.current = easing;
  const isRemoteUpdateRef = useRef(false);
  const handledInviteRef = useRef(false);

  // Debounced localStorage persistence (skipped in Clear-on-Close private session mode)
  useEffect(() => {
    if (clearOnClose) {
      clearLocalWorkspaceDraft();
      return;
    }
    const timer = window.setTimeout(() => {
      saveProjectLocal(project);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [project, clearOnClose]);

  useEffect(() => {
    const handleUnload = () => {
      if (clearOnClose) {
        clearLocalWorkspaceDraft();
        fetch('/api/session', {
          method: 'DELETE',
          credentials: 'same-origin',
          keepalive: true,
        }).catch(() => {});
      } else {
        saveProjectLocal(latestProjectRef.current);
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      if (!clearOnClose) {
        saveProjectLocal(latestProjectRef.current);
      }
    };
  }, [clearOnClose]);

  useEffect(() => {
    return () => {
      if (keyNoticeTimerRef.current !== null) {
        window.clearTimeout(keyNoticeTimerRef.current);
      }
    };
  }, []);

  const showTimedKeyframeNotice = useCallback((msg: string) => {
    setKeyframeNotice(msg);
    if (keyNoticeTimerRef.current !== null) {
      window.clearTimeout(keyNoticeTimerRef.current);
    }
    keyNoticeTimerRef.current = window.setTimeout(() => {
      setKeyframeNotice(null);
    }, 2400);
  }, []);

  const handleRemoteScene = useCallback(
    (remoteProject: PrevisProject, remoteTime: number, remoteCamId: string | null) => {
      isRemoteUpdateRef.current = true;
      setProject(remoteProject);
      setCurrentTime(remoteTime);
      setActiveCameraId(remoteCamId);
    },
    []
  );

  const handleRemoteCamera = useCallback((remoteCamId: string | null, remoteTime: number) => {
    setActiveCameraId(remoteCamId);
    setCurrentTime(remoteTime);
  }, []);

  const collab = useCollabRoom({
    isOnline,
    onRemoteScene: handleRemoteScene,
    onRemoteCamera: handleRemoteCamera,
    onNotice: showTimedKeyframeNotice,
  });

  // Auto-open join dialog once when visiting an invite link (?room=CODE)
  useEffect(() => {
    if (
      collab.pendingInviteRoomId &&
      isOnline &&
      !collab.inRoom &&
      !handledInviteRef.current
    ) {
      handledInviteRef.current = true;
      setShowRoomModal(true);
    }
  }, [collab.pendingInviteRoomId, isOnline, collab.inRoom]);

  // Close create/join dialog and open floating dock once connected
  useEffect(() => {
    if (collab.inRoom) {
      setShowRoomModal(false);
      setRoomDockOpen(true);
    }
  }, [collab.inRoom]);

  // Broadcast local scene edits to room peers (host/editor only), skipping remote-applied updates
  useEffect(() => {
    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }
    if (!collab.inRoom || !collab.canEdit) return;
    collab.broadcastScene(project, currentTime, activeCameraId);
  }, [project, currentTime, activeCameraId, collab.inRoom, collab.canEdit, collab.broadcastScene]);

  const canEditScene = !collab.inRoom || collab.canEdit;

  const guardEdit = useCallback(() => {
    if (collab.inRoom && !collab.canEdit) {
      showTimedKeyframeNotice('View-only mode — click Request Edit in the Room panel');
      return false;
    }
    return true;
  }, [collab.inRoom, collab.canEdit, showTimedKeyframeNotice]);

  const filteredProps = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return PROP_ASSET_CATALOG.filter((item) => {
      if (assetCategory !== 'all' && item.category !== assetCategory) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.propType.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [assetCategory, assetSearch]);

  const evaluatedElements = useMemo(
    () => evaluateSceneAtTime(project, currentTime),
    [project, currentTime]
  );

  const selectedElement = useMemo(
    () => evaluatedElements.find((e) => e.id === selectedId) ?? null,
    [evaluatedElements, selectedId]
  );

  const selectedWall = useMemo(
    () => project.walls.find((w) => w.id === selectedWallId) ?? null,
    [project.walls, selectedWallId]
  );

  const selectedRoad = useMemo(
    () => project.roads.find((r) => r.id === selectedRoadId) ?? null,
    [project.roads, selectedRoadId]
  );

  const activeCameraElement = useMemo(
    () =>
      evaluatedElements.find(
        (e): e is CameraElement => e.kind === 'camera' && e.id === activeCameraId
      ) ??
      evaluatedElements.find((e): e is CameraElement => e.kind === 'camera') ??
      null,
    [evaluatedElements, activeCameraId]
  );

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= project.duration) {
          if (isLooping) return 0;
          setIsPlaying(false);
          return project.duration;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, isLooping, project.duration]);

  const updateElement = useCallback((id: string, patch: Partial<SceneElement>) => {
    if (!guardEdit()) return;
    const t = Number(currentTimeRef.current.toFixed(2));
    const camPatch = patch as Partial<CameraElement>;
    const lightPatch = patch as Partial<LightElement>;
    const actorPatch = patch as Partial<{ pose: string }>;
    const hasAnimatablePatch =
      patch.x !== undefined ||
      patch.y !== undefined ||
      patch.z !== undefined ||
      patch.rotation !== undefined ||
      camPatch.tilt !== undefined ||
      camPatch.focalLength !== undefined ||
      camPatch.focusDistance !== undefined ||
      lightPatch.intensity !== undefined ||
      actorPatch.pose !== undefined;

    setProject((prev) => {
      const targetEl = prev.elements.find((e) => e.id === id);
      if (!targetEl) return prev;

      const hasKeyframes = prev.keyframes.some((k) => k.elementId === id);

      if (hasKeyframes && hasAnimatablePatch) {
        // Evaluate pose at playhead so we never lose other channels when inserting/updating a keyframe
        const evalEl = interpolateElementAtTime(targetEl, prev.keyframes, t);
        const merged = { ...evalEl, ...patch } as SceneElement;
        const existingIdx = prev.keyframes.findIndex(
          (k) => k.elementId === id && Math.abs(k.time - t) < 0.12
        );

        const nextKf: Keyframe = {
          id: existingIdx >= 0 ? prev.keyframes[existingIdx].id : uid('kf'),
          elementId: id,
          time: existingIdx >= 0 ? prev.keyframes[existingIdx].time : t,
          easing: existingIdx >= 0 ? prev.keyframes[existingIdx].easing : easingRef.current,
          x: merged.x,
          y: merged.y,
          z: merged.z,
          rotation: merged.rotation,
          ...(merged.kind === 'camera'
            ? {
                tilt: merged.tilt,
                focalLength: merged.focalLength,
                focusDistance: merged.focusDistance,
              }
            : {}),
          ...(merged.kind === 'light'
            ? {
                tilt: merged.tilt,
                intensity: merged.intensity,
              }
            : {}),
          ...(merged.kind === 'actor'
            ? {
                pose: merged.pose,
              }
            : {}),
        };

        const updatedKeyframes = [...prev.keyframes];
        if (existingIdx >= 0) updatedKeyframes[existingIdx] = nextKf;
        else updatedKeyframes.push(nextKf);

        // Preserve base transform on prev.elements so parent-locked camera offsets stay accurate,
        // while still applying any non-animatable fields in the same patch.
        const nonAnimPatch: Record<string, unknown> = { ...patch };
        delete nonAnimPatch.x;
        delete nonAnimPatch.y;
        delete nonAnimPatch.z;
        delete nonAnimPatch.rotation;
        delete nonAnimPatch.tilt;
        delete nonAnimPatch.focalLength;
        delete nonAnimPatch.focusDistance;
        delete nonAnimPatch.intensity;
        delete nonAnimPatch.pose;
        const hasNonAnimPatch = Object.keys(nonAnimPatch).length > 0;

        return {
          ...prev,
          updatedAt: Date.now(),
          keyframes: updatedKeyframes,
          elements: hasNonAnimPatch
            ? prev.elements.map((el) =>
                el.id === id ? ({ ...el, ...nonAnimPatch } as SceneElement) : el
              )
            : prev.elements,
        };
      }

      return {
        ...prev,
        updatedAt: Date.now(),
        elements: prev.elements.map((el) =>
          el.id === id ? ({ ...el, ...patch } as SceneElement) : el
        ),
      };
    });
  }, [guardEdit]);

  const addKeyframeForSelected = useCallback(() => {
    if (!guardEdit()) return;
    const target = selectedElement ?? activeCameraElement;
    if (!target) {
      showTimedKeyframeNotice('Select a camera or actor first');
      return;
    }
    if (!selectedElement) {
      setSelectedId(target.id);
    }

    const t = Number(currentTime.toFixed(2));
    setProject((prev) => {
      const existingIdx = prev.keyframes.findIndex(
        (k) => k.elementId === target.id && Math.abs(k.time - t) < 0.12
      );
      const nextKf: Keyframe = {
        id: existingIdx >= 0 ? prev.keyframes[existingIdx].id : uid('kf'),
        elementId: target.id,
        time: t,
        easing,
        x: target.x,
        y: target.y,
        z: target.z,
        rotation: target.rotation,
        ...(target.kind === 'camera'
          ? {
              tilt: target.tilt,
              focalLength: target.focalLength,
              focusDistance: target.focusDistance,
            }
          : {}),
        ...(target.kind === 'light'
          ? {
              tilt: target.tilt,
              intensity: target.intensity,
            }
          : {}),
        ...(target.kind === 'actor'
          ? {
              pose: target.pose,
            }
          : {}),
      };
      const nextList = [...prev.keyframes];
      if (existingIdx >= 0) nextList[existingIdx] = nextKf;
      else nextList.push(nextKf);

      return { ...prev, keyframes: nextList, updatedAt: Date.now() };
    });

    showTimedKeyframeNotice(`Keyframe @ ${formatTimecode(t, project.fps)}`);
  }, [
    selectedElement,
    activeCameraElement,
    currentTime,
    easing,
    project.fps,
    showTimedKeyframeNotice,
    guardEdit,
  ]);

  const applyCameraMotionPreset = useCallback(
    (cameraId: string, preset: CameraMotionPreset) => {
      if (!guardEdit()) return;
      const cam =
        evaluatedElements.find(
          (e): e is CameraElement => e.id === cameraId && e.kind === 'camera'
        ) ??
        project.elements.find(
          (e): e is CameraElement => e.id === cameraId && e.kind === 'camera'
        );
      if (!cam) return;

      const tStart = 0;
      const tEnd = Number(Math.max(2, project.duration).toFixed(2));
      const rad = (cam.rotation * Math.PI) / 180;
      const fx = Math.sin(rad);
      const fz = -Math.cos(rad);
      const rx = Math.cos(rad);
      const rz = Math.sin(rad);

      const startKf: Keyframe = {
        id: uid('kf'),
        elementId: cam.id,
        time: tStart,
        easing: 'easeInOut',
        x: cam.x,
        y: cam.y,
        z: cam.z,
        rotation: cam.rotation,
        tilt: cam.tilt,
        focalLength: cam.focalLength,
        focusDistance: cam.focusDistance,
      };

      const endKf: Keyframe = {
        ...startKf,
        id: uid('kf'),
        time: tEnd,
      };

      if (preset === 'push_in') {
        endKf.x = Number((cam.x + fx * 2.1).toFixed(2));
        endKf.z = Number((cam.z + fz * 2.1).toFixed(2));
        endKf.focalLength = Math.min(135, Math.round(cam.focalLength + 12));
        endKf.focusDistance = Math.max(0.8, Number((cam.focusDistance - 2.0).toFixed(2)));
      } else if (preset === 'pull_out') {
        endKf.x = Number((cam.x - fx * 2.4).toFixed(2));
        endKf.z = Number((cam.z - fz * 2.4).toFixed(2));
        endKf.focalLength = Math.max(18, Math.round(cam.focalLength - 8));
        endKf.focusDistance = Number((cam.focusDistance + 2.2).toFixed(2));
      } else if (preset === 'truck_left') {
        endKf.x = Number((cam.x - rx * 2.6).toFixed(2));
        endKf.z = Number((cam.z - rz * 2.6).toFixed(2));
      } else if (preset === 'truck_right') {
        endKf.x = Number((cam.x + rx * 2.6).toFixed(2));
        endKf.z = Number((cam.z + rz * 2.6).toFixed(2));
      } else if (preset === 'orbit_arc') {
        const radius = Math.max(1.8, cam.focusDistance);
        const pivotX = cam.x + fx * radius;
        const pivotZ = cam.z + fz * radius;
        const endYaw = cam.rotation + 40;
        const endRad = (endYaw * Math.PI) / 180;
        const endFx = Math.sin(endRad);
        const endFz = -Math.cos(endRad);
        endKf.x = Number((pivotX - endFx * radius).toFixed(2));
        endKf.z = Number((pivotZ - endFz * radius).toFixed(2));
        endKf.rotation = endYaw;
      } else if (preset === 'crane_up') {
        endKf.y = Number(Math.min(5.5, cam.y + 1.85).toFixed(2));
        endKf.tilt = Math.max(-55, cam.tilt - 18);
      } else if (preset === 'rack_focus') {
        startKf.focusDistance = 1.6;
        endKf.focusDistance = 6.5;
      }

      setProject((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        keyframes: [
          ...prev.keyframes.filter((k) => k.elementId !== cam.id),
          startKf,
          endKf,
        ],
      }));
      setSelectedId(cam.id);
      setActiveCameraId(cam.id);
      setCurrentTime(0);
      showTimedKeyframeNotice(`Motion applied to ${cam.name}`);
    },
    [evaluatedElements, project.elements, project.duration, showTimedKeyframeNotice, guardEdit]
  );

  const duplicateElement = useCallback(
    (id: string) => {
      if (!guardEdit()) return;
      const orig = project.elements.find((e) => e.id === id);
      if (!orig) return;
      const newId = uid(orig.kind);
      let clone: SceneElement = {
        ...orig,
        id: newId,
        name: `${orig.name} Copy`,
        x: orig.x + 0.8,
        z: orig.z + 0.8,
      };
      if (clone.kind === 'camera') {
        const camCount = project.elements.filter((e) => e.kind === 'camera').length;
        const letter = String.fromCharCode(65 + (camCount % 26));
        clone = {
          ...clone,
          label: letter,
          name: `${letter}-Cam`,
          color: CAMERA_COLORS[camCount % CAMERA_COLORS.length],
        };
      }
      setProject((prev) => ({
        ...prev,
        elements: [...prev.elements, clone],
        updatedAt: Date.now(),
      }));
      setSelectedId(newId);
      if (clone.kind === 'camera') setActiveCameraId(newId);
    },
    [project.elements, guardEdit]
  );

  const deleteWall = useCallback((id: string) => {
    if (!guardEdit()) return;
    setProject((prev) => ({
      ...prev,
      walls: prev.walls.filter((w) => w.id !== id),
      updatedAt: Date.now(),
    }));
    setSelectedWallId((cur) => (cur === id ? null : cur));
    showTimedKeyframeNotice('Wall removed');
  }, [showTimedKeyframeNotice, guardEdit]);

  const deleteRoad = useCallback((id: string) => {
    if (!guardEdit()) return;
    setProject((prev) => ({
      ...prev,
      roads: prev.roads.filter((r) => r.id !== id),
      updatedAt: Date.now(),
    }));
    setSelectedRoadId((cur) => (cur === id ? null : cur));
    showTimedKeyframeNotice('Road removed');
  }, [showTimedKeyframeNotice, guardEdit]);

  const updateWall = useCallback((id: string, patch: Partial<WallSegment>) => {
    if (!guardEdit()) return;
    setProject((prev) => ({
      ...prev,
      walls: prev.walls.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      updatedAt: Date.now(),
    }));
  }, [guardEdit]);

  const updateRoad = useCallback((id: string, patch: Partial<RoadSegment>) => {
    if (!guardEdit()) return;
    setProject((prev) => ({
      ...prev,
      roads: prev.roads.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      updatedAt: Date.now(),
    }));
  }, [guardEdit]);

  const deleteKeyframe = useCallback((id: string) => {
    if (!guardEdit()) return;
    const targetKf = latestProjectRef.current.keyframes.find((k) => k.id === id);
    setProject((prev) => {
      const removed = prev.keyframes.find((k) => k.id === id);
      if (!removed) return prev;
      const nextKeyframes = prev.keyframes.filter((k) => k.id !== id);
      const stillHasTracks = nextKeyframes.some((k) => k.elementId === removed.elementId);

      // If deleting the last keyframe for an element, preserve its pose on prev.elements
      const nextElements = stillHasTracks
        ? prev.elements
        : prev.elements.map((el) => {
            if (el.id !== removed.elementId) return el;
            const out: SceneElement = {
              ...el,
              x: removed.x,
              y: removed.y,
              z: removed.z,
              rotation: removed.rotation,
            };
            if (out.kind === 'camera') {
              if (removed.tilt !== undefined) out.tilt = removed.tilt;
              if (removed.focalLength !== undefined) out.focalLength = removed.focalLength;
              if (removed.focusDistance !== undefined) out.focusDistance = removed.focusDistance;
            } else if (out.kind === 'light') {
              if (removed.tilt !== undefined) out.tilt = removed.tilt;
              if (removed.intensity !== undefined) out.intensity = removed.intensity;
            }
            return out;
          });

      return {
        ...prev,
        elements: nextElements,
        keyframes: nextKeyframes,
        updatedAt: Date.now(),
      };
    });
    if (targetKf) {
      showTimedKeyframeNotice(
        `Removed keyframe @ ${formatTimecode(targetKf.time, latestProjectRef.current.fps)}`
      );
    }
  }, [showTimedKeyframeNotice, guardEdit]);

  const clearElementKeyframes = useCallback((elementId: string) => {
    if (!guardEdit()) return;
    const t = currentTimeRef.current;
    setProject((prev) => {
      const el = prev.elements.find((e) => e.id === elementId);
      if (!el) return prev;
      const evalEl = interpolateElementAtTime(el, prev.keyframes, t);
      return {
        ...prev,
        elements: prev.elements.map((e) => (e.id === elementId ? evalEl : e)),
        keyframes: prev.keyframes.filter((k) => k.elementId !== elementId),
        updatedAt: Date.now(),
      };
    });
    showTimedKeyframeNotice('All keyframes cleared');
  }, [showTimedKeyframeNotice, guardEdit]);

  const selectElement = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id !== null) {
      setSelectedWallId(null);
      setSelectedRoadId(null);
    }
  }, []);

  const selectWall = useCallback((id: string | null) => {
    setSelectedWallId(id);
    if (id !== null) {
      setSelectedId(null);
      setSelectedRoadId(null);
    }
  }, []);

  const selectRoad = useCallback((id: string | null) => {
    setSelectedRoadId(id);
    if (id !== null) {
      setSelectedId(null);
      setSelectedWallId(null);
    }
  }, []);

  const deleteElement = useCallback(
    (id: string) => {
      if (!guardEdit()) return;
      setProject((prev) => ({
        ...prev,
        elements: prev.elements
          .filter((e) => e.id !== id)
          .map((e) =>
            e.kind === 'camera' && e.lockedToId === id
              ? { ...e, lockedToId: undefined }
              : e
          ),
        keyframes: prev.keyframes.filter((k) => k.elementId !== id),
        updatedAt: Date.now(),
      }));
      if (selectedId === id) setSelectedId(null);
      if (activeCameraId === id) {
        const remainingCam = project.elements.find(
          (e) => e.kind === 'camera' && e.id !== id
        );
        setActiveCameraId(remainingCam?.id ?? null);
      }
    },
    [selectedId, activeCameraId, project.elements, guardEdit]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextTyping =
        (target instanceof HTMLInputElement &&
          ['text', 'number', 'search', 'color', 'email', 'password', 'url'].includes(
            target.type
          )) ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable);

      if (isTextTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'k' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        addKeyframeForSelected();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentTime((t) => Math.max(0, Number((t - 0.5).toFixed(2))));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setCurrentTime((t) => Math.min(project.duration, Number((t + 0.5).toFixed(2))));
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedId) duplicateElement(selectedId);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedWallId) {
          e.preventDefault();
          deleteWall(selectedWallId);
        } else if (selectedRoadId) {
          e.preventDefault();
          deleteRoad(selectedRoadId);
        } else if (selectedId) {
          e.preventDefault();
          deleteElement(selectedId);
        }
      } else if (e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('select');
      } else if (e.key.toLowerCase() === 'w' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('wall');
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('road');
      } else if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey) {
        setActiveTool('measure');
      } else if (e.key === '?' || e.key === 'F1') {
        e.preventDefault();
        setShowHelp((s) => !s);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    addKeyframeForSelected,
    duplicateElement,
    deleteElement,
    deleteWall,
    deleteRoad,
    selectedId,
    selectedWallId,
    selectedRoadId,
    project.duration,
  ]);

  const addCamera = (preset?: CameraTypePreset) => {
    if (!guardEdit()) return;
    const chosen = preset ?? CAMERA_TYPE_PRESETS[0];
    const cams = project.elements.filter((e) => e.kind === 'camera');
    const letter = String.fromCharCode(65 + (cams.length % 26));
    const newCam: CameraElement = {
      kind: 'camera',
      id: uid('cam'),
      name: `${letter}-Cam · ${chosen.shortLabel}`,
      label: letter,
      x: 0.5 * cams.length,
      z: 3.2,
      y: chosen.heightM,
      rotation: 0,
      tilt: chosen.tiltDeg,
      roll: 0,
      sensorId: chosen.sensorId,
      focalLength: chosen.focalLength,
      anamorphic: chosen.anamorphic,
      aspectRatio: chosen.aspectRatio,
      tStop: chosen.tStop,
      iso: chosen.iso,
      shutterAngle: chosen.shutterAngle,
      ndStops: 0,
      focusDistance: 4.0,
      color: CAMERA_COLORS[cams.length % CAMERA_COLORS.length],
      rigType: chosen.rigType,
      colorMode: chosen.colorMode,
      notes: '',
    };
    setProject((p) => ({ ...p, elements: [...p.elements, newCam] }));
    setSelectedId(newCam.id);
    setActiveCameraId(newCam.id);
    setActiveTool('select');
  };

  const addActor = (gender: ActorGender) => {
    if (!guardEdit()) return;
    const count = project.elements.filter((e) => e.kind === 'actor').length + 1;
    const shirtPalette =
      gender === 'woman'
        ? ['#be123c', '#0f766e', '#6d28d9']
        : gender === 'child'
        ? ['#059669', '#d97706', '#c85a17']
        : ['#c25929', '#334155', '#0f766e'];
    const skinPalette = ['#e2b693', '#d49e77', '#c0825b', '#f0cfb4'];
    const hairPalette = ['#241a14', '#4b2d1b', '#1b1b20', '#7a5430'];
    const labelBase =
      gender === 'woman' ? 'Woman' : gender === 'child' ? 'Child' : 'Man';

    const actor: ActorElement = {
      kind: 'actor',
      id: uid('act'),
      name: `${labelBase} ${count}`,
      x: ((count - 1) % 3) - 1,
      z: -1.4,
      y: 0,
      rotation: 180,
      pose: 'standing',
      gender,
      build: gender === 'child' ? 'slim' : gender === 'man' ? 'athletic' : 'average',
      hairStyle: gender === 'woman' ? 'long' : 'short',
      hairColor: hairPalette[(count - 1) % hairPalette.length],
      shirtColor: shirtPalette[(count - 1) % shirtPalette.length],
      pantsColor: gender === 'woman' ? '#1e293b' : '#27303f',
      skinTone: skinPalette[(count - 1) % skinPalette.length],
      height: gender === 'child' ? 1.32 : gender === 'woman' ? 1.68 : 1.82,
      showEyeline: true,
    };
    setProject((p) => ({ ...p, elements: [...p.elements, actor] }));
    setSelectedId(actor.id);
    setActiveTool('select');
  };

  const addLight = (fixtureType: LightElement['fixtureType']) => {
    if (!guardEdit()) return;
    const count = project.elements.filter((e) => e.kind === 'light').length + 1;
    const light: LightElement = {
      kind: 'light',
      id: uid('light'),
      name:
        fixtureType === 'softbox'
          ? `Softbox ${count}`
          : fixtureType === 'hmi'
          ? `HMI ${count}`
          : fixtureType === 'led_panel'
          ? `LED Panel ${count}`
          : `Fresnel ${count}`,
      x: -2.0 + (count % 4),
      z: -2.5,
      y: 2.6,
      rotation: 150,
      tilt: -28,
      fixtureType,
      colorTemp:
        fixtureType === 'hmi' ? 6000 : fixtureType === 'fresnel' ? 3200 : 5600,
      intensity: 2.4,
      beamAngle: fixtureType === 'softbox' ? 75 : 40,
      color: '#ffffff',
    };
    setProject((p) => ({ ...p, elements: [...p.elements, light] }));
    setSelectedId(light.id);
    setActiveTool('select');
  };

  const addProp = (propType: PropType, label: string, color: string) => {
    if (!guardEdit()) return;
    const prop: PropElement = {
      kind: 'prop',
      id: uid('prop'),
      name: label,
      propType,
      x: 0,
      z: 0,
      y: 0,
      rotation: 0,
      scale: 1,
      color,
    };
    setProject((p) => ({ ...p, elements: [...p.elements, prop] }));
    setSelectedId(prop.id);
    setActiveTool('select');
  };

  const handleImportBlenderChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!guardEdit()) return;
    setBlenderImporting(true);
    try {
      const imported = await importBlenderFile(file);
      const prop: PropElement = {
        kind: 'prop',
        id: uid('bmesh'),
        name: imported.name,
        propType: 'blender_model',
        x: 0,
        z: 0,
        y: 0,
        rotation: 0,
        scale: 1,
        color: '#cbd5e1',
        customMeshId: imported.id,
        customModelName: imported.name,
        meshTriangles: imported.triangles,
        meshDims: imported.dims,
      };
      setProject((p) => ({ ...p, elements: [...p.elements, prop] }));
      setSelectedId(prop.id);
      setActiveTool('select');
      if (layoutMode === 'floor') setLayoutMode('split');
      showTimedKeyframeNotice(
        `Imported ${imported.name} (${imported.triangles.toLocaleString()} tris)`
      );
    } catch (err) {
      showTimedKeyframeNotice(
        err instanceof Error ? err.message : 'Failed to import Blender file.'
      );
    } finally {
      setBlenderImporting(false);
    }
  };

  const applyAiScenePatch = useCallback(
    (patch: AiScenePatch) => {
      if (!guardEdit()) return;
      let focusId: string | null = null;
      let focusCamId: string | null = null;

      setProject((prev) => {
        const replace = Boolean(patch.replaceScene);
        const baseElements = replace ? [] : [...prev.elements];
        const baseWalls = replace ? [] : [...prev.walls];
        const baseKeyframes = replace ? [] : [...prev.keyframes];

        let camIndex = baseElements.filter((e) => e.kind === 'camera').length;
        const addedElements: SceneElement[] = (patch.elements ?? []).map((el) => {
          const freshId = uid(el.kind);
          if (el.kind === 'camera') {
            const letter = String.fromCharCode(65 + (camIndex % 26));
            const color = CAMERA_COLORS[camIndex % CAMERA_COLORS.length];
            camIndex += 1;
            const camEl: CameraElement = {
              ...el,
              id: freshId,
              label: letter,
              name: el.name || `${letter}-Cam`,
              color,
            };
            if (!focusCamId) focusCamId = freshId;
            if (!focusId) focusId = freshId;
            return camEl;
          }
          if (!focusId) focusId = freshId;
          return { ...el, id: freshId };
        });

        const addedWalls: WallSegment[] = (patch.walls ?? []).map((w) => ({
          ...w,
          id: uid('ai-wall'),
        }));

        const nextElements = [...baseElements, ...addedElements];
        if (!focusCamId) {
          focusCamId = nextElements.find((e) => e.kind === 'camera')?.id ?? null;
        }
        if (!focusId) {
          focusId = focusCamId ?? nextElements[0]?.id ?? null;
        }

        return {
          ...prev,
          environment: patch.environment ?? prev.environment,
          floorMaterial: patch.floorMaterial ?? prev.floorMaterial,
          ambientLight: patch.ambientLight ?? prev.ambientLight,
          elements: nextElements,
          walls: [...baseWalls, ...addedWalls],
          keyframes: baseKeyframes,
          updatedAt: Date.now(),
        };
      });

      if (patch.replaceScene) {
        setIsPlaying(false);
        setCurrentTime(0);
      }
      if (focusId) setSelectedId(focusId);
      if (focusCamId) setActiveCameraId(focusCamId);
      showTimedKeyframeNotice(patch.summary || 'AI scene applied');
    },
    [showTimedKeyframeNotice, guardEdit]
  );

  const openShotList = () => {
    const cams = evaluatedElements.filter(
      (e): e is CameraElement => e.kind === 'camera'
    );
    const actors = evaluatedElements.filter(
      (e): e is ActorElement => e.kind === 'actor'
    );

    const shots: ShotSnapshot[] = cams.map((cam) => {
      const sensor = getSensorById(cam.sensorId);
      const nearestActorDist =
        actors.length > 0
          ? Math.min(
              ...actors.map((a) => Math.hypot(a.x - cam.x, a.z - cam.z))
            )
          : cam.focusDistance;

      const dataUrl = viewfinderRef.current?.captureCameraImage(cam) ?? '';
      return {
        cameraId: cam.id,
        cameraLabel: cam.label,
        cameraName: cam.name,
        sensorName: `${sensor.brand} ${sensor.model}`,
        focalLength: cam.focalLength,
        tStop: cam.tStop,
        aspectRatio: cam.aspectRatio,
        anamorphic: cam.anamorphic,
        shotSizeEstimate: estimateShotSize(cam.focalLength, nearestActorDist),
        timecode: formatTimecode(currentTime, project.fps),
        dataUrl,
        notes: cam.notes ?? '',
      };
    });

    setShotSnapshots(shots);
  };

  const handleLoadProjectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!guardEdit()) {
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setImportNotice('File exceeds 2 MB safety limit.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const sanitized = sanitizeImportedProject(String(reader.result));
      if (!sanitized) {
        setImportNotice('Invalid or unsafe project file blocked.');
        return;
      }
      setProject(sanitized);
      setRecentScenes(recordRecentSceneCookie(sanitized));
      const firstCam = sanitized.elements.find((el) => el.kind === 'camera');
      setSelectedId(firstCam?.id ?? null);
      setActiveCameraId(firstCam?.id ?? null);
      setCurrentTime(0);
      setImportNotice(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const currentFloor = project.floorMaterial ?? 'concrete';

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--st-bg)] text-[var(--st-text)] overflow-hidden transition-colors duration-200">
      {/* Compact Studio Header */}
      <header className="st-panel h-11 shrink-0 flex items-center justify-between gap-2 px-3 border-b no-print z-40 min-w-0">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#C85A17] dark:bg-[#E07A2E] shadow-sm shrink-0" />
            <span className="text-[13px] font-semibold tracking-tight whitespace-nowrap shrink-0">
              Sraonex Studio
            </span>
          </div>
          {!isOnline && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
              <WifiOff className="w-3 h-3" />
              Offline
            </span>
          )}
        </div>

        {/* Zone 2: Clean Studio Actions */}
        <nav className="hidden lg:flex items-center justify-center gap-1 xl:gap-2 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 min-w-0">
          <div className="relative">
            <button
              onClick={() => setShowPresetsMenu((s) => !s)}
              className="hover:text-[#C85A17] dark:hover:text-[#E07A2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 px-1.5 py-1 rounded-lg"
            >
              <Layers className="w-3.5 h-3.5" />
              Presets
            </button>
            {showPresetsMenu && (
              <div className="st-modal absolute left-0 mt-2 w-64 rounded-xl border p-1.5 z-50 space-y-1">
                {recentScenes.length > 0 && (
                  <div className="pb-1.5 border-b border-[var(--st-border)]">
                    <div className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      <span>Recent (Cookie)</span>
                      <button
                        type="button"
                        onClick={() => {
                          clearRecentScenesCookie();
                          setRecentScenes([]);
                        }}
                        className="text-[10px] font-medium text-red-500 hover:underline cursor-pointer normal-case tracking-normal"
                      >
                        Clear
                      </button>
                    </div>
                    {recentScenes.map((rec) => (
                      <div
                        key={rec.id + rec.savedAt}
                        className="flex items-center justify-between rounded-lg px-2.5 py-1 text-[10px] text-zinc-600 dark:text-zinc-300"
                      >
                        <span className="truncate font-medium">{rec.name}</span>
                        <span className="text-[9px] text-zinc-400 shrink-0 ml-2">
                          {rec.environment}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {SCENE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => {
                      if (!guardEdit()) {
                        setShowPresetsMenu(false);
                        return;
                      }
                      const next = preset.build();
                      setProject(next);
                      setRecentScenes(recordRecentSceneCookie(next));
                      const cam = next.elements.find((el) => el.kind === 'camera');
                      setSelectedId(cam?.id ?? null);
                      setActiveCameraId(cam?.id ?? null);
                      setCurrentTime(0);
                      setIsPlaying(false);
                      setShowPresetsMenu(false);
                    }}
                    className="w-full text-left rounded-lg px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold">
                      {preset.name}
                    </div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      {preset.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => setShowSetBuilder(true)}
            className="hover:text-[#C85A17] dark:hover:text-[#E07A2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 px-1.5 py-1 rounded-lg"
          >
            <Hammer className="w-3.5 h-3.5" />
            Build Room
          </button>

          <button
            onClick={openShotList}
            className="hover:text-[#C85A17] dark:hover:text-[#E07A2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 px-1.5 py-1 rounded-lg"
          >
            <Clapperboard className="w-3.5 h-3.5" />
            Shot List
          </button>

          <button
            onClick={() => setShowVideoStudio(true)}
            className="hover:text-[#C85A17] dark:hover:text-[#E07A2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 px-1.5 py-1 rounded-lg"
          >
            <Film className="w-3.5 h-3.5" />
            Make Video
          </button>

          <button
            onClick={() => setShowAiModal(true)}
            className="st-tile inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#C85A17] dark:text-[#E07A2E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            AI Scene
          </button>

          <button
            onClick={() => {
              if (collab.inRoom) {
                setRoomDockOpen((o) => !o);
              } else {
                setShowRoomModal(true);
              }
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              collab.inRoom
                ? 'st-pill-active'
                : 'st-tile text-zinc-700 dark:text-zinc-200'
            }`}
            title={collab.inRoom ? 'Toggle Live Studio Room panel' : 'Create or Join a Live Studio Room (online)'}
          >
            {collab.inRoom ? (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            ) : (
              <Users className="w-3 h-3 shrink-0" />
            )}
            <span>{collab.inRoom ? `Room (${collab.peers.length})` : 'Room'}</span>
            {collab.role === 'host' && collab.editRequests.length > 0 && (
              <span className="ml-0.5 rounded-full bg-amber-500 text-white px-1.5 text-[9px] font-bold">
                {collab.editRequests.length}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              downloadProjectJSON(project);
              setRecentScenes(recordRecentSceneCookie(project));
            }}
            className="hover:text-[#C85A17] dark:hover:text-[#E07A2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 px-1.5 py-1 rounded-lg"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="hover:text-[#C85A17] dark:hover:text-[#E07A2E] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 px-1.5 py-1 rounded-lg"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Open
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.sraonex.json,.cinemark.json"
            onChange={handleLoadProjectFile}
            className="hidden"
          />
        </nav>

        {/* Zone 3: Mood (Neumorphism / Glassmorphism) + Help + Privacy + Theme + Install App */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="st-well hidden sm:flex items-center rounded-lg p-0.5 text-[10px] font-medium"
            title="Switch surface mood between Neumorphism (Soft UI) and Glassmorphism"
          >
            <button
              onClick={() => setUiMood('neumorphism')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition-all whitespace-nowrap ${
                uiMood === 'neumorphism'
                  ? 'st-pill-active font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Soft UI
            </button>
            <button
              onClick={() => setUiMood('glassmorphism')}
              className={`px-2 py-0.5 rounded-md cursor-pointer transition-all whitespace-nowrap ${
                uiMood === 'glassmorphism'
                  ? 'st-pill-active font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Glass
            </button>
          </div>

          <button
            onClick={() => setShowHelp(true)}
            className="st-tile inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap"
            title="User Guide & Shortcuts (?)"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Help</span>
          </button>
          <button
            onClick={() => setShowSecurityModal(true)}
            className="st-tile rounded-lg p-1.5 text-zinc-500 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
            title="Privacy & Security"
            aria-label="Privacy and Security"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            className="st-tile rounded-lg p-1.5 text-zinc-600 dark:text-zinc-300 cursor-pointer"
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            aria-label="Toggle Light/Dark theme"
          >
            {theme === 'light' ? (
              <Moon className="w-3.5 h-3.5" />
            ) : (
              <Sun className="w-3.5 h-3.5" />
            )}
          </button>
          <PWAInstallButton />
        </div>
      </header>

      {/* Compact Secondary Sub-Toolbar */}
      <div className="st-panel h-9 shrink-0 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 border-b text-[11px] no-print z-30 min-w-0">
        <div className="flex items-center gap-2 min-w-0 justify-start">
          <button
            onClick={() => setLeftDrawerOpen((s) => !s)}
            className="st-tile rounded-lg px-2 py-0.5 text-[10px] font-medium cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {leftDrawerOpen ? (
              <ChevronLeft className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
            Assets (104+)
          </button>
          <input
            type="text"
            value={project.name}
            readOnly={!canEditScene}
            onChange={(e) => {
              if (!guardEdit()) return;
              setProject((p) => ({
                ...p,
                name: e.target.value,
                updatedAt: Date.now(),
              }));
            }}
            className={`bg-transparent text-[11px] font-medium focus:outline-none focus:ring-1 focus:ring-[#E07A2E] rounded px-1.5 py-0.5 truncate min-w-0 max-w-[160px] ${
              canEditScene ? '' : 'opacity-75 cursor-default'
            }`}
            aria-label="Project Name"
          />
          {importNotice && (
            <span className="text-[10px] text-red-600 dark:text-red-400 font-medium truncate">
              {importNotice}
            </span>
          )}
        </div>

        {/* Viewport Split Switcher (Always Centered) */}
        <div className="st-well flex items-center justify-center gap-0.5 rounded-lg p-0.5 shrink-0">
          <button
            onClick={() => setLayoutMode('floor')}
            className={`px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer whitespace-nowrap ${
              layoutMode === 'floor'
                ? 'st-pill-active font-semibold'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            2D Plan
          </button>
          <button
            onClick={() => setLayoutMode('split')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer whitespace-nowrap ${
              layoutMode === 'split'
                ? 'st-pill-active font-semibold'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Columns2 className="w-3 h-3" />
            Split
          </button>
          <button
            onClick={() => setLayoutMode('viewfinder')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer whitespace-nowrap ${
              layoutMode === 'viewfinder'
                ? 'st-pill-active font-semibold'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Maximize2 className="w-3 h-3" />
            3D View
          </button>
        </div>

        <div className="flex items-center justify-end gap-1 min-w-0">
          <button
            onClick={() => setUiMood((m) => (m === 'neumorphism' ? 'glassmorphism' : 'neumorphism'))}
            className="sm:hidden st-tile rounded-lg px-2 py-0.5 text-[10px] font-medium cursor-pointer shrink-0"
          >
            {uiMood === 'neumorphism' ? 'Soft' : 'Glass'}
          </button>
          <button
            onClick={() => setShowSetBuilder(true)}
            className="lg:hidden st-tile rounded-lg px-2 py-0.5 text-[10px] font-medium cursor-pointer shrink-0"
          >
            Room
          </button>
          <button
            onClick={() => setShowAiModal(true)}
            className="lg:hidden st-tile rounded-lg px-2 py-0.5 text-[10px] font-semibold text-[#C85A17] dark:text-[#E07A2E] cursor-pointer shrink-0"
          >
            AI
          </button>
          <button
            onClick={() => {
              if (collab.inRoom) {
                setRoomDockOpen((o) => !o);
              } else {
                setShowRoomModal(true);
              }
            }}
            className={`lg:hidden rounded-lg px-2 py-0.5 text-[10px] font-semibold cursor-pointer shrink-0 flex items-center gap-1 ${
              collab.inRoom ? 'st-pill-active' : 'st-tile'
            }`}
          >
            {collab.inRoom ? `Live (${collab.peers.length})` : 'Room'}
          </button>
          <button
            onClick={openShotList}
            className="lg:hidden st-tile rounded-lg px-2 py-0.5 text-[10px] font-medium cursor-pointer shrink-0"
          >
            Shots
          </button>
          <button
            onClick={() => setRightDrawerOpen((s) => !s)}
            className="st-tile rounded-lg px-2 py-0.5 text-[10px] font-medium cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Inspector
            {rightDrawerOpen ? (
              <ChevronRight className="w-3 h-3" />
            ) : (
              <ChevronLeft className="w-3 h-3" />
            )}
          </button>
        </div>
      </div>

      {/* Main Workspace with Slide-In Sidebars */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden no-print">
        {/* Left Slide-In Set & 104+ Asset Library Drawer */}
        <aside
          className={`st-panel absolute top-0 bottom-0 left-0 z-30 w-60 border-r transition-transform duration-200 ease-out flex flex-col ${
            leftDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <button
            onClick={() => setLeftDrawerOpen((s) => !s)}
            className="st-panel absolute top-1/2 -right-5 -translate-y-1/2 w-5 h-12 rounded-r-lg border border-l-0 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            title={leftDrawerOpen ? 'Slide sidebar inside' : 'Open Set & Assets sidebar'}
            aria-label="Toggle Set & Assets sidebar"
          >
            {leftDrawerOpen ? (
              <ChevronLeft className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>

          {/* Top switcher: Add Assets vs Scene Objects (Outliner by name) */}
          <div className="shrink-0 grid grid-cols-2 gap-1 p-2 border-b border-[var(--st-border)]">
            <button
              type="button"
              onClick={() => setLeftSidebarTab('assets')}
              className={`rounded-md py-1.5 text-[10px] font-semibold cursor-pointer transition-colors ${
                leftSidebarTab === 'assets'
                  ? 'st-pill-active'
                  : 'st-tile text-zinc-600 dark:text-zinc-300'
              }`}
            >
              Assets
            </button>
            <button
              type="button"
              onClick={() => setLeftSidebarTab('objects')}
              className={`rounded-md py-1.5 text-[10px] font-semibold cursor-pointer transition-colors font-mono-tabular ${
                leftSidebarTab === 'objects'
                  ? 'st-pill-active'
                  : 'st-tile text-zinc-600 dark:text-zinc-300'
              }`}
            >
              Objects ({project.elements.length + project.walls.length + project.roads.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-3.5">
            {leftSidebarTab === 'objects' ? (
              <SceneOutliner
                project={project}
                selectedId={selectedId}
                selectedWallId={selectedWallId}
                selectedRoadId={selectedRoadId}
                activeCameraId={activeCameraId}
                onSelectElement={(el) => {
                  setSelectedId(el.id);
                  setSelectedWallId(null);
                  setSelectedRoadId(null);
                  if (el.kind === 'camera') setActiveCameraId(el.id);
                }}
                onSelectWall={(id) => {
                  setSelectedWallId(id);
                  setSelectedId(null);
                  setSelectedRoadId(null);
                }}
                onSelectRoad={(id) => {
                  setSelectedRoadId(id);
                  setSelectedId(null);
                  setSelectedWallId(null);
                }}
                onDuplicateElement={duplicateElement}
                onDeleteElement={deleteElement}
                onDeleteWall={deleteWall}
                onDeleteRoad={deleteRoad}
              />
            ) : (
            <>
            {/* Mobile Quick Project Actions */}
            <div className="md:hidden space-y-1.5 pb-2.5 border-b border-[#CFD4DC] dark:border-[#2E3138]">
              <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                Project &amp; Presets
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => downloadProjectJSON(project)}
                  className="flex items-center justify-center gap-1 rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2 py-1 text-[10px] font-medium text-[#181A1F] dark:text-[#ECEEF2] cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  Save
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1 rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2 py-1 text-[10px] font-medium text-[#181A1F] dark:text-[#ECEEF2] cursor-pointer"
                >
                  <FolderOpen className="w-3 h-3" />
                  Open
                </button>
              </div>
              <select
                value=""
                onChange={(e) => {
                  if (!guardEdit()) {
                    e.target.value = '';
                    return;
                  }
                  const found = SCENE_PRESETS.find((p) => p.id === e.target.value);
                  if (!found) return;
                  const next = found.build();
                  setProject(next);
                  const cam = next.elements.find((el) => el.kind === 'camera');
                  setSelectedId(cam?.id ?? null);
                  setActiveCameraId(cam?.id ?? null);
                  setCurrentTime(0);
                  setIsPlaying(false);
                }}
                className="w-full rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2 py-1 text-[10px] text-[#181A1F] dark:text-[#ECEEF2]"
                aria-label="Load Scene Preset"
              >
                <option value="">Load Scene Preset...</option>
                {SCENE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Custom Set & Tools */}
            <div className="space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Set &amp; Tools
              </div>
              <button
                onClick={() => setShowSetBuilder(true)}
                className="st-pill-active w-full flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
              >
                <Hammer className="w-3 h-3" />
                Build Custom Room
              </button>

              <button
                type="button"
                disabled={blenderImporting}
                onClick={() => blenderInputRef.current?.click()}
                className="st-tile w-full flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-medium cursor-pointer disabled:opacity-50"
                title="Import from Blender (.glb, .gltf, .obj, .stl · max 25 MB, stored locally in browser)"
              >
                <Upload className="w-3 h-3 text-[#C85A17] dark:text-[#E07A2E]" />
                {blenderImporting ? 'Importing 3D...' : 'Import Blender (.glb/.obj/.stl)'}
              </button>
              <input
                ref={blenderInputRef}
                type="file"
                accept=".glb,.gltf,.obj,.stl"
                className="hidden"
                onChange={(e) => void handleImportBlenderChange(e)}
              />

              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                {(
                  [
                    ['select', 'Select (V)', MousePointer2],
                    ['wall', 'Wall (W)', Square],
                    ['road', 'Road (R)', Route],
                    ['measure', 'Measure (M)', Ruler],
                  ] as const
                ).map(([toolId, label, Icon]) => (
                  <button
                    key={toolId}
                    onClick={() => setActiveTool(toolId)}
                    className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-medium cursor-pointer ${
                      activeTool === toolId
                        ? 'st-pill-active font-semibold'
                        : 'st-tile text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>

              {activeTool === 'wall' && (
                <div className="grid grid-cols-4 gap-1 pt-0.5">
                  {(['solid', 'door', 'window', 'archway'] as WallType[]).map((wt) => (
                    <button
                      key={wt}
                      onClick={() => setWallDrawType(wt)}
                      className={`rounded-md py-1 text-[9px] capitalize cursor-pointer ${
                        wallDrawType === wt
                          ? 'st-pill-active font-semibold'
                          : 'st-tile text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {wt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Cameras & Diverse Cast */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Cameras &amp; Cast
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {CAMERA_TYPE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => addCamera(preset)}
                    title={preset.summary}
                    className="st-tile flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-medium cursor-pointer text-left truncate"
                  >
                    <Camera className="w-3 h-3 text-[#C85A17] dark:text-[#E07A2E] shrink-0" />
                    <span className="truncate">{preset.shortLabel}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => addActor('woman')}
                  className="st-tile flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10px] font-medium cursor-pointer"
                  title="Add Woman Performer"
                >
                  <UserRound className="w-3 h-3 text-rose-500 shrink-0" />
                  Woman
                </button>
                <button
                  onClick={() => addActor('man')}
                  className="st-tile flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10px] font-medium cursor-pointer"
                  title="Add Man Performer"
                >
                  <User className="w-3 h-3 text-sky-500 shrink-0" />
                  Man
                </button>
                <button
                  onClick={() => addActor('child')}
                  className="st-tile flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10px] font-medium cursor-pointer"
                  title="Add Child Performer"
                >
                  <Baby className="w-3 h-3 text-emerald-500 shrink-0" />
                  Child
                </button>
              </div>
            </div>

            {/* Studio Lighting */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Studio Lighting
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => addLight('fresnel')}
                  className="st-tile flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] cursor-pointer"
                >
                  <Lightbulb className="w-3 h-3 text-amber-500 shrink-0" />
                  Fresnel
                </button>
                <button
                  onClick={() => addLight('softbox')}
                  className="st-tile flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] cursor-pointer"
                >
                  <Lightbulb className="w-3 h-3 text-zinc-400 shrink-0" />
                  Softbox
                </button>
                <button
                  onClick={() => addLight('hmi')}
                  className="st-tile flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] cursor-pointer"
                >
                  <Lightbulb className="w-3 h-3 text-sky-400 shrink-0" />
                  HMI Sun
                </button>
                <button
                  onClick={() => addLight('led_panel')}
                  className="st-tile flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] cursor-pointer"
                >
                  <Lightbulb className="w-3 h-3 text-[#E07A2E] shrink-0" />
                  LED Panel
                </button>
              </div>
            </div>

            {/* Searchable 104+ Asset Library */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Prop Library
                </span>
                <span className="text-[10px] font-mono-tabular text-zinc-500 dark:text-zinc-400">
                  {filteredProps.length} items
                </span>
              </div>

              <div className="relative">
                <Search className="w-3 h-3 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={assetSearch}
                  onChange={(e) => setAssetSearch(e.target.value)}
                  placeholder="Search 112+ props & shapes..."
                  className="st-well w-full rounded-lg pl-7 pr-2 py-1 text-[10px] placeholder:text-zinc-400 focus:outline-none focus:border-[#E07A2E]"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {ASSET_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setAssetCategory(cat.id)}
                    className={`rounded-md px-1.5 py-0.5 text-[9px] font-medium cursor-pointer ${
                      assetCategory === cat.id
                        ? 'st-pill-active font-semibold'
                        : 'st-tile text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto p-0.5">
                {filteredProps.map((item) => (
                  <button
                    key={item.propType}
                    onClick={() => addProp(item.propType, item.label, item.defaultColor)}
                    className="st-tile flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10px] text-left cursor-pointer"
                    title={`Add ${item.label}`}
                  >
                    <Box
                      className="w-2.5 h-2.5 shrink-0"
                      style={{ color: item.defaultColor }}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
                {filteredProps.length === 0 && (
                  <div className="col-span-2 py-4 text-center text-[10px] text-zinc-500 dark:text-zinc-400">
                    No matching assets.
                  </div>
                )}
              </div>
            </div>
            </>
            )}
          </div>
        </aside>

        {/* Full-bleed Center Stage */}
        <main
          className={`relative flex-1 min-w-0 flex flex-col md:flex-row overflow-hidden transition-all duration-200 ease-out ${
            leftDrawerOpen ? 'lg:pl-60' : 'pl-0'
          } ${rightDrawerOpen ? 'lg:pr-64' : 'pr-0'}`}
        >
          {collab.inRoom && !collab.canEdit && (
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 st-panel rounded-full border border-amber-500/40 px-3 py-1 flex items-center gap-2 text-[10px] shadow-md whitespace-nowrap">
              <span className="font-medium text-amber-700 dark:text-amber-300">
                View Only · Live Room {collab.roomId}
              </span>
              <button
                type="button"
                disabled={Boolean(collab.selfPeer?.editRequested)}
                onClick={() => {
                  collab.requestEditAccess();
                  setRoomDockOpen(true);
                }}
                className="rounded-full bg-[#C85A17] dark:bg-[#E07A2E] text-white px-2 py-0.5 text-[9px] font-semibold disabled:opacity-55 cursor-pointer disabled:cursor-not-allowed"
              >
                {collab.selfPeer?.editRequested ? 'Requested' : 'Request Edit'}
              </button>
            </div>
          )}
          {layoutMode !== 'viewfinder' && (
            <div
              className={`${
                layoutMode === 'split'
                  ? 'h-1/2 md:h-full md:w-1/2 border-b md:border-b-0 md:border-r border-[#CFD4DC] dark:border-[#2E3138]'
                  : 'h-full w-full'
              } min-w-0 min-h-0`}
            >
              <FloorPlanCanvas
                elements={evaluatedElements}
                walls={project.walls}
                roads={project.roads}
                keyframes={project.keyframes}
                selectedId={selectedId}
                selectedWallId={selectedWallId}
                selectedRoadId={selectedRoadId}
                activeCameraId={activeCameraId}
                activeTool={activeTool}
                wallDrawType={wallDrawType}
                show180Line={hud.show180Line}
                snapToGrid={snapToGrid}
                theme={theme}
                onSelectElement={selectElement}
                onSelectWall={selectWall}
                onSelectRoad={selectRoad}
                onSelectCamera={setActiveCameraId}
                onUpdateElement={(id, patch) => {
                  if (isPlaying) setIsPlaying(false);
                  updateElement(id, patch);
                }}
                onAddWall={(w) => {
                  if (!guardEdit()) return;
                  setProject((p) => ({
                    ...p,
                    walls: [...p.walls, { ...w, id: uid('wall') }],
                  }));
                }}
                onAddRoad={(r) => {
                  if (!guardEdit()) return;
                  setProject((p) => ({
                    ...p,
                    roads: [...p.roads, { ...r, id: uid('road') }],
                  }));
                }}
                onDeleteWall={deleteWall}
                onDeleteRoad={deleteRoad}
                onToggleSnap={() => setSnapToGrid((s) => !s)}
                onToggle180Line={() =>
                  setHud((h) => ({ ...h, show180Line: !h.show180Line }))
                }
              />
            </div>
          )}

          {layoutMode !== 'floor' && (
            <div
              className={`${
                layoutMode === 'split' ? 'h-1/2 md:h-full md:w-1/2' : 'h-full w-full'
              } min-w-0 min-h-0`}
            >
              <Viewfinder3D
                ref={viewfinderRef}
                elements={evaluatedElements}
                walls={project.walls}
                roads={project.roads}
                environment={project.environment}
                floorMaterial={currentFloor}
                ambientLight={project.ambientLight}
                activeCameraId={activeCameraId}
                selectedId={selectedId}
                currentTime={currentTime}
                hud={hud}
                onSelectCamera={(id) => {
                  setActiveCameraId(id);
                  selectElement(id);
                }}
                onSelectElement={(id) => {
                  if (id) selectElement(id);
                  else {
                    setSelectedId(null);
                    setSelectedWallId(null);
                    setSelectedRoadId(null);
                  }
                }}
                onUpdateCamera={(id, patch) => {
                  if (isPlaying) setIsPlaying(false);
                  updateElement(id, patch);
                }}
                onUpdateElement={(id, patch) => {
                  if (isPlaying) setIsPlaying(false);
                  updateElement(id, patch);
                }}
                onUpdateHud={(patch) => setHud((h) => ({ ...h, ...patch }))}
              />
            </div>
          )}
        </main>

        {/* Right Slide-In Inspector Drawer */}
        <aside
          className={`st-panel absolute top-0 bottom-0 right-0 z-30 w-64 border-l transition-transform duration-200 ease-out flex flex-col ${
            rightDrawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <button
            onClick={() => setRightDrawerOpen((s) => !s)}
            className="st-panel absolute top-1/2 -left-5 -translate-y-1/2 w-5 h-12 rounded-l-lg border border-r-0 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            title={rightDrawerOpen ? 'Slide inspector inside' : 'Open Inspector sidebar'}
            aria-label="Toggle Inspector sidebar"
          >
            {rightDrawerOpen ? (
              <ChevronRight className="w-3 h-3" />
            ) : (
              <ChevronLeft className="w-3 h-3" />
            )}
          </button>

          <InspectorPanel
            selectedElement={selectedElement}
            selectedWall={selectedWall}
            selectedRoad={selectedRoad}
            allElements={evaluatedElements}
            keyframes={project.keyframes}
            currentTime={currentTime}
            fps={project.fps}
            environment={project.environment}
            floorMaterial={currentFloor}
            ambientLight={project.ambientLight}
            onUpdateElement={updateElement}
            onDuplicateElement={duplicateElement}
            onDeleteElement={deleteElement}
            onUpdateWall={updateWall}
            onDeleteWall={deleteWall}
            onUpdateRoad={updateRoad}
            onDeleteRoad={deleteRoad}
            onSeek={(time) => {
              setIsPlaying(false);
              setCurrentTime(time);
            }}
            onDeleteKeyframe={deleteKeyframe}
            onClearElementKeyframes={clearElementKeyframes}
            onChangeEnvironment={(env: EnvironmentPreset) => {
              if (!guardEdit()) return;
              setProject((p) => ({ ...p, environment: env }));
            }}
            onChangeFloor={(floor: FloorMaterial) => {
              if (!guardEdit()) return;
              setProject((p) => ({ ...p, floorMaterial: floor }));
            }}
            onChangeAmbient={(val: number) => {
              if (!guardEdit()) return;
              setProject((p) => ({ ...p, ambientLight: val }));
            }}
            onOpenSetBuilder={() => setShowSetBuilder(true)}
          />
        </aside>
      </div>

      {/* Bottom Timeline */}
      <div className="shrink-0 no-print">
        <TimelineBar
          currentTime={currentTime}
          duration={project.duration}
          fps={project.fps}
          isPlaying={isPlaying}
          isLooping={isLooping}
          selectedElement={selectedElement}
          keyframes={project.keyframes}
          easing={easing}
          keyframeNotice={keyframeNotice}
          onSeek={setCurrentTime}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onToggleLoop={() => setIsLooping((l) => !l)}
          onResetTime={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
          onChangeDuration={(dur) => {
            if (!guardEdit()) return;
            setProject((p) => ({ ...p, duration: dur }));
          }}
          onChangeEasing={setEasing}
          onAddKeyframe={addKeyframeForSelected}
          onDeleteKeyframe={deleteKeyframe}
          onOpenVideoStudio={() => setShowVideoStudio(true)}
        />
      </div>

      {/* Slim Creator Credit & Support Footer */}
      <footer className="st-panel h-7 shrink-0 border-t px-3 flex items-center justify-between gap-2 text-[10px] text-zinc-500 dark:text-zinc-400 no-print z-20">
        <div className="flex items-center gap-1 min-w-0 truncate">
          <span>Built by</span>
          <a
            href={CREATOR_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 font-semibold text-[#C85A17] dark:text-[#E07A2E] hover:underline whitespace-nowrap"
          >
            Sravan Kumar
            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
          </a>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href="/download"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                return;
              }
              e.preventDefault();
              window.dispatchEvent(new CustomEvent('sraonex:navigate', { detail: '/download' }));
            }}
            className="st-tile inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 hover:text-[#C85A17] dark:hover:text-[#E07A2E] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-2.5 h-2.5 shrink-0" />
            Desktop App
          </a>
          <button
            type="button"
            onClick={() => setShowSupportModal(true)}
            className="st-tile inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-[#C85A17] dark:text-[#E07A2E] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Coffee className="w-2.5 h-2.5 shrink-0" />
            Support / UPI
          </button>
        </div>
      </footer>

      {shotSnapshots && (
        <ShotListModal
          projectName={project.name}
          shots={shotSnapshots}
          onClose={() => setShotSnapshots(null)}
          onRefresh={openShotList}
        />
      )}

      {showSetBuilder && (
        <SetBuilderModal
          currentFloor={currentFloor}
          onClose={() => setShowSetBuilder(false)}
          onUpdateFloor={(floor) => {
            if (!guardEdit()) return;
            setProject((p) => ({ ...p, floorMaterial: floor }));
          }}
          onGenerateRoom={(cfg) => {
            if (!guardEdit()) return;
            const newWalls = createRoomWalls(cfg);
            setProject((p) => ({
              ...p,
              floorMaterial: cfg.floorMaterial,
              walls: cfg.replaceExisting ? newWalls : [...p.walls, ...newWalls],
              updatedAt: Date.now(),
            }));
          }}
        />
      )}

      {showVideoStudio && (
        <VideoStudioModal
          project={project}
          activeCamera={activeCameraElement}
          viewfinderRef={viewfinderRef}
          onApplyMotionPreset={applyCameraMotionPreset}
          onClose={() => setShowVideoStudio(false)}
        />
      )}

      {showAiModal && (
        <AiAssistantModal
          settings={deviceAiSettings}
          onUpdateSettings={(next) => {
            saveDeviceAiSettings(next);
            setDeviceAiSettings(next);
          }}
          onApplyPatch={applyAiScenePatch}
          onClose={() => setShowAiModal(false)}
        />
      )}

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}

      {showSecurityModal && (
        <SecurityModal
          clearOnClose={clearOnClose}
          onToggleClearOnClose={(enabled) => {
            setClearOnClose(enabled);
            saveClearOnClosePref(enabled);
            if (enabled) clearLocalWorkspaceDraft();
          }}
          onClearRecentAndDraft={() => {
            clearLocalWorkspaceDraft();
            clearRecentScenesCookie();
            clearByokApiKey();
            setRecentScenes([]);
            fetch('/api/session', { method: 'DELETE', credentials: 'same-origin' }).catch(
              () => {}
            );
            showTimedKeyframeNotice('Session drafts, cookies, and BYOK key cleared');
          }}
          onClose={() => setShowSecurityModal(false)}
        />
      )}
      {showRoomModal && !collab.inRoom && (
        <CollabRoomModal
          isOnline={isOnline}
          displayName={collab.displayName}
          onChangeDisplayName={collab.setDisplayName}
          status={collab.status}
          errorMsg={collab.errorMsg}
          pendingInviteRoomId={collab.pendingInviteRoomId}
          onCreateRoom={(passcode) =>
            collab.createRoom(project, currentTime, activeCameraId, passcode)
          }
          onJoinRoom={(code, passcode) => collab.joinRoom(code, passcode)}
          onClose={() => setShowRoomModal(false)}
        />
      )}

      {collab.inRoom && roomDockOpen && collab.roomId && (
        <CollabRoomDock
          roomId={collab.roomId}
          inviteUrl={collab.inviteUrl}
          selfId={collab.selfId}
          role={collab.role}
          locked={collab.locked}
          hasPasscode={collab.hasPasscode}
          peers={collab.peers}
          editRequests={collab.editRequests}
          chat={collab.chat}
          micOn={collab.micOn}
          camOn={collab.camOn}
          mediaError={collab.mediaError}
          localStream={collab.localStream}
          remoteStreams={collab.remoteStreams}
          onToggleMic={() => void collab.toggleMic()}
          onToggleCam={() => void collab.toggleCam()}
          onRequestEdit={collab.requestEditAccess}
          onRespondEdit={collab.respondEditRequest}
          onRevokeEdit={collab.revokeEditAccess}
          onToggleLock={collab.toggleRoomLock}
          onKickPeer={collab.kickPeer}
          onSendChat={collab.sendChatMessage}
          onLeave={collab.leaveRoom}
          onCloseDock={() => setRoomDockOpen(false)}
        />
      )}

      {showSupportModal && (
        <SupportModal onClose={() => setShowSupportModal(false)} />
      )}
    </div>
  );
}
