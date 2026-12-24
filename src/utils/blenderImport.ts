import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

export type BlenderModelExt = 'glb' | 'gltf' | 'obj' | 'stl';

export interface StoredBlenderModel {
  id: string;
  name: string;
  ext: BlenderModelExt;
  buffer: ArrayBuffer;
  savedAt: number;
}

export interface ParsedBlenderModelResult {
  group: THREE.Group;
  triangles: number;
  dims: { w: number; h: number; d: number };
}

export const MAX_BLENDER_BYTES = 25 * 1024 * 1024; // 25 MB safety limit
const ALLOWED_EXTS = new Set<BlenderModelExt>(['glb', 'gltf', 'obj', 'stl']);

const DB_NAME = 'sraonex_blender_models_v1';
const DB_VERSION = 1;
const STORE_NAME = 'models';

const memoryCache = new Map<string, StoredBlenderModel>();

function openModelDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function detectBlenderExt(fileName: string): BlenderModelExt | null {
  const parts = fileName.toLowerCase().split('.');
  if (parts.length < 2) return null;
  const ext = parts[parts.length - 1] as BlenderModelExt;
  return ALLOWED_EXTS.has(ext) ? ext : null;
}

export function sanitizeModelDisplayName(fileName: string): string {
  const withoutExt = fileName.replace(/\.(glb|gltf|obj|stl)$/i, '');
  const clean = withoutExt.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  return clean.slice(0, 60) || 'Blender Model';
}

export async function saveImportedModel(model: StoredBlenderModel): Promise<void> {
  memoryCache.set(model.id, model);
  const db = await openModelDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(model);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadImportedModel(id: string): Promise<StoredBlenderModel | null> {
  const cached = memoryCache.get(id);
  if (cached) return cached;
  const db = await openModelDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => {
        const val = req.result as StoredBlenderModel | undefined;
        db.close();
        if (val && val.buffer) {
          memoryCache.set(id, val);
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteImportedModel(id: string): Promise<void> {
  memoryCache.delete(id);
  const db = await openModelDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

function createSafeLoadingManager(): THREE.LoadingManager {
  const manager = new THREE.LoadingManager();
  // Block any external HTTP(S)/file URLs referenced inside .gltf files (only embedded data:/blob: allowed)
  manager.setURLModifier((url) => {
    if (!url || url.startsWith('data:') || url.startsWith('blob:')) {
      return url;
    }
    return '';
  });
  return manager;
}

function normalizeAndMeasureGroup(rawRoot: THREE.Object3D): ParsedBlenderModelResult {
  const wrapper = new THREE.Group();
  wrapper.add(rawRoot);
  wrapper.updateMatrixWorld(true);

  let triangles = 0;
  const meshes: THREE.Mesh[] = [];
  rawRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      meshes.push(obj);
      obj.userData.ownGeo = true;
      const geo = obj.geometry;
      if (geo.index) {
        triangles += Math.round(geo.index.count / 3);
      } else if (geo.attributes.position) {
        triangles += Math.round(geo.attributes.position.count / 3);
      }
      if (!geo.attributes.normal) {
        geo.computeVertexNormals();
      }

      const hasVertexColors = Boolean(geo.attributes.color);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
          // Ensure color/emissive maps decode in sRGB so Blender colors are not washed out
          if (m.map && m.map.colorSpace === THREE.NoColorSpace) {
            m.map.colorSpace = THREE.SRGBColorSpace;
            m.map.needsUpdate = true;
          }
          if (m.emissiveMap && m.emissiveMap.colorSpace === THREE.NoColorSpace) {
            m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
            m.emissiveMap.needsUpdate = true;
          }
          // Enable vertex colors automatically for Blender Color Attributes / Vertex Paint
          if (hasVertexColors && !m.vertexColors) {
            m.vertexColors = true;
            m.needsUpdate = true;
          }
        }
      }
    }
  });

  // High-poly safety: keep shadow casting enabled for normal props, disable on very dense sculpts to prevent lag
  const allowShadows = triangles <= 120000;
  for (const mesh of meshes) {
    mesh.castShadow = allowShadows;
    mesh.receiveShadow = true;
  }

  const box = new THREE.Box3().setFromObject(rawRoot);
  if (!box.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    let normScale = 1.0;
    if (maxDim > 12) {
      normScale = 6 / maxDim;
    } else if (maxDim < 0.15) {
      normScale = 1.0 / maxDim;
    }

    rawRoot.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
    rawRoot.scale.multiplyScalar(normScale);
    if (normScale !== 1.0) {
      rawRoot.position.multiplyScalar(normScale);
    }
    wrapper.updateMatrixWorld(true);
  }

  const finalBox = new THREE.Box3().setFromObject(wrapper);
  const finalSize = new THREE.Vector3(1, 1, 1);
  if (!finalBox.isEmpty()) {
    finalBox.getSize(finalSize);
  }

  return {
    group: wrapper,
    triangles,
    dims: {
      w: Number(Math.max(0.01, finalSize.x).toFixed(2)),
      h: Number(Math.max(0.01, finalSize.y).toFixed(2)),
      d: Number(Math.max(0.01, finalSize.z).toFixed(2)),
    },
  };
}

