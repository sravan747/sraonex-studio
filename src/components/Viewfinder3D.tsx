import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  Contrast,
  Eye,
  Grid3X3,
  Magnet,
  Maximize2,
  MousePointer2,
  Move,
  Orbit,
  RotateCw,
  Scaling,
  SlidersHorizontal,
  Box,
} from 'lucide-react';
import {
  CameraColorMode,
  CameraElement,
  ColorGradeSettings,
  DEFAULT_COLOR_GRADE,
  EnvironmentPreset,
  FloorMaterial,
  RoadSegment,
  SceneElement,
  ViewfinderHUDSettings,
  WallSegment,
} from '../types/previs';
import {
  ASPECT_RATIO_VALUES,
  calculateDepthOfField,
  calculateOpticalFOV,
  getSensorById,
} from '../data/cameraDatabase';
import {
  StudioAssetPool,
  animateElementPoseAtTime,
  applyPropPbrOverrides,
  buildActorGroup,
  buildCameraRigGroup,
  buildLightGroup,
  buildPropGroup,
  buildRoadGroup,
  buildWallGroup,
  disposeDynamicObject,
  getElementGeometrySignature,
  getRoadSignature,
  getWallSignature,
  updateElementTransformInPlace,
} from '../three/assetFactory';
import { loadImportedModel, parseBlenderModelToGroup } from '../utils/blenderImport';
import {
  COLOR_MODE_LIST,
  COLOR_MODE_PRESETS,
  buildCssFilterString,
  computeCameraExposure,
  getEffectiveGrade,
} from '../utils/colorGrading';

export interface Viewfinder3DHandle {
  captureCameraImage: (cam: CameraElement) => string | null;
  renderFrameToCanvas: (
    cam: CameraElement,
    targetCanvas: HTMLCanvasElement,
    includeSlate: boolean,
    timecode: string
  ) => void;
  getCanvasElement: () => HTMLCanvasElement | null;
}

interface Viewfinder3DProps {
  elements: SceneElement[];
  walls: WallSegment[];
  roads: RoadSegment[];
  environment: EnvironmentPreset;
  floorMaterial: FloorMaterial;
  ambientLight: number;
  activeCameraId: string | null;
  selectedId?: string | null;
  currentTime?: number;
  hud: ViewfinderHUDSettings;
  onSelectCamera: (id: string) => void;
  onSelectElement?: (id: string | null) => void;
  onUpdateCamera: (id: string, patch: Partial<CameraElement>) => void;
  onUpdateElement?: (id: string, patch: Partial<SceneElement>) => void;
  onUpdateHud: (patch: Partial<ViewfinderHUDSettings>) => void;
}

interface CameraPoseState {
  x: number;
  y: number;
  z: number;
  rotation: number;
  tilt: number;
  roll: number;
  vFov: number;
  exposure: number;
}

interface SpringTransition {
  active: boolean;
  cur: CameraPoseState;
  vel: CameraPoseState;
  target: CameraPoseState;
  lastTime: number;
}

const isSoftwareGl = (() => {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

function shortestAngleDiffDeg(from: number, to: number): number {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

function computeCameraTargetPose(cam: CameraElement, viewportAspect: number): CameraPoseState {
  const optics = calculateOpticalFOV(cam.sensorId, cam.focalLength, cam.anamorphic, cam.aspectRatio);
  const targetRatio = ASPECT_RATIO_VALUES[cam.aspectRatio];
  let vFov = optics.vFovDeg;
  if (viewportAspect < targetRatio) {
    const hRad = (optics.hFovDeg * Math.PI) / 180;
    const vRad = 2 * Math.atan(Math.tan(hRad / 2) / viewportAspect);
    vFov = (vRad * 180) / Math.PI;
  }
  return {
    x: cam.x,
    y: cam.y,
    z: cam.z,
    rotation: cam.rotation,
    tilt: cam.tilt,
    roll: cam.roll,
    vFov: THREE.MathUtils.clamp(vFov, 5, 130),
    exposure: computeCameraExposure(cam),
  };
}

function applyPoseToThreeCamera(
  threeCam: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer,
  pose: CameraPoseState,
  viewportAspect: number
) {
  threeCam.aspect = viewportAspect;
  if (Math.abs(threeCam.fov - pose.vFov) > 0.01) {
    threeCam.fov = pose.vFov;
    threeCam.updateProjectionMatrix();
  } else {
    threeCam.updateProjectionMatrix();
  }
  threeCam.position.set(pose.x, pose.y, pose.z);
  threeCam.rotation.order = 'YXZ';
  threeCam.rotation.set(
    (pose.tilt * Math.PI) / 180,
    (-pose.rotation * Math.PI) / 180,
    (pose.roll * Math.PI) / 180
  );
  renderer.toneMappingExposure = pose.exposure;
}

export const Viewfinder3D = React.forwardRef<Viewfinder3DHandle, Viewfinder3DProps>(
  (
    {
      elements,
      walls,
      roads,
      environment,
      floorMaterial,
      ambientLight,
      activeCameraId,
      selectedId = null,
      currentTime = 0,
      hud,
      onSelectCamera,
      onSelectElement,
      onUpdateCamera,
      onUpdateElement,
      onUpdateHud,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasMountRef = useRef<HTMLDivElement>(null);
    const [viewMode, setViewMode] = useState<'camera' | 'orbit'>('camera');
    const [gizmoMode, setGizmoMode] = useState<'none' | 'translate' | 'rotate' | 'scale'>('translate');
    const [gizmoSpace, setGizmoSpace] = useState<'world' | 'local'>('world');
    const [gizmoSnap, setGizmoSnap] = useState(false);
    const [wireframeView, setWireframeView] = useState(false);
    const [contextLost, setContextLost] = useState(false);
    const [containerSize, setContainerSize] = useState({ width: 640, height: 420 });
    const [showHudMenu, setShowHudMenu] = useState(false);
    const [showColorMenu, setShowColorMenu] = useState(false);
    const [isSpringTransitioning, setIsSpringTransitioning] = useState(false);

    const cameras = useMemo(
      () => elements.filter((el): el is CameraElement => el.kind === 'camera'),
      [elements]
    );
    const activeCamera = useMemo(
      () => cameras.find((c) => c.id === activeCameraId) ?? cameras[0] ?? null,
      [cameras, activeCameraId]
    );

    const threeRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      lensCamera: THREE.PerspectiveCamera;
      orbitCamera: THREE.PerspectiveCamera;
      orbitControls: OrbitControls;
      transformControls: TransformControls;
      wireOverrideMat: THREE.MeshBasicMaterial;
      envGroup: THREE.Group;
      dynamicGroup: THREE.Group;
      hemiLight: THREE.HemisphereLight;
      sunLight: THREE.DirectionalLight;
      pool: StudioAssetPool;
      maxAnisotropy: number;
      elCache: Map<string, { sig: string; group: THREE.Group }>;
      wallCache: Map<string, { sig: string; group: THREE.Group }>;
      roadCache: Map<string, { sig: string; group: THREE.Group }>;
      floorMesh: THREE.Mesh | null;
      gridGroup: THREE.Group | null;
      requestRender: () => void;
      dispose: () => void;
    } | null>(null);

    const viewModeRef = useRef(viewMode);
    viewModeRef.current = viewMode;
    const lastShadowMsRef = useRef(0);
    const gizmoModeRef = useRef(gizmoMode);
    gizmoModeRef.current = gizmoMode;
    const elementsRef = useRef(elements);
    elementsRef.current = elements;
    const selectedIdRef = useRef(selectedId);
    selectedIdRef.current = selectedId;
    const activeCameraRef = useRef(activeCamera);
    activeCameraRef.current = activeCamera;
    const onSelectCameraRef = useRef(onSelectCamera);
    onSelectCameraRef.current = onSelectCamera;
    const onSelectElementRef = useRef(onSelectElement);
    onSelectElementRef.current = onSelectElement;
    const onUpdateCameraRef = useRef(onUpdateCamera);
    onUpdateCameraRef.current = onUpdateCamera;
    const onUpdateElementRef = useRef(onUpdateElement);
    onUpdateElementRef.current = onUpdateElement;
    const sizeRef = useRef(containerSize);
    sizeRef.current = containerSize;
    const isGizmoDraggingRef = useRef(false);

    // Spring-physics state for smooth camera marker transitions
    const lastCameraIdRef = useRef<string | null>(null);
    const lastRenderedPoseRef = useRef<CameraPoseState | null>(null);
    const springRef = useRef<SpringTransition>({
      active: false,
      cur: { x: 0, y: 1.5, z: 3, rotation: 0, tilt: 0, roll: 0, vFov: 35, exposure: 1 },
      vel: { x: 0, y: 0, z: 0, rotation: 0, tilt: 0, roll: 0, vFov: 0, exposure: 0 },
      target: { x: 0, y: 1.5, z: 3, rotation: 0, tilt: 0, roll: 0, vFov: 35, exposure: 1 },
      lastTime: 0,
    });
    const springRafRef = useRef<number>(0);

    // Pre-allocated raycaster + pointer vector for 3D camera marker click picking
    const raycasterRef = useRef(new THREE.Raycaster());
    const ndcVecRef = useRef(new THREE.Vector2());
    const orbitDownPosRef = useRef<{ x: number; y: number } | null>(null);

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setContainerSize({
            width: Math.max(200, Math.round(entry.contentRect.width)),
            height: Math.max(180, Math.round(entry.contentRect.height)),
          });
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Initialize WebGL renderer, StudioAssetPool, and scene ONCE
    useEffect(() => {
      const mount = canvasMountRef.current;
      if (!mount) return;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.AgXToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(mount.clientWidth || 640, mount.clientHeight || 420);

      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const maxAnisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const pool = new StudioAssetPool(maxAnisotropy);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#16171a');
      scene.fog = new THREE.FogExp2('#16171a', 0.012);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.65;
      pmremGenerator.dispose();

      const lensCamera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 150);
      const orbitCamera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 150);
      orbitCamera.position.set(7.2, 6.2, 8.2);

      const orbitControls = new OrbitControls(orbitCamera, renderer.domElement);
      orbitControls.enableDamping = !isSoftwareGl;
      orbitControls.dampingFactor = 0.09;
      orbitControls.maxPolarAngle = Math.PI / 2 - 0.03;
      orbitControls.minDistance = 2;
      orbitControls.maxDistance = 42;
      orbitControls.target.set(0, 1.0, 0);

      const transformControls = new TransformControls(orbitCamera, renderer.domElement);
      transformControls.setSize(0.8);
      const tcHelper = transformControls.getHelper();
      scene.add(tcHelper);

      const wireOverrideMat = new THREE.MeshBasicMaterial({
        color: '#94a3b8',
        wireframe: true,
      });

      const hemiLight = new THREE.HemisphereLight('#dce6f5', '#3d342c', 0.65);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight('#fff6e8', 1.0);
      sunLight.position.set(9, 15, 7);
      if (!isSoftwareGl) {
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(1024, 1024);
        sunLight.shadow.camera.left = -15;
        sunLight.shadow.camera.right = 15;
        sunLight.shadow.camera.top = 15;
        sunLight.shadow.camera.bottom = -15;
        sunLight.shadow.bias = -0.0005;
        sunLight.shadow.normalBias = 0.02;
      }
      scene.add(sunLight);

      const envGroup = new THREE.Group();
      const dynamicGroup = new THREE.Group();
      scene.add(envGroup);
      scene.add(dynamicGroup);

      const elCache = new Map<string, { sig: string; group: THREE.Group }>();
      const wallCache = new Map<string, { sig: string; group: THREE.Group }>();
      const roadCache = new Map<string, { sig: string; group: THREE.Group }>();

      let frameId = 0;
      let renderScheduled = false;
      let disposed = false;

      const requestRender = () => {
        if (disposed || renderScheduled) return;
        renderScheduled = true;
        frameId = requestAnimationFrame(() => {
          renderScheduled = false;
          if (disposed) return;
          const isOrbit = viewModeRef.current === 'orbit';
          orbitControls.enabled = isOrbit && !isGizmoDraggingRef.current;
          if (isOrbit && !isGizmoDraggingRef.current) orbitControls.update();
          const activeCam = isOrbit ? orbitCamera : lensCamera;
          renderer.render(scene, activeCam);
        });
      };

      const commitGizmoTransform = () => {
        const obj = transformControls.object;
        if (!obj) return;
        const elId = obj.userData?.elementId as string | undefined;
        if (!elId || !onUpdateElementRef.current) return;
        const el = elementsRef.current.find((item) => item.id === elId);
        if (!el) return;

        const nextX = Number(THREE.MathUtils.clamp(obj.position.x, -40, 40).toFixed(2));
        const nextY = Number(THREE.MathUtils.clamp(obj.position.y, 0, 12).toFixed(2));
        const nextZ = Number(THREE.MathUtils.clamp(obj.position.z, -40, 40).toFixed(2));
        const euler = new THREE.Euler().setFromQuaternion(obj.quaternion, 'YXZ');
        const nextYaw = Number(((-euler.y * 180) / Math.PI).toFixed(1));

        if (el.kind === 'prop') {
          const nextRotX = Number(THREE.MathUtils.clamp((euler.x * 180) / Math.PI, -180, 180).toFixed(1));
          const nextRotZ = Number(THREE.MathUtils.clamp((euler.z * 180) / Math.PI, -180, 180).toFixed(1));
          const baseScale = el.scale || 1;
          onUpdateElementRef.current(el.id, {
            x: nextX,
            y: nextY,
            z: nextZ,
            rotation: nextYaw,
            rotX: nextRotX,
            rotZ: nextRotZ,
            scaleX: Number(THREE.MathUtils.clamp(obj.scale.x / baseScale, 0.05, 10).toFixed(2)),
            scaleY: Number(THREE.MathUtils.clamp(obj.scale.y / baseScale, 0.05, 10).toFixed(2)),
            scaleZ: Number(THREE.MathUtils.clamp(obj.scale.z / baseScale, 0.05, 10).toFixed(2)),
          });
        } else if (el.kind === 'actor') {
          onUpdateElementRef.current(el.id, {
            x: nextX,
            y: nextY,
            z: nextZ,
            rotation: nextYaw,
            scaleX: Number(THREE.MathUtils.clamp(obj.scale.x, 0.3, 3).toFixed(2)),
            scaleY: Number(THREE.MathUtils.clamp(obj.scale.y, 0.3, 3).toFixed(2)),
            scaleZ: Number(THREE.MathUtils.clamp(obj.scale.z, 0.3, 3).toFixed(2)),
          });
        } else if (el.kind === 'camera' || el.kind === 'light') {
          onUpdateElementRef.current(el.id, {
            x: nextX,
            z: nextZ,
            rotation: nextYaw,
          });
        }
      };

      let lastGizmoEmit = 0;
      const handleGizmoDraggingChanged = (event: { value: unknown }) => {
        const dragging = Boolean(event.value);
        isGizmoDraggingRef.current = dragging;
        orbitControls.enabled = viewModeRef.current === 'orbit' && !dragging;
        if (!dragging) {
          commitGizmoTransform();
          renderer.shadowMap.needsUpdate = true;
          requestRender();
        }
      };

      const handleGizmoObjectChange = () => {
        if (!isGizmoDraggingRef.current) return;
        const now = performance.now();
        if (now - lastGizmoEmit > 60) {
          lastGizmoEmit = now;
          commitGizmoTransform();
        }
        requestRender();
      };

      transformControls.addEventListener('dragging-changed', handleGizmoDraggingChanged);
      transformControls.addEventListener('objectChange', handleGizmoObjectChange);

      const onOrbitPointerDown = (ev: PointerEvent) => {
        if (viewModeRef.current !== 'orbit' || isGizmoDraggingRef.current) return;
        orbitDownPosRef.current = { x: ev.clientX, y: ev.clientY };
      };

      const onOrbitPointerUp = (ev: PointerEvent) => {
        if (viewModeRef.current !== 'orbit' || !orbitDownPosRef.current) return;
        const dist = Math.hypot(ev.clientX - orbitDownPosRef.current.x, ev.clientY - orbitDownPosRef.current.y);
        orbitDownPosRef.current = null;
        if (dist > 5 || isGizmoDraggingRef.current) return;

        const rect = renderer.domElement.getBoundingClientRect();
        ndcVecRef.current.set(
          ((ev.clientX - rect.left) / rect.width) * 2 - 1,
          -((ev.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycasterRef.current.setFromCamera(ndcVecRef.current, orbitCamera);
        const hits = raycasterRef.current.intersectObjects(dynamicGroup.children, true);
        let picked = false;
        for (const hit of hits) {
          const camId = hit.object.userData?.cameraId as string | undefined;
          const elId = hit.object.userData?.elementId as string | undefined;
          if (camId && gizmoModeRef.current === 'none') {
            onSelectCameraRef.current(camId);
            onSelectElementRef.current?.(camId);
            setViewMode('camera');
            picked = true;
            break;
          }
          if (elId && onSelectElementRef.current) {
            onSelectElementRef.current(elId);
            picked = true;
            break;
          }
        }
        if (!picked && onSelectElementRef.current) {
          onSelectElementRef.current(null);
        }
      };

      renderer.domElement.addEventListener('pointerdown', onOrbitPointerDown);
      renderer.domElement.addEventListener('pointerup', onOrbitPointerUp);
      orbitControls.addEventListener('change', requestRender);

      threeRef.current = {
        renderer,
        scene,
        lensCamera,
        orbitCamera,
        orbitControls,
        transformControls,
        wireOverrideMat,
        envGroup,
        dynamicGroup,
        hemiLight,
        sunLight,
        pool,
        maxAnisotropy,
        elCache,
        wallCache,
        roadCache,
        floorMesh: null,
        gridGroup: null,
        requestRender,
        dispose: () => {
          disposed = true;
          cancelAnimationFrame(frameId);
          cancelAnimationFrame(springRafRef.current);
          transformControls.removeEventListener('dragging-changed', handleGizmoDraggingChanged);
          transformControls.removeEventListener('objectChange', handleGizmoObjectChange);
          transformControls.detach();
          transformControls.dispose();
          wireOverrideMat.dispose();
          orbitControls.removeEventListener('change', requestRender);
          renderer.domElement.removeEventListener('pointerdown', onOrbitPointerDown);
          renderer.domElement.removeEventListener('pointerup', onOrbitPointerUp);
          orbitControls.dispose();
          renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
          renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
          elCache.forEach((entry) => disposeDynamicObject(entry.group));
          wallCache.forEach((entry) => disposeDynamicObject(entry.group));
          roadCache.forEach((entry) => disposeDynamicObject(entry.group));
          elCache.clear();
          wallCache.clear();
          roadCache.clear();
          pool.dispose();
          renderer.dispose();
        },
      };

      return () => {
        threeRef.current?.dispose();
        threeRef.current = null;
      };
    }, []);

    // Resize updates
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;
      const w = containerSize.width;
      const h = containerSize.height;
      ctx.renderer.setSize(w, h);
      ctx.lensCamera.aspect = w / h;
      ctx.lensCamera.updateProjectionMatrix();
      ctx.orbitCamera.aspect = w / h;
      ctx.orbitCamera.updateProjectionMatrix();
      ctx.requestRender();
    }, [containerSize]);

    // Environment & Floor Stage (reused meshes, updated textures)
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;

      const envPalette: Record<EnvironmentPreset, { bg: string; fog: number; sun: number }> = {
        soundstage: { bg: '#16171a', fog: 0.011, sun: 0.88 },
        apartment: { bg: '#1b1815', fog: 0.008, sun: 0.9 },
        downtown: { bg: '#0c1018', fog: 0.017, sun: 0.36 },
        suburbs: { bg: '#8ea8c2', fog: 0.007, sun: 1.35 },
        countryside: { bg: '#9cb8d1', fog: 0.006, sun: 1.45 },
      };

      const cfg = envPalette[environment];
      (ctx.scene.background as THREE.Color).set(cfg.bg);
      if (ctx.scene.fog instanceof THREE.FogExp2) {
        ctx.scene.fog.color.set(cfg.bg);
        ctx.scene.fog.density = cfg.fog;
      }
      ctx.hemiLight.intensity = 0.3 + ambientLight * 0.95;
      ctx.sunLight.intensity = cfg.sun * (0.45 + ambientLight * 0.85);

      const floorTex = ctx.pool.getFloorTexture(floorMaterial);
      if (!ctx.floorMesh) {
        const floorGeo = new THREE.PlaneGeometry(80, 80);
        const floorMat = new THREE.MeshStandardMaterial({
          map: floorTex,
          roughness: 0.82,
          metalness: 0.05,
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        ctx.envGroup.add(floor);
        ctx.floorMesh = floor;
      } else {
        const mat = ctx.floorMesh.material as THREE.MeshStandardMaterial;
        mat.map = floorTex;
        mat.roughness = floorMaterial === 'tile' ? 0.35 : floorMaterial === 'hardwood' ? 0.55 : 0.86;
        mat.metalness = floorMaterial === 'concrete' ? 0.08 : 0.02;
        mat.needsUpdate = true;
      }

      if (environment === 'soundstage') {
        if (!ctx.gridGroup) {
          const gridGrp = new THREE.Group();
          const grid = new THREE.GridHelper(36, 36, '#363b47', '#242730');
          grid.position.y = 0.008;
          const gMat = grid.material as THREE.Material;
          gMat.transparent = true;
          gMat.opacity = 0.42;
          // Blender-style subtle X (red) and Z (teal) center axes
          const xAxis = new THREE.Mesh(
            ctx.pool.boxGeo,
            ctx.pool.getBasicMat('#993d3d', 0.65)
          );
          xAxis.scale.set(36, 0.004, 0.022);
          xAxis.position.y = 0.012;
          const zAxis = new THREE.Mesh(
            ctx.pool.boxGeo,
            ctx.pool.getBasicMat('#2e7d8a', 0.65)
          );
          zAxis.scale.set(0.022, 0.004, 36);
          zAxis.position.y = 0.012;
          gridGrp.add(grid, xAxis, zAxis);
          ctx.envGroup.add(gridGrp);
          ctx.gridGroup = gridGrp;
        }
        ctx.gridGroup.visible = true;
      } else if (ctx.gridGroup) {
        ctx.gridGroup.visible = false;
      }

      ctx.renderer.shadowMap.needsUpdate = true;
      ctx.requestRender();
    }, [environment, floorMaterial, ambientLight]);

    // Incremental Lag-Free Diffing for Elements, Walls & Roads
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;

      let structureChanged = false;

      // Sync Roads
      const activeRoadIds = new Set(roads.map((r) => r.id));
      for (const [id, entry] of ctx.roadCache.entries()) {
        if (!activeRoadIds.has(id)) {
          ctx.dynamicGroup.remove(entry.group);
          disposeDynamicObject(entry.group);
          ctx.roadCache.delete(id);
          structureChanged = true;
        }
      }
      for (const road of roads) {
        const sig = getRoadSignature(road);
        const existing = ctx.roadCache.get(road.id);
        if (!existing || existing.sig !== sig) {
          if (existing) {
            ctx.dynamicGroup.remove(existing.group);
            disposeDynamicObject(existing.group);
          }
          const grp = buildRoadGroup(road, ctx.pool);
          ctx.dynamicGroup.add(grp);
          ctx.roadCache.set(road.id, { sig, group: grp });
          structureChanged = true;
        }
      }

      // Sync Walls
      const activeWallIds = new Set(walls.map((w) => w.id));
      for (const [id, entry] of ctx.wallCache.entries()) {
        if (!activeWallIds.has(id)) {
          ctx.dynamicGroup.remove(entry.group);
          disposeDynamicObject(entry.group);
          ctx.wallCache.delete(id);
          structureChanged = true;
        }
      }
      for (const wall of walls) {
        const sig = getWallSignature(wall);
        const existing = ctx.wallCache.get(wall.id);
        if (!existing || existing.sig !== sig) {
          if (existing) {
            ctx.dynamicGroup.remove(existing.group);
            disposeDynamicObject(existing.group);
          }
          const grp = buildWallGroup(wall, ctx.pool);
          ctx.dynamicGroup.add(grp);
          ctx.wallCache.set(wall.id, { sig, group: grp });
          structureChanged = true;
        }
      }

      // Sync Elements
      const activeElIds = new Set(elements.map((e) => e.id));
      for (const [id, entry] of ctx.elCache.entries()) {
        if (!activeElIds.has(id)) {
          ctx.dynamicGroup.remove(entry.group);
          disposeDynamicObject(entry.group);
          ctx.elCache.delete(id);
          structureChanged = true;
        }
      }
      for (const el of elements) {
        const sig = getElementGeometrySignature(el);
        let entry = ctx.elCache.get(el.id);
        if (!entry || entry.sig !== sig) {
          if (entry) {
            ctx.dynamicGroup.remove(entry.group);
            disposeDynamicObject(entry.group);
          }
          let grp: THREE.Group;
          if (el.kind === 'actor') grp = buildActorGroup(el, ctx.pool);
          else if (el.kind === 'camera') grp = buildCameraRigGroup(el, ctx.pool);
          else if (el.kind === 'light') grp = buildLightGroup(el, ctx.pool);
          else grp = buildPropGroup(el, ctx.pool);

          grp.userData.elementId = el.id;
          grp.traverse((child) => {
            child.userData.elementId = el.id;
          });

          ctx.dynamicGroup.add(grp);
          entry = { sig, group: grp };
          ctx.elCache.set(el.id, entry);
          structureChanged = true;

          // Async hydration for imported Blender models stored in IndexedDB
          if (el.kind === 'prop' && el.propType === 'blender_model' && el.customMeshId) {
            const targetMeshId = el.customMeshId;
            const targetEl = el;
            const targetGroup = grp;
            targetGroup.userData.loadingMeshId = targetMeshId;
            void loadImportedModel(targetMeshId).then(async (stored) => {
              if (!stored || !threeRef.current) return;
              if (targetGroup.userData.loadingMeshId !== targetMeshId) return;
              try {
                const parsed = await parseBlenderModelToGroup(
                  stored.buffer,
                  stored.ext,
                  targetEl.color
                );
                if (
                  !threeRef.current ||
                  threeRef.current.elCache.get(targetEl.id)?.group !== targetGroup
                ) {
                  disposeDynamicObject(parsed.group);
                  return;
                }
                const toRemove: THREE.Object3D[] = [];
                targetGroup.children.forEach((c) => {
                  if (c.userData?.isBlenderPlaceholder) toRemove.push(c);
                });
                toRemove.forEach((c) => {
                  targetGroup.remove(c);
                  disposeDynamicObject(c);
                });
                parsed.group.traverse((child) => {
                  child.userData.elementId = targetEl.id;
                });
                targetGroup.add(parsed.group);
                applyPropPbrOverrides(targetGroup, targetEl);
                updateElementTransformInPlace(targetGroup, targetEl);
                targetGroup.userData.loadedMeshId = targetMeshId;
                threeRef.current.renderer.shadowMap.needsUpdate = true;
                threeRef.current.requestRender();
              } catch {
                // Keep placeholder wireframe visible if model fails to parse
              }
            });
          }
        } else if (!isGizmoDraggingRef.current || selectedIdRef.current !== el.id) {
          updateElementTransformInPlace(entry.group, el);
        }

        if (!isGizmoDraggingRef.current || selectedIdRef.current !== el.id) {
          animateElementPoseAtTime(entry.group, el, currentTime);
        }

        if (el.kind === 'camera') {
          const hideSelf = viewMode === 'camera' && activeCamera && el.id === activeCamera.id;
          entry.group.visible = !hideSelf;
        }
      }

      if (structureChanged || elements.length > 0) {
        const now = performance.now();
        if (structureChanged || now - lastShadowMsRef.current > 140) {
          ctx.renderer.shadowMap.needsUpdate = true;
          lastShadowMsRef.current = now;
        }
      }

      ctx.requestRender();
    }, [elements, walls, roads, activeCamera?.id, viewMode, currentTime]);

    // Sync TransformControls gizmo attachment, mode, space, snap, and wireframe shading
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;
      const tc = ctx.transformControls;
      const helper = tc.getHelper();

      ctx.scene.overrideMaterial =
        viewMode === 'orbit' && wireframeView ? ctx.wireOverrideMat : null;

      if (viewMode !== 'orbit' || gizmoMode === 'none' || !selectedId) {
        tc.detach();
        helper.visible = false;
        ctx.requestRender();
        return;
      }

      const targetEntry = ctx.elCache.get(selectedId);
      if (!targetEntry) {
        tc.detach();
        helper.visible = false;
        ctx.requestRender();
        return;
      }

      const el = elements.find((item) => item.id === selectedId);
      const effectiveMode =
        el && (el.kind === 'camera' || el.kind === 'light') && gizmoMode === 'scale'
          ? 'translate'
          : gizmoMode;

      tc.setMode(effectiveMode);
      tc.setSpace(gizmoSpace);
      tc.setTranslationSnap(gizmoSnap ? 0.25 : null);
      tc.setRotationSnap(gizmoSnap ? THREE.MathUtils.degToRad(15) : null);
      tc.setScaleSnap(gizmoSnap ? 0.1 : null);
      tc.attach(targetEntry.group);
      helper.visible = true;
      ctx.requestRender();
    }, [viewMode, gizmoMode, gizmoSpace, gizmoSnap, wireframeView, selectedId, elements]);

    // Blender-style viewport shortcuts while in 3D Orbit mode (avoiding R which FloorPlan uses for Road)
    useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        if (viewModeRef.current !== 'orbit') return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const key = e.key.toLowerCase();
        if (key === 'g') {
          setGizmoMode('translate');
        } else if (key === 'e') {
          setGizmoMode('rotate');
        } else if (key === 's' && !e.ctrlKey && !e.metaKey) {
          setGizmoMode('scale');
        } else if (key === 'z' && !e.ctrlKey && !e.metaKey) {
          setWireframeView((w) => !w);
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Spring-Physics Camera Interpolation when Switching Cameras in 3D Viewfinder
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx || !activeCamera) return;

      const aspect = containerSize.width / containerSize.height;
      const targetPose = computeCameraTargetPose(activeCamera, aspect);
      const camSwitched =
        lastCameraIdRef.current !== null && lastCameraIdRef.current !== activeCamera.id;
      lastCameraIdRef.current = activeCamera.id;

      if (camSwitched && viewMode === 'camera' && lastRenderedPoseRef.current) {
        const spring = springRef.current;
        spring.cur = { ...lastRenderedPoseRef.current };
        spring.vel = {
          x: 0,
          y: 0,
          z: 0,
          rotation: 0,
          tilt: 0,
          roll: 0,
          vFov: 0,
          exposure: 0,
        };
        spring.target = targetPose;
        spring.active = true;
        spring.lastTime = performance.now();
        setIsSpringTransitioning(true);

        cancelAnimationFrame(springRafRef.current);

        const stepSpring = (now: number) => {
          const curCtx = threeRef.current;
          if (!curCtx || !spring.active || viewModeRef.current !== 'camera') {
            spring.active = false;
            setIsSpringTransitioning(false);
            return;
          }

          const dt = Math.min(0.05, Math.max(0.001, (now - spring.lastTime) / 1000));
          spring.lastTime = now;

          // Critically/lightly-damped second-order cinema dolly spring
          const k = 128; // stiffness
          const d = 22;  // damping

          const stepScalar = (key: Exclude<keyof CameraPoseState, 'rotation'>) => {
            const diff = spring.target[key] - spring.cur[key];
            const acc = k * diff - d * spring.vel[key];
            spring.vel[key] += acc * dt;
            spring.cur[key] += spring.vel[key] * dt;
            return Math.abs(diff) + Math.abs(spring.vel[key]) * 0.08;
          };

          const rotDiff = shortestAngleDiffDeg(spring.cur.rotation, spring.target.rotation);
          const rotAcc = k * rotDiff - d * spring.vel.rotation;
          spring.vel.rotation += rotAcc * dt;
          spring.cur.rotation += spring.vel.rotation * dt;
          const rotErr = Math.abs(rotDiff) + Math.abs(spring.vel.rotation) * 0.04;

          const maxErr = Math.max(
            stepScalar('x'),
            stepScalar('y'),
            stepScalar('z'),
            stepScalar('tilt'),
            stepScalar('roll'),
            stepScalar('vFov'),
            stepScalar('exposure'),
            rotErr
          );

          const curAspect = sizeRef.current.width / sizeRef.current.height;
          applyPoseToThreeCamera(curCtx.lensCamera, curCtx.renderer, spring.cur, curAspect);
          lastRenderedPoseRef.current = { ...spring.cur };
          curCtx.renderer.render(curCtx.scene, curCtx.lensCamera);

          if (maxErr < 0.03) {
            spring.active = false;
            setIsSpringTransitioning(false);
            applyPoseToThreeCamera(curCtx.lensCamera, curCtx.renderer, spring.target, curAspect);
            lastRenderedPoseRef.current = { ...spring.target };
            curCtx.requestRender();
            return;
          }

          springRafRef.current = requestAnimationFrame(stepSpring);
        };

        springRafRef.current = requestAnimationFrame(stepSpring);
      } else if (springRef.current.active && viewMode === 'camera') {
        // Keep target live if sliders/playback move while settling
        springRef.current.target = targetPose;
      } else {
        applyPoseToThreeCamera(ctx.lensCamera, ctx.renderer, targetPose, aspect);
        lastRenderedPoseRef.current = targetPose;
        ctx.requestRender();
      }
    }, [activeCamera, viewMode, containerSize]);

    useEffect(() => {
      return () => {
        cancelAnimationFrame(springRafRef.current);
      };
    }, []);

    // Interactive Viewfinder Pan / Tilt / Alt-Zoom + Direct Camera Marker Picking
    const vfDragRef = useRef<{
      startX: number;
      startY: number;
      origRot: number;
      origTilt: number;
      origFocal: number;
      altZoom: boolean;
      moved: boolean;
    } | null>(null);

    const handleVfPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (viewMode !== 'camera' || !activeCamera || e.button !== 0) return;
      // Stop spring if user directly takes control
      if (springRef.current.active) {
        springRef.current.active = false;
        cancelAnimationFrame(springRafRef.current);
        setIsSpringTransitioning(false);
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      vfDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origRot: activeCamera.rotation,
        origTilt: activeCamera.tilt,
        origFocal: activeCamera.focalLength,
        altZoom: e.altKey,
        moved: false,
      };
    };

    const handleVfPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = vfDragRef.current;
      const cam = activeCameraRef.current;
      if (!drag || !cam) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > 4) {
        drag.moved = true;
      }
      if (!drag.moved) return;

      if (drag.altZoom) {
        const newFocal = THREE.MathUtils.clamp(Math.round(drag.origFocal - dy * 0.25), 14, 200);
        onUpdateCameraRef.current(cam.id, { focalLength: newFocal });
      } else {
        onUpdateCameraRef.current(cam.id, {
          rotation: Math.round(drag.origRot - dx * 0.2),
          tilt: THREE.MathUtils.clamp(Math.round(drag.origTilt + dy * 0.15), -60, 60),
        });
      }
    };

    const handleVfPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = vfDragRef.current;
      if (!drag) return;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      vfDragRef.current = null;

      // Single click inside viewfinder: raycast for another visible 3D camera marker!
      if (!drag.moved && threeRef.current) {
        const ctx = threeRef.current;
        const rect = ctx.renderer.domElement.getBoundingClientRect();
        ndcVecRef.current.set(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycasterRef.current.setFromCamera(ndcVecRef.current, ctx.lensCamera);
        const hits = raycasterRef.current.intersectObjects(ctx.dynamicGroup.children, true);
        for (const hit of hits) {
          const camId = hit.object.userData?.cameraId as string | undefined;
          if (camId && camId !== activeCameraRef.current?.id) {
            onSelectCameraRef.current(camId);
            break;
          }
        }
      }
    };

    // Imperative snapshot & graded video frame export
    useImperativeHandle(ref, () => ({
      getCanvasElement: () => threeRef.current?.renderer.domElement ?? null,
      captureCameraImage: (cam: CameraElement) => {
        const ctx = threeRef.current;
        if (!ctx) return null;
        const hiddenMeshes: THREE.Object3D[] = [];
        ctx.dynamicGroup.traverse((obj) => {
          if (obj.userData?.cameraId === cam.id && obj.visible) {
            obj.visible = false;
            hiddenMeshes.push(obj);
          }
        });

        const prevAspect = ctx.lensCamera.aspect;
        const prevExposure = ctx.renderer.toneMappingExposure;
        const targetRatio = ASPECT_RATIO_VALUES[cam.aspectRatio];
        const snapW = 640;
        const snapH = Math.round(snapW / targetRatio);
        const prevSize = new THREE.Vector2();
        ctx.renderer.getSize(prevSize);

        ctx.renderer.setSize(snapW, snapH, false);
        const pose = computeCameraTargetPose(cam, targetRatio);
        applyPoseToThreeCamera(ctx.lensCamera, ctx.renderer, pose, targetRatio);
        ctx.renderer.render(ctx.scene, ctx.lensCamera);

        // Apply active camera color mode & grading onto offscreen 2D canvas
        const { mode, grade } = getEffectiveGrade(cam);
        const gradedCanvas = document.createElement('canvas');
        gradedCanvas.width = snapW;
        gradedCanvas.height = snapH;
        const c2d = gradedCanvas.getContext('2d');
        if (c2d) {
          c2d.filter = buildCssFilterString(mode, grade);
          c2d.drawImage(ctx.renderer.domElement, 0, 0, snapW, snapH);
          c2d.filter = 'none';
          drawExportVignette(c2d, 0, 0, snapW, snapH, grade.vignette);
        }
        const dataUrl = gradedCanvas.toDataURL('image/jpeg', 0.88);

        hiddenMeshes.forEach((m) => (m.visible = true));
        ctx.renderer.setSize(prevSize.x, prevSize.y, false);
        ctx.renderer.toneMappingExposure = prevExposure;
        ctx.lensCamera.aspect = prevAspect;
        if (activeCameraRef.current) {
          applyPoseToThreeCamera(
            ctx.lensCamera,
            ctx.renderer,
            computeCameraTargetPose(activeCameraRef.current, prevAspect),
            prevAspect
          );
        }
        ctx.requestRender();
        return dataUrl;
      },
      renderFrameToCanvas: (
        cam: CameraElement,
        targetCanvas: HTMLCanvasElement,
        includeSlate: boolean,
        timecode: string
      ) => {
        const ctx = threeRef.current;
        if (!ctx) return;
        const outW = targetCanvas.width;
        const outH = targetCanvas.height;
        const targetRatio = ASPECT_RATIO_VALUES[cam.aspectRatio];

        const hiddenMeshes: THREE.Object3D[] = [];
        ctx.dynamicGroup.traverse((obj) => {
          if (obj.userData?.cameraId === cam.id && obj.visible) {
            obj.visible = false;
            hiddenMeshes.push(obj);
          }
        });

        const prevAspect = ctx.lensCamera.aspect;
        const prevExposure = ctx.renderer.toneMappingExposure;
        const prevSize = new THREE.Vector2();
        ctx.renderer.getSize(prevSize);

        let drawW = outW;
        let drawH = Math.round(outW / targetRatio);
        if (drawH > outH) {
          drawH = outH;
          drawW = Math.round(outH * targetRatio);
        }

        ctx.renderer.setSize(drawW, drawH, false);
        applyPoseToThreeCamera(
          ctx.lensCamera,
          ctx.renderer,
          computeCameraTargetPose(cam, targetRatio),
          targetRatio
        );
        ctx.renderer.render(ctx.scene, ctx.lensCamera);

        const c2d = targetCanvas.getContext('2d');
        if (c2d) {
          c2d.fillStyle = '#0c0d10';
          c2d.fillRect(0, 0, outW, outH);
          const dx = Math.round((outW - drawW) / 2);
          const dy = Math.round((outH - drawH) / 2);

          const { mode, grade } = getEffectiveGrade(cam);
          c2d.filter = buildCssFilterString(mode, grade);
          c2d.drawImage(ctx.renderer.domElement, dx, dy, drawW, drawH);
          c2d.filter = 'none';
          drawExportVignette(c2d, dx, dy, drawW, drawH, grade.vignette);

          if (includeSlate) {
            const sensor = getSensorById(cam.sensorId);
            const modeMeta = COLOR_MODE_PRESETS[mode];
            c2d.fillStyle = 'rgba(14, 15, 19, 0.78)';
            c2d.fillRect(dx + 16, dy + drawH - 42, drawW - 32, 28);
            c2d.fillStyle = '#f1f3f6';
            c2d.font = '600 13px "JetBrains Mono", monospace';
            c2d.fillText(
              `CAM ${cam.label} · ${sensor.model} · ${Math.round(cam.focalLength)}mm T${cam.tStop.toFixed(1)} · ${modeMeta.shortLabel}`,
              dx + 28,
              dy + drawH - 23
            );
            c2d.textAlign = 'right';
            c2d.fillStyle = '#e07a2e';
            c2d.fillText(timecode, dx + drawW - 28, dy + drawH - 23);
            c2d.textAlign = 'left';
          }
        }

        hiddenMeshes.forEach((m) => (m.visible = true));
        ctx.renderer.setSize(prevSize.x, prevSize.y, false);
        ctx.renderer.toneMappingExposure = prevExposure;
        ctx.lensCamera.aspect = prevAspect;
        if (activeCameraRef.current) {
          applyPoseToThreeCamera(
            ctx.lensCamera,
            ctx.renderer,
            computeCameraTargetPose(activeCameraRef.current, prevAspect),
            prevAspect
          );
        }
        ctx.requestRender();
      },
    }));

    const letterbox = useMemo(() => {
      if (!activeCamera || viewMode !== 'camera') return null;
      const targetRatio = ASPECT_RATIO_VALUES[activeCamera.aspectRatio];
      const boxRatio = containerSize.width / containerSize.height;
      let frameW = containerSize.width;
      let frameH = containerSize.height;
      if (boxRatio > targetRatio) {
        frameW = containerSize.height * targetRatio;
      } else {
        frameH = containerSize.width / targetRatio;
      }
      return { frameW, frameH };
    }, [activeCamera, viewMode, containerSize]);

    const optics = useMemo(() => {
      if (!activeCamera) return null;
      const fov = calculateOpticalFOV(
        activeCamera.sensorId,
        activeCamera.focalLength,
        activeCamera.anamorphic,
        activeCamera.aspectRatio
      );
      const dof = calculateDepthOfField(
        activeCamera.sensorId,
        activeCamera.focalLength,
        activeCamera.tStop,
        activeCamera.focusDistance
      );
      const sensor = getSensorById(activeCamera.sensorId);
      return { fov, dof, sensor };
    }, [activeCamera]);

    const { mode: activeColorMode, grade: activeColorGrade } = useMemo(
      () => getEffectiveGrade(activeCamera),
      [activeCamera]
    );

    const canvasCssFilter = useMemo(() => {
      if (viewMode === 'orbit') return 'none';
      return buildCssFilterString(activeColorMode, activeColorGrade);
    }, [viewMode, activeColorMode, activeColorGrade]);

    const updateActiveGrade = (patch: Partial<ColorGradeSettings>) => {
      if (!activeCamera) return;
      onUpdateCamera(activeCamera.id, {
        colorGrade: { ...activeColorGrade, ...patch },
      });
    };

    const selectColorMode = (mode: CameraColorMode) => {
      if (!activeCamera) return;
      const preset = COLOR_MODE_PRESETS[mode];
      onUpdateCamera(activeCamera.id, {
        colorMode: mode,
        colorGrade: { ...DEFAULT_COLOR_GRADE, ...preset.defaultGrade },
      });
    };

    return (
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden bg-[#101114] select-none"
      >
        <div
          ref={canvasMountRef}
          className="w-full h-full"
          style={{ filter: canvasCssFilter }}
        />

        {viewMode === 'camera' && (
          <div
            className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
            onPointerDown={handleVfPointerDown}
            onPointerMove={handleVfPointerMove}
            onPointerUp={handleVfPointerUp}
            title="Drag to Pan/Tilt · Alt+Drag to Zoom · Click other camera markers to glide"
          />
        )}

        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 text-xs text-zinc-300">
            Restoring 3D Viewfinder...
          </div>
        )}

        {viewMode === 'camera' && activeCamera && letterbox && (
          <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center">
            <div
              className="relative border border-white/20 shadow-[0_0_0_9999px_rgba(12,13,16,0.86)] overflow-hidden"
              style={{
                width: `${letterbox.frameW}px`,
                height: `${letterbox.frameH}px`,
              }}
            >
              {/* Optical Vignette Layer */}
              {activeColorGrade.vignette > 0.01 && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 48%, rgba(0,0,0,${activeColorGrade.vignette.toFixed(2)}) 100%)`,
                  }}
                />
              )}

              {/* Lightweight Film Grain Layer */}
              {activeColorGrade.grain > 0.01 && (
                <div
                  className="absolute inset-0 pointer-events-none mix-blend-overlay"
                  style={{
                    opacity: activeColorGrade.grain * 0.55,
                    backgroundImage:
                      'repeating-radial-gradient(circle at 17% 32%, rgba(255,255,255,0.45) 0, rgba(0,0,0,0.45) 1px, transparent 2px)',
                    backgroundSize: '3px 3px',
                  }}
                />
              )}

              {hud.showSafeZones && (
                <>
                  <div className="absolute inset-[5%] border border-dashed border-white/20" />
                  <div className="absolute inset-[10%] border border-dotted border-amber-300/25" />
                </>
              )}

              {hud.guideMode === 'thirds' && (
                <>
                  <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/15" />
                  <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/15" />
                  <div className="absolute top-1/3 left-0 right-0 h-px bg-white/15" />
                  <div className="absolute top-2/3 left-0 right-0 h-px bg-white/15" />
                </>
              )}

              {hud.guideMode === 'golden' && (
                <>
                  <div className="absolute left-[38.2%] top-0 bottom-0 w-px bg-amber-400/20" />
                  <div className="absolute left-[61.8%] top-0 bottom-0 w-px bg-amber-400/20" />
                  <div className="absolute top-[38.2%] left-0 right-0 h-px bg-amber-400/20" />
                  <div className="absolute top-[61.8%] left-0 right-0 h-px bg-amber-400/20" />
                </>
              )}

              {hud.guideMode !== 'none' && (
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                  <div className="w-4 h-px bg-white/50" />
                  <div className="h-4 w-px bg-white/50 -mt-2 ml-[7.5px]" />
                </div>
              )}

              {hud.showTelemetry && optics && (
                <div className="absolute bottom-2 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular text-zinc-200 bg-[#14161a]/88 border border-white/10 rounded px-2.5 py-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-bold" style={{ color: activeCamera.color }}>
                      CAM {activeCamera.label}
                    </span>
                    <span className="text-zinc-400">
                      {optics.sensor.brand} {optics.sensor.model}
                    </span>
                    <span className="text-white font-semibold">
                      {Math.round(activeCamera.focalLength)}mm
                      {activeCamera.anamorphic > 1 ? ` (${activeCamera.anamorphic}x)` : ''}
                    </span>
                    <span>T{activeCamera.tStop.toFixed(1)}</span>
                    <span>{activeCamera.aspectRatio}</span>
                    <span className="text-[#e07a2e]">
                      {COLOR_MODE_PRESETS[activeColorMode].shortLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-zinc-300">
                    {isSpringTransitioning && (
                      <span className="text-amber-400">GLIDE</span>
                    )}
                    <span>ISO {activeCamera.iso}</span>
                    <span>{activeCamera.shutterAngle}°</span>
                    {hud.showDoFBar && (
                      <span className="text-zinc-300">
                        DoF {optics.dof.nearM.toFixed(1)}m–
                        {optics.dof.farM !== null ? `${optics.dof.farM.toFixed(1)}m` : '∞'}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Top Bar inside 3D Monitor */}
        <div className="absolute top-2.5 left-2.5 right-2.5 z-30 flex items-center justify-between gap-2 pointer-events-none">
          <div className="flex items-center gap-0.5 rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-[#f7f8fa]/95 dark:bg-[#1f2126]/95 p-0.5 shadow-sm pointer-events-auto">
            <button
              onClick={() => setViewMode('camera')}
              className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'camera'
                  ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Eye className="w-3 h-3" />
              Viewfinder
            </button>
            <button
              onClick={() => setViewMode('orbit')}
              className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'orbit'
                  ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Orbit className="w-3 h-3" />
              3D Orbit
            </button>

            {cameras.length > 0 && (
              <div className="h-3.5 w-px bg-[#cfd4dc] dark:bg-[#2e3138] mx-0.5" />
            )}

            {cameras.map((cam) => {
              const active = activeCamera?.id === cam.id;
              return (
                <button
                  key={cam.id}
                  onClick={() => {
                    onSelectCamera(cam.id);
                    setViewMode('camera');
                  }}
                  title={`Switch to ${cam.name} (Spring Glide)`}
                  className={`flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active && viewMode === 'camera'
                      ? 'bg-zinc-200 dark:bg-[#2b2e35] text-zinc-900 dark:text-white'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                  style={active ? { color: cam.color } : undefined}
                >
                  <Camera className="w-3 h-3" />
                  {cam.label}
                </button>
              );
            })}
          </div>

          {/* Right HUD & Color Grading Controls */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            {activeCamera && (
              <div className="relative">
                <button
                  onClick={() => {
                    setShowColorMenu((s) => !s);
                    setShowHudMenu(false);
                  }}
                  className="flex items-center gap-1 rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-[#f7f8fa]/95 dark:bg-[#1f2126]/95 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#E07A2E] shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <Contrast className="w-3 h-3 text-[#C85A17] dark:text-[#E07A2E]" />
                  <span>{COLOR_MODE_PRESETS[activeColorMode].shortLabel}</span>
                </button>

                {showColorMenu && (
                  <div className="absolute right-0 mt-1.5 w-60 rounded-lg border border-[#cfd4dc] dark:border-[#2e3138] bg-[#f7f8fa] dark:bg-[#1f2126] p-2.5 shadow-xl space-y-2.5 text-[11px]">
                    <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
                      Camera Color / B&amp;W Look
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {COLOR_MODE_LIST.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => selectColorMode(m.id)}
                          className={`rounded px-2 py-1 text-[10px] text-left cursor-pointer border ${
                            activeColorMode === m.id
                              ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white border-[#C85A17] dark:border-[#E07A2E] font-semibold'
                              : 'bg-zinc-100 dark:bg-[#16171a] border-[#cfd4dc] dark:border-[#2e3138] text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {m.shortLabel}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-[#cfd4dc] dark:border-[#2e3138]">
                      <GradeSlider
                        label="Exposure"
                        value={activeColorGrade.exposure}
                        min={-1.5}
                        max={1.5}
                        step={0.05}
                        unit="EV"
                        onChange={(v) => updateActiveGrade({ exposure: v })}
                      />
                      <GradeSlider
                        label="Contrast"
                        value={activeColorGrade.contrast}
                        min={0.6}
                        max={1.6}
                        step={0.02}
                        onChange={(v) => updateActiveGrade({ contrast: v })}
                      />
                      <GradeSlider
                        label="Saturation"
                        value={activeColorGrade.saturation}
                        min={0}
                        max={1.8}
                        step={0.05}
                        onChange={(v) => updateActiveGrade({ saturation: v })}
                      />
                      <GradeSlider
                        label="Vignette"
                        value={activeColorGrade.vignette}
                        min={0}
                        max={0.8}
                        step={0.02}
                        onChange={(v) => updateActiveGrade({ vignette: v })}
                      />
                      <GradeSlider
                        label="Film Grain"
                        value={activeColorGrade.grain}
                        min={0}
                        max={0.4}
                        step={0.02}
                        onChange={(v) => updateActiveGrade({ grain: v })}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="relative">
              <button
                onClick={() => {
                  setShowHudMenu((s) => !s);
                  setShowColorMenu(false);
                }}
                className="flex items-center gap-1 rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-[#f7f8fa]/95 dark:bg-[#1f2126]/95 px-2.5 py-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#E07A2E] shadow-sm cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3 h-3" />
                Guides
              </button>

              {showHudMenu && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-lg border border-[#cfd4dc] dark:border-[#2e3138] bg-[#f7f8fa] dark:bg-[#1f2126] p-2.5 shadow-xl space-y-2 text-[11px]">
                  <div>
                    <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 mb-1 flex items-center gap-1">
                      <Grid3X3 className="w-3 h-3" /> Frame Guides
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {(['thirds', 'golden', 'crosshair', 'none'] as const).map((m) => (
                        <button
                          key={m}
                          onClick={() => onUpdateHud({ guideMode: m })}
                          className={`rounded px-2 py-1 text-[10px] capitalize cursor-pointer ${
                            hud.guideMode === m
                              ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                              : 'bg-zinc-100 dark:bg-[#16171a] text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <span className="flex items-center gap-1.5">
                      <Maximize2 className="w-3 h-3 text-zinc-400" /> Safe Zones
                    </span>
                    <input
                      type="checkbox"
                      checked={hud.showSafeZones}
                      onChange={(e) => onUpdateHud({ showSafeZones: e.target.checked })}
                      className="accent-[#E07A2E]"
                    />
                  </label>
                  <label className="flex items-center justify-between text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <span>Monitor Telemetry</span>
                    <input
                      type="checkbox"
                      checked={hud.showTelemetry}
                      onChange={(e) => onUpdateHud({ showTelemetry: e.target.checked })}
                      className="accent-[#E07A2E]"
                    />
                  </label>
                  <label className="flex items-center justify-between text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <span>DoF Readout</span>
                    <input
                      type="checkbox"
                      checked={hud.showDoFBar}
                      onChange={(e) => onUpdateHud({ showDoFBar: e.target.checked })}
                      className="accent-[#E07A2E]"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Blender-style 3D Gizmo Toolbar (visible in 3D Orbit mode) */}
        {viewMode === 'orbit' && (
          <div className="absolute bottom-2.5 left-2.5 z-30 flex flex-wrap items-center gap-0.5 rounded-md border border-[#cfd4dc] dark:border-[#2e3138] bg-[#f7f8fa]/95 dark:bg-[#1f2126]/95 p-0.5 shadow-sm">
            <button
              type="button"
              onClick={() => setGizmoMode('none')}
              className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium cursor-pointer ${
                gizmoMode === 'none'
                  ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
              title="Select only (click cameras to enter viewfinder)"
            >
              <MousePointer2 className="w-3 h-3" />
              Select
            </button>
            <button
              type="button"
              onClick={() => setGizmoMode('translate')}
              className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium cursor-pointer ${
                gizmoMode === 'translate'
                  ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
              title="Move / Grab (Shortcut: G)"
            >
              <Move className="w-3 h-3" />
              Move
            </button>
            <button
              type="button"
              onClick={() => setGizmoMode('rotate')}
              className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium cursor-pointer ${
                gizmoMode === 'rotate'
                  ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
              title="Rotate (Shortcut: E)"
            >
              <RotateCw className="w-3 h-3" />
              Rotate
            </button>
            <button
              type="button"
              onClick={() => setGizmoMode('scale')}
              className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium cursor-pointer ${
                gizmoMode === 'scale'
                  ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
              title="Scale (Shortcut: S)"
            >
              <Scaling className="w-3 h-3" />
              Scale
            </button>
            <div className="h-3.5 w-px bg-[#cfd4dc] dark:bg-[#2e3138] mx-0.5" />
            <button
              type="button"
              onClick={() => setGizmoSpace((s) => (s === 'world' ? 'local' : 'world'))}
              className="rounded px-2 py-1 text-[10px] font-mono-tabular font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              title="Toggle World / Local transform axes"
            >
              {gizmoSpace === 'world' ? 'World' : 'Local'}
            </button>
            <button
              type="button"
              onClick={() => setGizmoSnap((s) => !s)}
              className={`flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-medium cursor-pointer ${
                gizmoSnap
                  ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
              title="Snap 0.25m / 15° / 0.1x"
            >
              <Magnet className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setWireframeView((w) => !w)}
              className={`flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium cursor-pointer ${
                wireframeView
                  ? 'bg-[#C85A17] dark:bg-[#E07A2E] text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
              title="Toggle Wireframe shading (Shortcut: Z)"
            >
              <Box className="w-3 h-3" />
              Wire
            </button>
          </div>
        )}
      </div>
    );
  }
);

Viewfinder3D.displayName = 'Viewfinder3D';

function GradeSlider({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] mb-0.5">
        <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
        <span className="font-mono-tabular text-zinc-800 dark:text-zinc-200">
          {value.toFixed(2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 rounded appearance-none bg-zinc-200 dark:bg-[#16171a] accent-[#E07A2E] cursor-pointer"
      />
    </div>
  );
}

function drawExportVignette(
  c2d: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  w: number,
  h: number,
  vignette: number
) {
  if (vignette <= 0.01) return;
  const cx = dx + w / 2;
  const cy = dy + h / 2;
  const outerR = Math.hypot(w / 2, h / 2);
  const grad = c2d.createRadialGradient(cx, cy, outerR * 0.45, cx, cy, outerR);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.92, vignette).toFixed(2)})`);
  c2d.fillStyle = grad;
  c2d.fillRect(dx, dy, w, h);
}