function sniffImageMimeType(bytes: Uint8Array, declared?: string): string {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70 &&
    bytes[8] === 0x61 &&
    bytes[9] === 0x76 &&
    bytes[10] === 0x69 &&
    bytes[11] === 0x66
  ) {
    return 'image/avif';
  }
  return declared && declared.startsWith('image/') ? declared : 'image/png';
}

function bytesToBase64DataUrl(bytes: Uint8Array, mimeType: string): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return `data:${mimeType};base64,${btoa(binary)}`;
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode failed'));
    img.src = url;
  });
}

async function decodeEmbeddedBufferToTexture(
  buffer: ArrayBuffer,
  declaredMime?: string
): Promise<THREE.Texture> {
  const bytes = new Uint8Array(buffer);
  const mimeType = sniffImageMimeType(bytes, declaredMime);
  let img: HTMLImageElement;
  try {
    // Decode via data: URI first — avoids fetch('blob:...'), ImageBitmapLoader quirks,
    // and cross-origin/CSP restrictions in sandboxed Electron desktop builds.
    const dataUrl = bytesToBase64DataUrl(bytes, mimeType);
    img = await loadImageElement(dataUrl);
  } catch {
    // Fallback to object URL if data URI decoding fails (e.g. very large embedded texture).
    const blob = new Blob([bytes], { type: mimeType });
    const objectUrl = URL.createObjectURL(blob);
    try {
      img = await loadImageElement(objectUrl);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  const texture = new THREE.Texture(img);
  texture.needsUpdate = true;
  texture.userData.mimeType = mimeType;
  return texture;
}

interface GLTFParserLike {
  json: {
    images?: Array<{
      bufferView?: number;
      uri?: string;
      mimeType?: string;
      extras?: Record<string, unknown>;
    }>;
  };
  sourceCache: Record<number, Promise<THREE.Texture>>;
  textureLoader: THREE.Loader;
  getDependency: (type: string, index: number) => Promise<ArrayBuffer>;
  loadImageSource: (sourceIndex: number, loader: unknown) => Promise<THREE.Texture>;
}

function installSafeEmbeddedTexturePlugin(loader: GLTFLoader, manager: THREE.LoadingManager) {
  const htmlTextureLoader = new THREE.TextureLoader(manager);
  loader.register((rawParser) => {
    const parser = rawParser as unknown as GLTFParserLike;
    // Always use HTMLImageElement-backed TextureLoader instead of ImageBitmapLoader.
    parser.textureLoader = htmlTextureLoader;
    const origLoadImageSource = parser.loadImageSource.bind(parser);

    parser.loadImageSource = (sourceIndex: number, texLoader: unknown): Promise<THREE.Texture> => {
      if (parser.sourceCache[sourceIndex] !== undefined) {
        return parser.sourceCache[sourceIndex].then((tex) => tex.clone());
      }

      const sourceDef = parser.json.images?.[sourceIndex];
      if (!sourceDef) {
        return origLoadImageSource(sourceIndex, texLoader);
      }

      let pending: Promise<THREE.Texture>;
      if (sourceDef.bufferView !== undefined) {
        pending = parser
          .getDependency('bufferView', sourceDef.bufferView)
          .then((bufferView) => decodeEmbeddedBufferToTexture(bufferView, sourceDef.mimeType));
      } else if (typeof sourceDef.uri === 'string' && sourceDef.uri.startsWith('data:')) {
        pending = loadImageElement(sourceDef.uri).then((img) => {
          const texture = new THREE.Texture(img);
          texture.needsUpdate = true;
          const mimeMatch = sourceDef.uri?.match(/^data:([^;,]+)/);
          texture.userData.mimeType = sourceDef.mimeType || mimeMatch?.[1] || 'image/png';
          return texture;
        });
      } else {
        return origLoadImageSource(sourceIndex, texLoader);
      }

      const promise = pending
        .then((texture) => {
          if (sourceDef.extras && typeof sourceDef.extras === 'object') {
            Object.assign(texture.userData, sourceDef.extras);
          }
          return texture;
        })
        .catch((err) => {
          console.warn('[Sraonex GLB] Failed to decode texture', sourceIndex, err);
          throw err;
        });

      parser.sourceCache[sourceIndex] = promise;
      return promise;
    };

    return { name: 'sraonex-embedded-texture-loader' };
  });
}

export async function parseBlenderModelToGroup(
  buffer: ArrayBuffer,
  ext: BlenderModelExt,
  defaultColor = '#cbd5e1'
): Promise<ParsedBlenderModelResult> {
  if (buffer.byteLength === 0) {
    throw new Error('The selected 3D file is empty.');
  }
  if (buffer.byteLength > MAX_BLENDER_BYTES) {
    throw new Error('3D file is larger than the 25 MB safety limit. Export a lighter mesh from Blender.');
  }

  const manager = createSafeLoadingManager();

  if (ext === 'glb' || ext === 'gltf') {
    const loader = new GLTFLoader(manager);
    installSafeEmbeddedTexturePlugin(loader, manager);
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      try {
        loader.parse(
          buffer.slice(0),
          '',
          (parsed) => resolve(parsed),
          (err) => reject(err instanceof Error ? err : new Error('Could not parse glTF/GLB file.'))
        );
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Could not parse glTF/GLB file.'));
      }
    });
    return normalizeAndMeasureGroup(gltf.scene);
  }

  if (ext === 'obj') {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
    const loader = new OBJLoader(manager);
    const objGroup = loader.parse(text);
    const fallbackMat = new THREE.MeshStandardMaterial({
      color: defaultColor,
      roughness: 0.65,
      metalness: 0.08,
    });
    objGroup.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const hasExistingMat =
          child.material instanceof THREE.Material &&
          ((child.material as THREE.MeshStandardMaterial).map ||
            (child.material as THREE.MeshPhongMaterial).map);
        if (!hasExistingMat) {
          child.material = fallbackMat.clone();
        }
      }
    });
    fallbackMat.dispose();
    return normalizeAndMeasureGroup(objGroup);
  }

  if (ext === 'stl') {
    const loader = new STLLoader(manager);
    const geometry = loader.parse(buffer.slice(0));
    // Blender STL is Z-up by default; rotate -90 deg around X so it stands upright in Y-up scene
    geometry.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: defaultColor,
      roughness: 0.62,
      metalness: 0.12,
    });
    const mesh = new THREE.Mesh(geometry, mat);
    return normalizeAndMeasureGroup(mesh);
  }

  throw new Error('Unsupported format. Export from Blender as .glb, .gltf, .obj, or .stl.');
}

export async function importBlenderFile(file: File): Promise<{
  id: string;
  name: string;
  ext: BlenderModelExt;
  triangles: number;
  dims: { w: number; h: number; d: number };
}> {
  const ext = detectBlenderExt(file.name);
  if (!ext) {
    throw new Error('Unsupported file type. Use .glb, .gltf, .obj, or .stl exported from Blender.');
  }
  if (file.size > MAX_BLENDER_BYTES) {
    throw new Error('File exceeds the 25 MB limit. Try decimating or exporting without large textures.');
  }
  const buffer = await file.arrayBuffer();
  const name = sanitizeModelDisplayName(file.name);
  // Validate by parsing before persisting
  const parsed = await parseBlenderModelToGroup(buffer, ext);
  const id = `bm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  // Clean up test parse GPU resources immediately (including textures)
  parsed.group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (!m) return;
        const rec = m as unknown as Record<string, unknown>;
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap']) {
          const tex = rec[key];
          if (tex instanceof THREE.Texture) tex.dispose();
        }
        m.dispose();
      });
    }
  });

  await saveImportedModel({
    id,
    name,
    ext,
    buffer,
    savedAt: Date.now(),
  });

  return {
    id,
    name,
    ext,
    triangles: parsed.triangles,
    dims: parsed.dims,
  };
}
