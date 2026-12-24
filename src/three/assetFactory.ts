import * as THREE from 'three';
import {
  ActorElement,
  CameraElement,
  FloorMaterial,
  LightElement,
  PropElement,
  RoadSegment,
  SceneElement,
  WallSegment,
} from '../types/previs';
import { kelvinToHex } from '../data/cameraDatabase';

export class StudioAssetPool {
  readonly boxGeo = new THREE.BoxGeometry(1, 1, 1);
  readonly cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  readonly cylLowGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  readonly sphereGeo = new THREE.SphereGeometry(0.5, 14, 12);
  readonly coneGeo = new THREE.ConeGeometry(0.5, 1, 12);
  readonly planeGeo = new THREE.PlaneGeometry(1, 1);
  readonly torusGeo = new THREE.TorusGeometry(0.5, 0.14, 8, 16);
  readonly capsuleGeo = new THREE.CapsuleGeometry(0.32, 0.65, 8, 16);
  readonly ringGeo = new THREE.RingGeometry(0.28, 0.52, 32);
  readonly hemiGeo = new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);

  readonly contactShadowTex: THREE.CanvasTexture;
  readonly wallPlasterTex: THREE.CanvasTexture;
  private readonly matCache = new Map<string, THREE.Material>();
  private readonly floorTexCache = new Map<FloorMaterial, THREE.CanvasTexture>();
  private readonly woodTexCache = new Map<string, THREE.CanvasTexture>();
  private readonly maxAnisotropy: number;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;
    this.contactShadowTex = createContactShadowTexture();
    this.wallPlasterTex = createWallPlasterTexture(maxAnisotropy);
  }

  getMat(
    color: string,
    roughness = 0.72,
    metalness = 0.06,
    opacity = 1,
    woodHex?: string
  ): THREE.MeshStandardMaterial {
    const key = `${color}|${roughness.toFixed(2)}|${metalness.toFixed(2)}|${opacity.toFixed(2)}|${woodHex ?? ''}`;
    let m = this.matCache.get(key) as THREE.MeshStandardMaterial | undefined;
    if (!m) {
      const map = woodHex ? this.getWoodTexture(woodHex) : undefined;
      m = new THREE.MeshStandardMaterial({
        color: woodHex ? '#ffffff' : color,
        map,
        roughness,
        metalness,
        transparent: opacity < 1,
        opacity,
      });
      m.userData.shared = true;
      this.matCache.set(key, m);
    }
    return m;
  }

  getBasicMat(color: string, opacity = 1, withContactShadow = false): THREE.MeshBasicMaterial {
    const key = `basic|${color}|${opacity.toFixed(2)}|${withContactShadow ? 'cs' : ''}`;
    let m = this.matCache.get(key) as THREE.MeshBasicMaterial | undefined;
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        color,
        map: withContactShadow ? this.contactShadowTex : undefined,
        transparent: withContactShadow || opacity < 1,
        depthWrite: !withContactShadow && opacity >= 1,
        opacity,
      });
      m.userData.shared = true;
      this.matCache.set(key, m);
    }
    return m;
  }

  getWallMat(color: string): THREE.MeshStandardMaterial {
    const key = `wall|${color}`;
    let m = this.matCache.get(key) as THREE.MeshStandardMaterial | undefined;
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        map: this.wallPlasterTex,
        roughness: 0.86,
      });
      m.userData.shared = true;
      this.matCache.set(key, m);
    }
    return m;
  }

  getFloorTexture(material: FloorMaterial): THREE.CanvasTexture {
    let tex = this.floorTexCache.get(material);
    if (!tex) {
      tex = createFloorTexture(material, this.maxAnisotropy);
      this.floorTexCache.set(material, tex);
    }
    return tex;
  }

  private getWoodTexture(baseHex: string): THREE.CanvasTexture {
    let tex = this.woodTexCache.get(baseHex);
    if (!tex) {
      tex = createWoodGrainTexture(baseHex);
      this.woodTexCache.set(baseHex, tex);
    }
    return tex;
  }

  box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const m = new THREE.Mesh(this.boxGeo, mat);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    return m;
  }

  cyl(rt: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, low = false): THREE.Mesh {
    const m = new THREE.Mesh(low ? this.cylLowGeo : this.cylGeo, mat);
    m.scale.set(rt * 2, h, rt * 2);
    m.position.set(x, y, z);
    return m;
  }

  sphere(rx: number, ry: number, rz: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const m = new THREE.Mesh(this.sphereGeo, mat);
    m.scale.set(rx * 2, ry * 2, rz * 2);
    m.position.set(x, y, z);
    return m;
  }

  cone(r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const m = new THREE.Mesh(this.coneGeo, mat);
    m.scale.set(r * 2, h, r * 2);
    m.position.set(x, y, z);
    return m;
  }

  addShadowBlob(group: THREE.Group, w: number, d: number) {
    const mat = this.getBasicMat('#ffffff', 0.72, true);
    const p = new THREE.Mesh(this.planeGeo, mat);
    p.scale.set(w, d, 1);
    p.rotation.x = -Math.PI / 2;
    p.position.y = 0.015;
    p.userData.noShadowCast = true;
    group.add(p);
  }

  dispose() {
    this.boxGeo.dispose();
    this.cylGeo.dispose();
    this.cylLowGeo.dispose();
    this.sphereGeo.dispose();
    this.coneGeo.dispose();
    this.planeGeo.dispose();
    this.torusGeo.dispose();
    this.capsuleGeo.dispose();
    this.ringGeo.dispose();
    this.hemiGeo.dispose();
    this.contactShadowTex.dispose();
    this.wallPlasterTex.dispose();
    this.matCache.forEach((m) => m.dispose());
    this.matCache.clear();
    this.floorTexCache.forEach((t) => t.dispose());
    this.floorTexCache.clear();
    this.woodTexCache.forEach((t) => t.dispose());
    this.woodTexCache.clear();
  }
}

export function getElementGeometrySignature(el: SceneElement): string {
  if (el.kind === 'actor') {
    return `actor|${el.pose}|${el.gender ?? 'man'}|${el.build ?? 'average'}|${el.hairStyle ?? 'short'}|${el.hairColor ?? ''}|${el.shirtColor}|${el.pantsColor ?? ''}|${el.skinTone}|${el.height.toFixed(2)}|${(el.headScale ?? 1).toFixed(2)}|${(el.shoulderScale ?? 1).toFixed(2)}`;
  }
  if (el.kind === 'camera') {
    return `cam|${el.color}|${el.rigType}|${el.y.toFixed(2)}`;
  }
  if (el.kind === 'light') {
    return `light|${el.fixtureType}|${Math.round(el.colorTemp / 100)}|${el.y.toFixed(2)}`;
  }
  return `prop|${el.propType}|${el.customMeshId ?? ''}|${el.color}|${(el.metalness ?? -1).toFixed(2)}|${(el.roughness ?? -1).toFixed(2)}|${(el.opacity ?? 1).toFixed(2)}|${el.wireframe ? 1 : 0}`;
}

export function getWallSignature(w: WallSegment): string {
  return `${w.x1.toFixed(3)},${w.z1.toFixed(3)}-${w.x2.toFixed(3)},${w.z2.toFixed(3)}|${w.height}|${w.thickness}|${w.wallType}|${w.color}`;
}

export function getRoadSignature(r: RoadSegment): string {
  return `${r.x1.toFixed(3)},${r.z1.toFixed(3)}-${r.x2.toFixed(3)},${r.z2.toFixed(3)}|${r.width}|${r.hasCrosswalk ? 1 : 0}`;
}

export function updateElementTransformInPlace(group: THREE.Group, el: SceneElement) {
  if (el.kind === 'camera') {
    group.position.set(el.x, 0, el.z);
    group.rotation.y = (-el.rotation * Math.PI) / 180;
    const head = group.userData.rigHead as THREE.Group | undefined;
    if (head) {
      head.rotation.set((el.tilt * Math.PI) / 180, 0, (el.roll * Math.PI) / 180);
    }
    return;
  }

  if (el.kind === 'light') {
    group.position.set(el.x, 0, el.z);
    group.rotation.y = (-el.rotation * Math.PI) / 180;
    const head = group.userData.lightHead as THREE.Group | undefined;
    if (head) {
      head.rotation.x = (el.tilt * Math.PI) / 180;
    }
    const spot = group.userData.spotLight as THREE.SpotLight | undefined;
    if (spot) {
      spot.intensity = el.intensity * 20;
      spot.angle = THREE.MathUtils.degToRad(Math.min(85, el.beamAngle * 0.65));
      spot.color.set(kelvinToHex(el.colorTemp));
    }
    return;
  }

  group.position.set(el.x, el.y, el.z);
  if (el.kind === 'prop') {
    group.rotation.set(
      THREE.MathUtils.degToRad(el.rotX ?? 0),
      (-el.rotation * Math.PI) / 180,
      THREE.MathUtils.degToRad(el.rotZ ?? 0),
      'YXZ'
    );
    const sx = el.scale * (el.scaleX ?? 1);
    const sy = el.scale * (el.scaleY ?? 1);
    const sz = el.scale * (el.scaleZ ?? 1);
    group.scale.set(sx, sy, sz);
  } else {
    group.rotation.set(0, (-el.rotation * Math.PI) / 180, 0);
    group.scale.set(el.scaleX ?? 1, el.scaleY ?? 1, el.scaleZ ?? 1);
  }
}

export function animateElementPoseAtTime(
  group: THREE.Group,
  el: SceneElement,
  time: number
) {
  if (el.kind === 'actor') {
    const parts = group.userData.actorParts as
      | {
          leftLeg?: THREE.Group;
          rightLeg?: THREE.Group;
          leftArm?: THREE.Group;
          rightArm?: THREE.Group;
          leftForearm?: THREE.Group;
          rightForearm?: THREE.Group;
          head?: THREE.Group;
        }
      | undefined;
    if (!parts) return;

    if (el.pose === 'walking') {
      const cycle = Math.sin(time * 5.2);
      if (parts.leftLeg) parts.leftLeg.rotation.x = cycle * 0.42;
      if (parts.rightLeg) parts.rightLeg.rotation.x = -cycle * 0.42;
      if (parts.leftArm) parts.leftArm.rotation.x = -cycle * 0.36;
      if (parts.rightArm) parts.rightArm.rotation.x = cycle * 0.36;
      if (parts.rightForearm) parts.rightForearm.rotation.x = -0.2;
      if (parts.leftForearm) parts.leftForearm.rotation.x = -0.2;
      if (parts.head) parts.head.rotation.set(0, Math.sin(time * 2.6) * 0.05, 0);
      group.position.y = el.y + Math.abs(Math.cos(time * 5.2)) * 0.032;
    } else if (el.pose === 'running') {
      const cycle = Math.sin(time * 9.5);
      if (parts.leftLeg) parts.leftLeg.rotation.x = cycle * 0.68;
      if (parts.rightLeg) parts.rightLeg.rotation.x = -cycle * 0.68;
      if (parts.leftArm) parts.leftArm.rotation.x = -cycle * 0.62;
      if (parts.rightArm) parts.rightArm.rotation.x = cycle * 0.62;
      if (parts.leftForearm) parts.leftForearm.rotation.x = -1.05;
      if (parts.rightForearm) parts.rightForearm.rotation.x = -1.05;
      if (parts.head) parts.head.rotation.set(-0.08, 0, 0);
      group.position.y = el.y + Math.abs(Math.cos(time * 9.5)) * 0.075;
    } else if (el.pose === 'waving') {
      if (parts.rightArm) {
        parts.rightArm.rotation.x = -0.22;
        parts.rightArm.rotation.z = 2.45 + Math.sin(time * 7.5) * 0.24;
      }
      if (parts.rightForearm) {
        parts.rightForearm.rotation.x = -0.15;
        parts.rightForearm.rotation.z = Math.sin(time * 7.5 + 0.4) * 0.35;
      }
      if (parts.leftArm) {
        parts.leftArm.rotation.x = 0;
        parts.leftArm.rotation.z = -0.1;
      }
      if (parts.head) {
        parts.head.rotation.set(-0.04, Math.sin(time * 2.2) * 0.12, Math.sin(time * 3.8) * 0.05);
      }
      group.position.y = el.y;
    } else if (el.pose === 'talking') {
      if (parts.leftArm) {
        parts.leftArm.rotation.x = -0.58 + Math.sin(time * 4.2) * 0.18;
        parts.leftArm.rotation.z = -0.16;
      }
      if (parts.rightArm) {
        parts.rightArm.rotation.x = -0.68 + Math.cos(time * 3.7) * 0.22;
        parts.rightArm.rotation.z = 0.18;
      }
      if (parts.leftForearm) parts.leftForearm.rotation.x = -0.75 + Math.sin(time * 5.0) * 0.18;
      if (parts.rightForearm) parts.rightForearm.rotation.x = -0.8 + Math.cos(time * 4.6) * 0.2;
      if (parts.head) {
        parts.head.rotation.set(Math.sin(time * 3.1) * 0.08, Math.sin(time * 1.9) * 0.14, 0);
      }
      group.position.y = el.y;
    } else {
      group.position.y = el.y;
      if (parts.head) {
        parts.head.rotation.set(Math.sin(time * 1.4) * 0.02, 0, 0);
      }
    }
    return;
  }

  if (el.kind === 'camera') {
    const wheels = group.userData.dollyWheels as THREE.Object3D[] | undefined;
    if (wheels && wheels.length > 0) {
      // Spin dolly wheels proportionally to horizontal travel distance from origin
      const travel = el.x * 2.2 + el.z * 2.2;
      wheels.forEach((w) => {
        w.rotation.x = -travel / 0.11;
      });
    }
    const rotors = group.userData.droneRotors as THREE.Object3D[] | undefined;
    const head = group.userData.rigHead as THREE.Group | undefined;
    if (rotors && rotors.length > 0) {
      rotors.forEach((r, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        r.rotation.y = time * 26 * dir;
      });
      if (head) {
        head.position.y = el.y + Math.sin(time * 3.4) * 0.045;
      }
    }
  }
}

const DISPOSABLE_TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
] as const;

export function disposeDynamicObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      if (child.geometry && !child.geometry.userData?.shared && child.userData?.ownGeo) {
        child.geometry.dispose();
      }
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (m && !m.userData?.shared) {
          const rec = m as unknown as Record<string, unknown>;
          for (const key of DISPOSABLE_TEXTURE_KEYS) {
            const tex = rec[key];
            if (tex instanceof THREE.Texture && !tex.userData?.shared) {
              tex.dispose();
            }
          }
          m.dispose();
        }
      });
    }
  });
}

function finalizeGroupShadows(g: THREE.Group) {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && !o.userData?.noShadowCast) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

// ============================================================
// ACTOR BUILDER (Articulated Multi-Build Man / Woman / Child)
// ============================================================
export function buildActorGroup(actor: ActorElement, pool: StudioAssetPool): THREE.Group {
  const g = new THREE.Group();
  const gender = actor.gender ?? 'man';
  const build = actor.build ?? 'average';
  const hairStyle = actor.hairStyle ?? (gender === 'woman' ? 'long' : 'short');
  const hairColor = actor.hairColor ?? '#241a14';
  const pantsColor = actor.pantsColor ?? '#1e293b';

  const baseHeight = gender === 'child' ? Math.min(actor.height, 1.48) : actor.height;
  const s = baseHeight / 1.75;

  const bw = build === 'slim' ? 0.86 : build === 'athletic' ? 1.06 : build === 'heavy' ? 1.24 : 1.0;
  const bd = build === 'slim' ? 0.86 : build === 'athletic' ? 1.02 : build === 'heavy' ? 1.28 : 1.0;
  const shScale =
    (gender === 'woman' ? 0.88 * bw : gender === 'child' ? 0.82 * bw : 1.06 * bw) *
    (actor.shoulderScale ?? 1.0);
  const wScale = gender === 'woman' ? 0.78 * bw : build === 'heavy' ? 1.26 : 0.94 * bw;
  const hScale = gender === 'woman' ? 1.06 * bw : 0.96 * bw;
  const headScale =
    (gender === 'child' ? 1.14 : gender === 'woman' ? 0.95 : 1.0) * (actor.headScale ?? 1.0);

  pool.addShadowBlob(g, 0.88 * bw, 0.88 * bw);

  const skinMat = pool.getMat(actor.skinTone, 0.56, 0.02);
  const shirtMat = pool.getMat(actor.shirtColor, 0.82, 0.02);
  const collarMat = pool.getMat('#f1f5f9', 0.7, 0.02);
  const pantsMat = pool.getMat(pantsColor, 0.86, 0.02);
  const shoeMat = pool.getMat('#18181b', 0.4, 0.12);
  const soleMat = pool.getMat('#e4e4e7', 0.75, 0.02);
  const hairMat = pool.getMat(hairColor, 0.62, 0.04);
  const eyeWhiteMat = pool.getMat('#f8fafc', 0.25, 0.02);
  const irisMat = pool.getMat('#1e293b', 0.2, 0.05);

  const isSitting = actor.pose === 'sitting';
  const hipY = isSitting ? 0.48 * s : 0.89 * s;

  const pelvis = pool.cyl(0.14 * hScale * s, 0.15 * s, pantsMat, 0, hipY - 0.04 * s, 0);
  pelvis.scale.z *= 0.76 * bd;
  g.add(pelvis);

  const actorParts: {
    leftLeg?: THREE.Group;
    rightLeg?: THREE.Group;
    leftArm?: THREE.Group;
    rightArm?: THREE.Group;
    leftForearm?: THREE.Group;
    rightForearm?: THREE.Group;
    head?: THREE.Group;
  } = {};

  const addLeg = (side: -1 | 1, stride: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.105 * hScale * s, hipY - 0.06 * s, 0);
    legGroup.rotation.x = isSitting ? Math.PI / 2 : stride;

    const thigh = pool.cyl(0.072 * bw * s, 0.42 * s, pantsMat, 0, -0.21 * s, 0);
    legGroup.add(thigh);

    const shinGroup = new THREE.Group();
    shinGroup.position.set(0, -0.42 * s, 0);
    if (isSitting) shinGroup.rotation.x = -Math.PI / 2;
    else if (stride > 0.05) shinGroup.rotation.x = -0.18;

    const knee = pool.sphere(0.064 * bw * s, 0.064 * bw * s, 0.064 * bw * s, pantsMat);
    const calf = pool.cyl(0.056 * bw * s, 0.41 * s, pantsMat, 0, -0.205 * s, 0);
    const shoeUpper = pool.box(0.095 * s, 0.062 * s, 0.23 * s, shoeMat, 0, -0.415 * s, -0.045 * s);
    const shoeToe = pool.sphere(0.046 * s, 0.03 * s, 0.055 * s, shoeMat, 0, -0.422 * s, -0.145 * s);
    const shoeSole = pool.box(0.098 * s, 0.018 * s, 0.24 * s, soleMat, 0, -0.448 * s, -0.045 * s);

    shinGroup.add(knee, calf, shoeUpper, shoeToe, shoeSole);
    legGroup.add(shinGroup);
    g.add(legGroup);
    if (side === -1) actorParts.leftLeg = legGroup;
    else actorParts.rightLeg = legGroup;
  };

  addLeg(-1, actor.pose === 'walking' ? 0.26 : actor.pose === 'running' ? 0.45 : 0);
  addLeg(1, actor.pose === 'walking' ? -0.26 : actor.pose === 'running' ? -0.45 : 0);

  const lowerTorso = pool.cyl(0.15 * wScale * s, 0.26 * s, shirtMat, 0, hipY + 0.14 * s, 0);
  lowerTorso.scale.z *= 0.74 * bd;
  const upperTorso = pool.cyl(0.18 * shScale * s, 0.28 * s, shirtMat, 0, hipY + 0.39 * s, 0);
  upperTorso.scale.z *= 0.78 * bd;
  g.add(lowerTorso, upperTorso);

  if (gender === 'woman') {
    const bust = pool.sphere(
      0.152 * bw * s,
      0.092 * bw * s,
      0.105 * bw * s,
      shirtMat,
      0,
      hipY + 0.365 * s,
      -0.065 * bd * s
    );
    g.add(bust);
  }

  const collar = new THREE.Mesh(pool.torusGeo, collarMat);
  collar.scale.setScalar(0.145 * s);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, hipY + 0.525 * s, 0);
  g.add(collar);

  const neck = pool.cyl(0.052 * s * headScale, 0.11 * s, skinMat, 0, hipY + 0.575 * s, 0, true);
  g.add(neck);

  const addArm = (side: -1 | 1, pointing: boolean) => {
    const armRoot = new THREE.Group();
    armRoot.position.set(side * (0.205 * shScale + 0.025) * s, hipY + 0.49 * s, 0);

    if (pointing) armRoot.rotation.x = -Math.PI / 2.15;
    else if (actor.pose === 'waving' && side === 1) {
      armRoot.rotation.x = -0.22;
      armRoot.rotation.z = 2.45;
    } else if (actor.pose === 'talking') {
      armRoot.rotation.x = -0.62;
      armRoot.rotation.z = side * 0.16;
    } else if (actor.pose === 'walking' || actor.pose === 'running') {
      armRoot.rotation.x = side * (actor.pose === 'running' ? 0.48 : 0.22);
      armRoot.rotation.z = side * 0.06;
    } else if (isSitting) {
      armRoot.rotation.x = -0.38;
      armRoot.rotation.z = side * 0.08;
    } else {
      armRoot.rotation.z = side * 0.08;
    }

    const shoulder = pool.sphere(0.054 * bw * s, 0.054 * bw * s, 0.054 * bw * s, shirtMat);
    const upperArm = pool.cyl(0.044 * bw * s, 0.26 * s, shirtMat, 0, -0.13 * s, 0, true);
    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(0, -0.26 * s, 0);
    if (actor.pose === 'running') forearmGroup.rotation.x = -1.05;
    else if (actor.pose === 'talking') forearmGroup.rotation.x = -0.78;
    else if (!pointing && !(actor.pose === 'waving' && side === 1)) {
      forearmGroup.rotation.x = isSitting ? -0.65 : -0.15;
    }
    const forearm = pool.cyl(0.036 * bw * s, 0.24 * s, skinMat, 0, -0.12 * s, 0, true);
    const hand = pool.box(0.036 * s, 0.085 * s, 0.055 * s, skinMat, 0, -0.265 * s, -0.01 * s);
    forearmGroup.add(forearm, hand);
    armRoot.add(shoulder, upperArm, forearmGroup);
    g.add(armRoot);
    if (side === -1) {
      actorParts.leftArm = armRoot;
      actorParts.leftForearm = forearmGroup;
    } else {
      actorParts.rightArm = armRoot;
      actorParts.rightForearm = forearmGroup;
    }
  };

  addArm(-1, false);
  addArm(1, actor.pose === 'pointing');

  const headGroup = new THREE.Group();
  headGroup.position.set(0, hipY + 0.695 * s, 0);
  headGroup.scale.setScalar(headScale);
  actorParts.head = headGroup;

  const cranium = pool.sphere(0.103 * s, 0.125 * s, 0.112 * s, skinMat);
  const chin = pool.sphere(0.062 * s, 0.058 * s, 0.061 * s, skinMat, 0, -0.062 * s, -0.032 * s);
  const nose = pool.cone(0.016 * s, 0.045 * s, skinMat, 0, -0.01 * s, -0.112 * s);
  nose.rotation.x = -Math.PI / 2.2;

  for (const side of [-1, 1] as const) {
    const eyeW = pool.sphere(0.014 * s, 0.014 * s, 0.014 * s, eyeWhiteMat, side * 0.036 * s, 0.016 * s, -0.095 * s);
    const iris = pool.sphere(0.008 * s, 0.008 * s, 0.008 * s, irisMat, side * 0.036 * s, 0.016 * s, -0.104 * s);
    const brow = pool.box(0.028 * s, 0.007 * s, 0.01 * s, hairMat, side * 0.036 * s, 0.035 * s, -0.102 * s);
    const ear = pool.sphere(0.01 * s, 0.024 * s, 0.015 * s, skinMat, side * 0.102 * s, -0.005 * s, 0.005 * s);
    headGroup.add(eyeW, iris, brow, ear);
  }
  headGroup.add(cranium, chin, nose);

  if (hairStyle !== 'bald') {
    const hairCap = new THREE.Mesh(pool.hemiGeo, hairMat);
    hairCap.scale.set(0.22 * s, 0.255 * s, 0.24 * s);
    hairCap.position.set(0, 0.012 * s, 0.008 * s);
    headGroup.add(hairCap);

    if (hairStyle === 'long') {
      const back = pool.box(0.21 * s, 0.34 * s, 0.1 * s, hairMat, 0, -0.11 * s, 0.075 * s);
      headGroup.add(back);
    } else if (hairStyle === 'bob') {
      const bob = pool.box(0.215 * s, 0.19 * s, 0.11 * s, hairMat, 0, -0.045 * s, 0.07 * s);
      headGroup.add(bob);
    } else if (hairStyle === 'ponytail') {
      const bun = pool.sphere(0.042 * s, 0.042 * s, 0.042 * s, hairMat, 0, 0.02 * s, 0.115 * s);
      const tail = pool.cone(0.045 * s, 0.24 * s, hairMat, 0, -0.08 * s, 0.14 * s);
      tail.rotation.x = Math.PI + 0.25;
      headGroup.add(bun, tail);
    }
  }

  g.add(headGroup);
  g.userData.actorParts = actorParts;
  finalizeGroupShadows(g);
  updateElementTransformInPlace(g, actor);
  return g;
}

// ============================================================
// CAMERA RIG BUILDER (Clickable 3D Camera Marker!)
// ============================================================
export function buildCameraRigGroup(cam: CameraElement, pool: StudioAssetPool): THREE.Group {
  const g = new THREE.Group();
  g.userData.cameraId = cam.id;
  pool.addShadowBlob(g, 0.9, 0.9);

  const bodyMat = pool.getMat('#1e2430', 0.32, 0.68);
  const accentMat = pool.getMat(cam.color, 0.38, 0.4);
  const lensMat = pool.getMat('#0f172a', 0.16, 0.88);
  const glassMat = pool.getMat('#38bdf8', 0.05, 0.25);

  const rigHead = new THREE.Group();
  rigHead.position.y = cam.y;
  rigHead.rotation.order = 'YXZ';

  const body = pool.box(0.22, 0.2, 0.34, bodyMat);
  const badge = pool.box(0.24, 0.045, 0.2, accentMat, 0, 0.05, 0.02);
  const handle = pool.box(0.05, 0.05, 0.24, bodyMat, 0, 0.13, -0.02);
  const lens = pool.cyl(0.065, 0.18, lensMat, 0, 0, -0.24);
  lens.rotation.x = Math.PI / 2;
  const frontGlass = pool.cyl(0.055, 0.02, glassMat, 0, 0, -0.33);
  frontGlass.rotation.x = Math.PI / 2;
  const matteBox = pool.box(0.24, 0.16, 0.06, bodyMat, 0, 0, -0.34);

  rigHead.add(body, badge, handle, lens, frontGlass, matteBox);
  g.add(rigHead);
  g.userData.rigHead = rigHead;

  if (cam.rigType === 'drone') {
    // 4-rotor flying cinema quadcopter suspended at camera height
    const frameMat = pool.getMat('#27272e', 0.4, 0.72);
    const propMat = pool.getMat('#111216', 0.25, 0.45);
    const frontLedMat = pool.getBasicMat('#22c55e');
    const rearLedMat = pool.getBasicMat('#ef4444');
    const droneRotors: THREE.Object3D[] = [];

    const hub = pool.box(0.28, 0.06, 0.28, frameMat, 0, 0.14, 0);
    rigHead.add(hub);

    const armCoords: [number, number, boolean][] = [
      [-0.36, -0.34, true],
      [0.36, -0.34, true],
      [-0.36, 0.34, false],
      [0.36, 0.34, false],
    ];
    armCoords.forEach(([ax, az, isFront]) => {
      const arm = pool.box(0.035, 0.025, Math.hypot(ax, az), frameMat, ax * 0.5, 0.14, az * 0.5);
      arm.rotation.y = Math.atan2(ax, az);
      const pod = pool.cyl(0.032, 0.055, bodyMat, ax, 0.155, az);
      const led = pool.sphere(0.018, 0.018, 0.018, isFront ? frontLedMat : rearLedMat, ax, 0.125, az);
      led.userData.noShadowCast = true;

      const rotorGroup = new THREE.Group();
      rotorGroup.position.set(ax, 0.19, az);
      const bladeA = pool.box(0.28, 0.008, 0.028, propMat);
      const bladeB = pool.box(0.028, 0.008, 0.28, propMat);
      rotorGroup.add(bladeA, bladeB);
      droneRotors.push(rotorGroup);
      rigHead.add(arm, pod, led, rotorGroup);
    });
    g.userData.droneRotors = droneRotors;
  } else if (cam.rigType === 'dolly') {
    // 4-wheeled rolling cinema dolly platform with riser column
    const steelMat = pool.getMat('#334155', 0.32, 0.78);
    const tireMat = pool.getMat('#18181b', 0.85, 0.08);
    const deck = pool.box(0.68, 0.08, 0.92, steelMat, 0, 0.18, 0);
    const bumper = pool.box(0.72, 0.04, 0.96, accentMat, 0, 0.21, 0);
    const riserH = Math.max(0.2, cam.y - 0.24);
    const riser = pool.cyl(0.045, riserH, steelMat, 0, 0.22 + riserH * 0.5, 0);
    g.add(deck, bumper, riser);

    const dollyWheels: THREE.Object3D[] = [];
    const wheelOffsets: [number, number][] = [
      [-0.36, -0.34],
      [0.36, -0.34],
      [-0.36, 0.34],
      [0.36, 0.34],
    ];
    wheelOffsets.forEach(([wx, wz]) => {
      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(wx, 0.11, wz);
      const tire = pool.cyl(0.11, 0.06, tireMat);
      tire.rotation.z = Math.PI / 2;
      const hubBar = pool.box(0.068, 0.14, 0.024, steelMat);
      wheelPivot.add(tire, hubBar);
      dollyWheels.push(wheelPivot);
      g.add(wheelPivot);
    });
    g.userData.dollyWheels = dollyWheels;
  } else if (cam.rigType !== 'car_mount' && cam.y > 0.25) {
    const legMat = pool.getMat('#475569', 0.28, 0.72);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const legLen = Math.hypot(cam.y - 0.12, 0.45);
      const leg = pool.cyl(0.016, legLen, legMat, Math.sin(a) * 0.22, (cam.y - 0.12) / 2, Math.cos(a) * 0.22, true);
      leg.lookAt(Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45);
      leg.rotateX(Math.PI / 2);
      g.add(leg);
    }
  }

  g.traverse((o) => {
    o.userData.cameraId = cam.id;
  });

  finalizeGroupShadows(g);
  updateElementTransformInPlace(g, cam);
  return g;
}

// ============================================================
// LIGHT FIXTURE BUILDER
// ============================================================
export function buildLightGroup(light: LightElement, pool: StudioAssetPool): THREE.Group {
  const g = new THREE.Group();
  pool.addShadowBlob(g, 0.75, 0.75);
  const hex = kelvinToHex(light.colorTemp);

  const standMat = pool.getMat('#64748b', 0.28, 0.78);
  const housingMat = pool.getMat('#1e222e', 0.45, 0.55);
  const emitterMat = pool.getBasicMat(hex);

  const pole = pool.cyl(0.022, light.y, standMat, 0, light.y / 2, 0, true);
  const base = pool.cyl(0.32, 0.03, standMat, 0, 0.015, 0);
  g.add(pole, base);

  const head = new THREE.Group();
  head.position.y = light.y;

  if (light.fixtureType === 'softbox' || light.fixtureType === 'led_panel') {
    const box = pool.box(0.78, 0.56, 0.18, housingMat);
    const face = pool.box(0.7, 0.48, 0.015, emitterMat, 0, 0, -0.095);
    face.userData.noShadowCast = true;
    head.add(box, face);
  } else {
    const can = pool.cyl(0.15, 0.34, housingMat);
    can.rotation.x = Math.PI / 2;
    const lens = pool.cyl(0.135, 0.015, emitterMat, 0, 0, -0.175);
    lens.rotation.x = Math.PI / 2;
    lens.userData.noShadowCast = true;
    head.add(can, lens);
  }

  const spot = new THREE.SpotLight(
    hex,
    light.intensity * 20,
    26,
    THREE.MathUtils.degToRad(Math.min(85, light.beamAngle * 0.65)),
    0.6,
    1.35
  );
  spot.position.set(0, 0, -0.2);
  const target = new THREE.Object3D();
  target.position.set(0, 0, -6);
  head.add(target);
  spot.target = target;
  head.add(spot);

  g.add(head);
  g.userData.lightHead = head;
  g.userData.spotLight = spot;

  finalizeGroupShadows(g);
  updateElementTransformInPlace(g, light);
  return g;
}

// ============================================================
// 104 PROP ASSETS BUILDER (Pooled Geometries & Shared Materials)
// ============================================================
const WOOD_PROP_TYPES = new Set([
  'table',
  'dining_chair',
  'chair',
  'coffee_table',
  'side_table',
  'tv_console',
  'bookshelf',
  'bed',
  'single_bed',
  'nightstand',
  'wardrobe',
  'dresser',
  'desk',
  'conference_table',
  'stairs',
  'bench',
  'crate',
  'pallet',
  'apple_box',
  'art_easel',
  'coat_rack',
  'podium',
  'wine_rack',
  'picnic_table',
  'upright_piano',
]);

export function buildPropGroup(prop: PropElement, pool: StudioAssetPool): THREE.Group {
  const g = new THREE.Group();
  const isWood = WOOD_PROP_TYPES.has(prop.propType);
  const mat = pool.getMat(prop.color, isWood ? 0.56 : 0.72, 0.06, 1, isWood ? prop.color : undefined);
  const darkMat = pool.getMat('#18181b', 0.48, 0.35);
  const steelMat = pool.getMat('#94a3b8', 0.25, 0.85);
  const chromeMat = pool.getMat('#e2e8f0', 0.16, 0.92);
  const cushionMat = pool.getMat('#e2e8f0', 0.88, 0.02);
  const glassMat = pool.getMat('#bae6fd', 0.08, 0.15, 0.32);
  const screenMat = pool.getMat('#090d16', 0.12, 0.25);

  const buildCarBody = (
    length: number,
    width: number,
    bodyH: number,
    cabinLen: number,
    cabinH: number,
    cabinOffsetZ: number,
    wheelR: number,
    truckBed = false
  ) => {
    pool.addShadowBlob(g, width + 0.45, length + 0.45);
    const paint = pool.getMat(prop.color, 0.22, 0.65);
    const tireMat = pool.getMat('#111827', 0.88, 0.04);
    const headLight = pool.getBasicMat('#fef9c3');
    const tailLight = pool.getBasicMat('#ef4444');

    g.add(pool.box(width, bodyH, length, paint, 0, wheelR + bodyH / 2 - 0.12, 0));
    g.add(pool.box(width * 0.84, cabinH, cabinLen, paint, 0, wheelR + bodyH + cabinH / 2 - 0.14, cabinOffsetZ));
    g.add(pool.box(width * 0.85, cabinH * 0.78, cabinLen + 0.05, glassMat, 0, wheelR + bodyH + cabinH / 2 - 0.14, cabinOffsetZ));
    if (truckBed) {
      g.add(pool.box(width * 0.88, 0.24, length * 0.38, darkMat, 0, wheelR + bodyH - 0.04, length * 0.26));
    }
    const zLight = length / 2 + 0.01;
    g.add(pool.box(0.32, 0.12, 0.04, headLight, -width * 0.33, wheelR + 0.24, -zLight));
    g.add(pool.box(0.32, 0.12, 0.04, headLight, width * 0.33, wheelR + 0.24, -zLight));
    g.add(pool.box(0.36, 0.1, 0.04, tailLight, -width * 0.33, wheelR + 0.26, zLight));
    g.add(pool.box(0.36, 0.1, 0.04, tailLight, width * 0.33, wheelR + 0.26, zLight));

    const wz = length * 0.31;
    const wx = width * 0.48;
    for (const [px, pz] of [[-wx, -wz], [wx, -wz], [-wx, wz], [wx, wz]]) {
      const wheel = pool.cyl(wheelR, 0.24, tireMat, px, wheelR, pz);
      wheel.rotation.z = Math.PI / 2;
      const rim = pool.cyl(wheelR * 0.6, 0.25, chromeMat, px, wheelR, pz, true);
      rim.rotation.z = Math.PI / 2;
      g.add(wheel, rim);
    }
  };

  switch (prop.propType) {
    // 1. CINEMA GRIP & RIGGING
    case 'dolly_track': {
      const r1 = pool.cyl(0.028, 4.0, chromeMat, -0.35, 0.06, 0, true);
      r1.rotation.x = Math.PI / 2;
      const r2 = pool.cyl(0.028, 4.0, chromeMat, 0.35, 0.06, 0, true);
      r2.rotation.x = Math.PI / 2;
      g.add(r1, r2);
      for (let z = -1.8; z <= 1.8; z += 0.6) {
        g.add(pool.box(0.84, 0.04, 0.08, darkMat, 0, 0.02, z));
      }
      break;
    }
    case 'dolly_curved': {
      for (let i = -3; i <= 3; i++) {
        const ang = i * 0.16;
        const r = 3.2;
        const cx = Math.sin(ang) * r - r;
        const cz = Math.cos(ang) * r;
        const tie = pool.box(0.84, 0.04, 0.08, darkMat, cx, 0.02, cz);
        tie.rotation.y = ang;
        const rIn = pool.box(0.05, 0.05, 0.56, chromeMat, cx - Math.cos(ang) * 0.35, 0.06, cz + Math.sin(ang) * 0.35);
        rIn.rotation.y = ang;
        const rOut = pool.box(0.05, 0.05, 0.56, chromeMat, cx + Math.cos(ang) * 0.35, 0.06, cz - Math.sin(ang) * 0.35);
        rOut.rotation.y = ang;
        g.add(tie, rIn, rOut);
      }
      break;
    }
    case 'jib_crane': {
      pool.addShadowBlob(g, 1.4, 2.8);
      g.add(pool.cyl(0.45, 0.1, darkMat, 0, 0.05, 0));
      g.add(pool.cyl(0.07, 1.35, steelMat, 0, 0.72, 0, true));
      const boom = pool.box(0.11, 0.14, 3.2, darkMat, 0, 1.55, -0.45);
      boom.rotation.x = 0.18;
      const weight = pool.box(0.32, 0.24, 0.32, darkMat, 0, 1.3, 1.05);
      const head = pool.box(0.24, 0.22, 0.28, steelMat, 0, 1.85, -1.95);
      g.add(boom, weight, head);
      break;
    }
    case 'c_stand': {
      pool.addShadowBlob(g, 0.75, 0.75);
      for (let i = 0; i < 3; i++) {
        const leg = pool.box(0.42, 0.025, 0.025, chromeMat, Math.cos(i * 2.09) * 0.2, 0.03, Math.sin(i * 2.09) * 0.2);
        leg.rotation.y = -i * 2.09;
        g.add(leg);
      }
      g.add(pool.cyl(0.018, 2.2, chromeMat, 0, 1.1, 0, true));
      const arm = pool.cyl(0.012, 1.0, chromeMat, 0.25, 2.05, 0, true);
      arm.rotation.z = Math.PI / 2.2;
      g.add(arm);
      break;
    }
    case 'neg_flag': {
      pool.addShadowBlob(g, 1.3, 0.4);
      g.add(pool.cyl(0.02, 2.2, chromeMat, -0.62, 1.1, 0, true));
      g.add(pool.box(1.2, 1.2, 0.03, pool.getMat('#09090b', 0.96, 0.01), 0, 1.45, 0));
      break;
    }
    case 'bounce_board': {
      pool.addShadowBlob(g, 1.3, 0.45);
      g.add(pool.cyl(0.02, 2.1, chromeMat, -0.62, 1.05, 0, true));
      g.add(pool.box(1.2, 1.2, 0.05, pool.getMat('#f8fafc', 0.25, 0.1), 0, 1.4, 0));
      break;
    }
    case 'diffusion_frame': {
      pool.addShadowBlob(g, 2.5, 0.6);
      g.add(pool.cyl(0.028, 2.6, chromeMat, -1.2, 1.3, 0, true));
      g.add(pool.cyl(0.028, 2.6, chromeMat, 1.2, 1.3, 0, true));
      g.add(pool.box(2.35, 2.1, 0.03, pool.getMat('#f1f5f9', 0.9, 0.0, 0.72), 0, 1.55, 0));
      break;
    }
    case 'apple_box': {
      pool.addShadowBlob(g, 0.6, 0.4);
      g.add(pool.box(0.52, 0.22, 0.32, mat, 0, 0.11, 0));
      break;
    }
    case 'sandbag': {
      pool.addShadowBlob(g, 0.45, 0.35);
      g.add(pool.box(0.36, 0.1, 0.26, mat, 0, 0.05, 0));
      g.add(pool.box(0.14, 0.13, 0.22, darkMat, 0, 0.065, 0));
      break;
    }
    case 'clapperboard': {
      pool.addShadowBlob(g, 0.4, 0.3);
      g.add(pool.box(0.36, 0.26, 0.025, darkMat, 0, 0.14, 0));
      const stick = pool.box(0.36, 0.045, 0.03, chromeMat, 0, 0.3, 0);
      stick.rotation.z = 0.22;
      g.add(stick);
      break;
    }
    case 'monitor_cart': {
      pool.addShadowBlob(g, 1.15, 0.75);
      g.add(pool.box(1.0, 0.05, 0.58, darkMat, 0, 0.2, 0));
      g.add(pool.box(1.0, 0.05, 0.58, darkMat, 0, 0.92, 0));
      for (const [lx, lz] of [[-0.45, -0.24], [0.45, -0.24], [-0.45, 0.24], [0.45, 0.24]]) {
        g.add(pool.cyl(0.02, 0.88, steelMat, lx, 0.52, lz, true));
      }
      g.add(pool.box(0.74, 0.46, 0.06, screenMat, 0, 1.24, 0));
      g.add(pool.box(0.68, 0.4, 0.015, pool.getBasicMat('#1e3a5f'), 0, 1.24, -0.032));
      break;
    }
    case 'truss_tower': {
      pool.addShadowBlob(g, 0.65, 0.65);
      for (const [px, pz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
        g.add(pool.cyl(0.022, 3.2, chromeMat, px, 1.6, pz, true));
      }
      for (let y = 0.4; y <= 3.0; y += 0.65) {
        g.add(pool.box(0.38, 0.03, 0.38, steelMat, 0, y, 0));
      }
      break;
    }

    // 2. LIVING & LOUNGE
    case 'sofa': {
      pool.addShadowBlob(g, 2.3, 1.1);
      g.add(pool.box(2.1, 0.28, 0.88, mat, 0, 0.24, 0));
      g.add(pool.box(2.1, 0.58, 0.22, mat, 0, 0.62, 0.33));
      g.add(pool.box(0.22, 0.52, 0.88, mat, -0.94, 0.42, 0));
      g.add(pool.box(0.22, 0.52, 0.88, mat, 0.94, 0.42, 0));
      for (let i = -1; i <= 1; i++) {
        g.add(pool.box(0.54, 0.12, 0.72, cushionMat, i * 0.56, 0.42, -0.04));
      }
      break;
    }
    case 'sectional_sofa': {
      pool.addShadowBlob(g, 2.7, 2.0);
      g.add(pool.box(2.4, 0.3, 0.88, mat, 0, 0.24, -0.35));
      g.add(pool.box(0.9, 0.3, 1.75, mat, -0.75, 0.24, 0.15));
      g.add(pool.box(2.4, 0.58, 0.2, mat, 0, 0.62, -0.7));
      g.add(pool.box(0.2, 0.58, 1.75, mat, -1.12, 0.62, 0.15));
      g.add(pool.box(1.5, 0.12, 0.68, cushionMat, 0.35, 0.43, -0.32));
      g.add(pool.box(0.72, 0.12, 1.55, cushionMat, -0.72, 0.43, 0.18));
      break;
    }
    case 'chair':
    case 'armchair': {
      const w = prop.propType === 'armchair' ? 0.82 : 0.52;
      pool.addShadowBlob(g, w + 0.15, w + 0.15);
      g.add(pool.box(w, 0.1, w, mat, 0, 0.45, 0));
      g.add(pool.box(w, 0.48, 0.08, mat, 0, 0.72, w / 2 - 0.04));
      if (prop.propType === 'armchair') {
        g.add(pool.box(0.12, 0.32, w, mat, -w / 2 + 0.06, 0.56, 0));
        g.add(pool.box(0.12, 0.32, w, mat, w / 2 - 0.06, 0.56, 0));
      }
      for (const [lx, lz] of [[-w * 0.4, -w * 0.4], [w * 0.4, -w * 0.4], [-w * 0.4, w * 0.4], [w * 0.4, w * 0.4]]) {
        g.add(pool.box(0.05, 0.44, 0.05, darkMat, lx, 0.22, lz));
      }
      break;
    }
    case 'coffee_table':
    case 'side_table': {
      const isSide = prop.propType === 'side_table';
      const w = isSide ? 0.55 : 1.25;
      const d = isSide ? 0.55 : 0.7;
      const h = isSide ? 0.58 : 0.44;
      pool.addShadowBlob(g, w + 0.15, d + 0.15);
      g.add(pool.box(w, 0.05, d, mat, 0, h, 0));
      for (const [lx, lz] of [[-w * 0.42, -d * 0.4], [w * 0.42, -d * 0.4], [-w * 0.42, d * 0.4], [w * 0.42, d * 0.4]]) {
        g.add(pool.box(0.05, h, 0.05, darkMat, lx, h / 2, lz));
      }
      break;
    }
    case 'tv_console': {
      pool.addShadowBlob(g, 1.9, 0.6);
      g.add(pool.box(1.8, 0.48, 0.46, mat, 0, 0.28, 0));
      g.add(pool.box(1.35, 0.76, 0.06, screenMat, 0, 0.94, 0));
      g.add(pool.box(0.28, 0.12, 0.16, darkMat, 0, 0.54, 0));
      break;
    }
    case 'flatscreen_tv': {
      pool.addShadowBlob(g, 1.6, 0.5);
      g.add(pool.box(0.6, 0.04, 0.34, darkMat, 0, 0.02, 0));
      g.add(pool.box(0.12, 0.95, 0.08, darkMat, 0, 0.5, 0.04));
      g.add(pool.box(1.55, 0.9, 0.05, screenMat, 0, 1.15, 0));
      break;
    }
    case 'fireplace': {
      pool.addShadowBlob(g, 1.6, 0.7);
      g.add(pool.box(1.5, 1.2, 0.52, mat, 0, 0.6, 0));
      g.add(pool.box(1.62, 0.09, 0.62, darkMat, 0, 1.22, 0));
      g.add(pool.box(0.85, 0.65, 0.24, pool.getMat('#09090b', 0.95), 0, 0.36, -0.15));
      g.add(pool.box(0.55, 0.22, 0.12, pool.getBasicMat('#f97316'), 0, 0.22, -0.18));
      break;
    }
    case 'bookshelf': {
      pool.addShadowBlob(g, 1.4, 0.5);
      g.add(pool.box(0.05, 1.95, 0.38, mat, -0.62, 0.975, 0));
      g.add(pool.box(0.05, 1.95, 0.38, mat, 0.62, 0.975, 0));
      g.add(pool.box(1.25, 1.95, 0.04, mat, 0, 0.975, 0.17));
      const bookCols = ['#b91c1c', '#1d4ed8', '#047857', '#d97706'];
      for (let i = 0; i < 5; i++) {
        const y = 0.08 + i * 0.45;
        g.add(pool.box(1.25, 0.04, 0.36, mat, 0, y, 0));
        if (i < 4) {
          for (let b = 0; b < 4; b++) {
            g.add(pool.box(0.06, 0.24, 0.2, pool.getMat(bookCols[(i + b) % 4]), -0.4 + b * 0.12, y + 0.14, 0));
          }
        }
      }
      break;
    }
    case 'area_rug': {
      g.add(pool.box(2.8, 0.018, 2.0, mat, 0, 0.01, 0));
      g.add(pool.box(2.5, 0.022, 1.7, cushionMat, 0, 0.012, 0));
      break;
    }
    case 'floor_plant': {
      pool.addShadowBlob(g, 0.7, 0.7);
      g.add(pool.cyl(0.22, 0.42, pool.getMat('#9a6b4c', 0.75), 0, 0.21, 0));
      g.add(pool.cyl(0.04, 0.85, pool.getMat('#52341e', 0.9), 0, 0.75, 0, true));
      const leafMat = pool.getMat(prop.color, 0.78);
      g.add(pool.sphere(0.35, 0.35, 0.35, leafMat, 0, 1.35, 0));
      g.add(pool.sphere(0.26, 0.26, 0.26, leafMat, 0.2, 1.15, 0.15));
      g.add(pool.sphere(0.26, 0.26, 0.26, leafMat, -0.22, 1.2, -0.14));
      break;
    }
    case 'curtain_drape': {
      g.add(pool.cyl(0.022, 2.2, darkMat, 0, 2.5, 0, true).rotateZ(Math.PI / 2));
      for (let x = -0.9; x <= 0.9; x += 0.36) {
        g.add(pool.cyl(0.14, 2.4, mat, x, 1.25, 0, true));
      }
      break;
    }
    case 'ottoman': {
      pool.addShadowBlob(g, 0.75, 0.75);
      g.add(pool.cyl(0.34, 0.38, mat, 0, 0.22, 0));
      break;
    }
    case 'standing_mirror': {
      pool.addShadowBlob(g, 0.7, 0.55);
      g.add(pool.box(0.65, 1.75, 0.05, darkMat, 0, 0.9, 0));
      g.add(pool.box(0.57, 1.65, 0.06, chromeMat, 0, 0.9, -0.01));
      break;
    }
    case 'upright_piano': {
      pool.addShadowBlob(g, 1.65, 0.75);
      g.add(pool.box(1.52, 1.22, 0.58, mat, 0, 0.61, 0));
      g.add(pool.box(1.48, 0.12, 0.28, mat, 0, 0.74, -0.36));
      g.add(pool.box(1.36, 0.04, 0.18, cushionMat, 0, 0.81, -0.39));
      break;
    }

    // 3. KITCHEN & DINING
    case 'table':
    case 'conference_table': {
      const len = prop.propType === 'conference_table' ? 3.0 : 1.75;
      const wid = prop.propType === 'conference_table' ? 1.25 : 0.95;
      pool.addShadowBlob(g, len + 0.2, wid + 0.2);
      g.add(pool.box(len, 0.06, wid, mat, 0, 0.76, 0));
      for (const [lx, lz] of [[-len * 0.42, -wid * 0.4], [len * 0.42, -wid * 0.4], [-len * 0.42, wid * 0.4], [len * 0.42, wid * 0.4]]) {
        g.add(pool.box(0.07, 0.74, 0.07, darkMat, lx, 0.37, lz));
      }
      break;
    }
    case 'dining_chair': {
      pool.addShadowBlob(g, 0.52, 0.52);
      g.add(pool.box(0.45, 0.05, 0.45, mat, 0, 0.46, 0));
      g.add(pool.box(0.44, 0.46, 0.05, mat, 0, 0.72, 0.2));
      for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
        g.add(pool.box(0.04, 0.45, 0.04, darkMat, lx, 0.225, lz));
      }
      break;
    }
    case 'kitchen_island':
    case 'counter': {
      const d = prop.propType === 'kitchen_island' ? 0.98 : 0.65;
      pool.addShadowBlob(g, 2.35, d + 0.2);
      g.add(pool.box(2.2, 0.86, d, mat, 0, 0.43, 0));
      g.add(pool.box(2.28, 0.055, d + 0.06, chromeMat, 0, 0.89, 0));
      if (prop.propType === 'counter') {
        g.add(pool.box(0.6, 0.02, 0.4, steelMat, 0, 0.918, 0));
        g.add(pool.cyl(0.018, 0.26, chromeMat, 0, 1.05, -0.2, true));
      }
      break;
    }
    case 'fridge': {
      pool.addShadowBlob(g, 0.95, 0.85);
      g.add(pool.box(0.86, 1.88, 0.76, mat, 0, 0.94, 0));
      g.add(pool.box(0.88, 0.02, 0.03, darkMat, 0, 1.28, -0.38));
      g.add(pool.box(0.03, 0.46, 0.04, steelMat, -0.34, 1.56, -0.4));
      g.add(pool.box(0.03, 0.48, 0.04, steelMat, -0.34, 0.94, -0.4));
      break;
    }
    case 'stove_oven': {
      pool.addShadowBlob(g, 0.9, 0.78);
      g.add(pool.box(0.8, 0.88, 0.68, mat, 0, 0.44, 0));
      g.add(pool.box(0.62, 0.42, 0.03, screenMat, 0, 0.42, -0.34));
      for (const [bx, bz] of [[-0.2, -0.15], [0.2, -0.15], [-0.2, 0.15], [0.2, 0.15]]) {
        g.add(pool.cyl(0.11, 0.02, darkMat, bx, 0.89, bz, true));
      }
      break;
    }
    case 'bar_stool': {
      pool.addShadowBlob(g, 0.46, 0.46);
      g.add(pool.cyl(0.19, 0.07, mat, 0, 0.75, 0));
      g.add(pool.cyl(0.03, 0.72, chromeMat, 0, 0.36, 0, true));
      g.add(pool.cyl(0.2, 0.03, chromeMat, 0, 0.015, 0));
      break;
    }
    case 'microwave': {
      g.add(pool.box(0.54, 0.32, 0.38, mat, 0, 0.16, 0));
      g.add(pool.box(0.36, 0.24, 0.02, screenMat, -0.06, 0.16, -0.195));
      break;
    }
    case 'espresso_machine': {
      g.add(pool.box(0.42, 0.38, 0.36, mat, 0, 0.19, 0));
      g.add(pool.box(0.38, 0.04, 0.16, steelMat, 0, 0.04, -0.24));
      break;
    }
    case 'dining_booth': {
      pool.addShadowBlob(g, 1.8, 1.6);
      g.add(pool.box(1.5, 0.44, 0.56, mat, 0, 0.22, -0.58));
      g.add(pool.box(1.5, 0.96, 0.18, mat, 0, 0.48, -0.82));
      g.add(pool.box(1.5, 0.44, 0.56, mat, 0, 0.22, 0.58));
      g.add(pool.box(1.5, 0.96, 0.18, mat, 0, 0.48, 0.82));
      g.add(pool.box(1.5, 0.05, 0.65, cushionMat, 0, 0.74, 0));
      g.add(pool.cyl(0.04, 0.72, chromeMat, 0, 0.36, 0, true));
      break;
    }
    case 'wine_rack': {
      pool.addShadowBlob(g, 0.8, 0.45);
      g.add(pool.box(0.76, 1.45, 0.38, mat, 0, 0.725, 0));
      for (let r = 0; r < 4; r++) {
        g.add(pool.box(0.7, 0.04, 0.34, darkMat, 0, 0.25 + r * 0.32, 0));
      }
      break;
    }
    case 'kitchen_cabinet': {
      pool.addShadowBlob(g, 1.25, 0.5);
      g.add(pool.box(1.2, 0.9, 0.42, mat, 0, 0.45, 0));
      g.add(pool.box(0.02, 0.3, 0.02, steelMat, -0.06, 0.52, -0.22));
      g.add(pool.box(0.02, 0.3, 0.02, steelMat, 0.06, 0.52, -0.22));
      break;
    }
    case 'kitchen_bin': {
      pool.addShadowBlob(g, 0.42, 0.42);
      g.add(pool.cyl(0.18, 0.68, mat, 0, 0.34, 0));
      g.add(pool.cyl(0.19, 0.06, darkMat, 0, 0.69, 0));
      break;
    }
    case 'water_cooler': {
      pool.addShadowBlob(g, 0.45, 0.45);
      g.add(pool.box(0.36, 0.98, 0.36, mat, 0, 0.49, 0));
      g.add(pool.cyl(0.15, 0.45, glassMat, 0, 1.2, 0));
      break;
    }

    // 4. BEDROOM & OFFICE
    case 'bed':
    case 'single_bed': {
      const bw = prop.propType === 'single_bed' ? 1.05 : 1.7;
      pool.addShadowBlob(g, bw + 0.2, 2.3);
      g.add(pool.box(bw, 0.26, 2.1, mat, 0, 0.22, 0));
      g.add(pool.box(bw - 0.08, 0.22, 1.98, cushionMat, 0, 0.45, 0));
      g.add(pool.box(bw, 1.08, 0.1, mat, 0, 0.54, 1.02));
      g.add(pool.box(bw * 0.4, 0.11, 0.36, pool.getMat('#ffffff', 0.9), -bw * 0.22, 0.6, 0.72));
      if (bw > 1.2) {
        g.add(pool.box(bw * 0.4, 0.11, 0.36, pool.getMat('#ffffff', 0.9), bw * 0.22, 0.6, 0.72));
      }
      break;
    }
    case 'nightstand': {
      pool.addShadowBlob(g, 0.58, 0.52);
      g.add(pool.box(0.5, 0.55, 0.42, mat, 0, 0.275, 0));
      g.add(pool.box(0.42, 0.03, 0.03, darkMat, 0, 0.42, -0.22));
      g.add(pool.box(0.42, 0.03, 0.03, darkMat, 0, 0.22, -0.22));
      break;
    }
    case 'wardrobe':
    case 'dresser': {
      const isW = prop.propType === 'wardrobe';
      const w = isW ? 1.25 : 1.35;
      const h = isW ? 2.05 : 0.95;
      pool.addShadowBlob(g, w + 0.15, 0.68);
      g.add(pool.box(w, h, 0.56, mat, 0, h / 2, 0));
      g.add(pool.box(0.02, h * 0.4, 0.03, steelMat, -0.06, h * 0.5, -0.29));
      break;
    }
    case 'desk': {
      pool.addShadowBlob(g, 1.7, 0.9);
      g.add(pool.box(1.55, 0.05, 0.76, mat, 0, 0.75, 0));
      g.add(pool.box(0.06, 0.74, 0.7, darkMat, -0.7, 0.37, 0));
      g.add(pool.box(0.42, 0.74, 0.7, mat, 0.54, 0.37, 0));
      g.add(pool.box(0.62, 0.36, 0.03, screenMat, 0, 1.04, 0.22));
      g.add(pool.box(0.07, 0.16, 0.05, darkMat, 0, 0.85, 0.22));
      break;
    }
    case 'office_chair': {
      pool.addShadowBlob(g, 0.65, 0.65);
      g.add(pool.box(0.48, 0.08, 0.48, mat, 0, 0.46, 0));
      g.add(pool.box(0.44, 0.54, 0.08, mat, 0, 0.76, 0.22));
      g.add(pool.cyl(0.035, 0.44, darkMat, 0, 0.22, 0, true));
      g.add(pool.cyl(0.28, 0.04, steelMat, 0, 0.04, 0));
      break;
    }
    case 'dual_monitor': {
      g.add(pool.box(0.32, 0.03, 0.2, darkMat, 0, 0.015, 0));
      g.add(pool.cyl(0.025, 0.34, darkMat, 0, 0.18, 0.04, true));
      const m1 = pool.box(0.56, 0.34, 0.03, screenMat, -0.29, 0.34, -0.02);
      m1.rotation.y = 0.16;
      const m2 = pool.box(0.56, 0.34, 0.03, screenMat, 0.29, 0.34, -0.02);
      m2.rotation.y = -0.16;
      g.add(m1, m2);
      break;
    }
    case 'laptop': {
      g.add(pool.box(0.36, 0.02, 0.25, mat, 0, 0.01, 0));
      const lid = pool.box(0.36, 0.24, 0.015, darkMat, 0, 0.13, 0.12);
      lid.rotation.x = -0.22;
      g.add(lid);
      break;
    }
    case 'filing_cabinet': {
      pool.addShadowBlob(g, 0.55, 0.65);
      g.add(pool.box(0.46, 1.32, 0.58, mat, 0, 0.66, 0));
      for (let d = 0; d < 4; d++) {
        g.add(pool.box(0.14, 0.03, 0.03, chromeMat, 0, 0.24 + d * 0.3, -0.3));
      }
      break;
    }
    case 'whiteboard': {
      pool.addShadowBlob(g, 1.65, 0.55);
      g.add(pool.box(0.05, 1.8, 0.48, darkMat, -0.78, 0.9, 0));
      g.add(pool.box(0.05, 1.8, 0.48, darkMat, 0.78, 0.9, 0));
      g.add(pool.box(1.52, 1.0, 0.04, mat, 0, 1.35, 0));
      break;
    }
    case 'printer': {
      pool.addShadowBlob(g, 0.75, 0.7);
      g.add(pool.box(0.65, 0.95, 0.58, mat, 0, 0.475, 0));
      g.add(pool.box(0.55, 0.06, 0.48, darkMat, 0, 0.98, 0));
      break;
    }
    case 'server_rack': {
      pool.addShadowBlob(g, 0.85, 1.05);
      g.add(pool.box(0.75, 2.05, 0.95, mat, 0, 1.025, 0));
      const led = pool.getBasicMat('#22c55e');
      for (let y = 0.35; y <= 1.75; y += 0.28) {
        g.add(pool.box(0.62, 0.03, 0.02, led, 0, y, -0.48));
      }
      break;
    }

    // 5. DECOR, LAMPS & MUSIC
    case 'table_lamp': {
      g.add(pool.cyl(0.09, 0.26, darkMat, 0, 0.13, 0));
      g.add(pool.cone(0.18, 0.24, mat, 0, 0.36, 0));
      break;
    }
    case 'floor_lamp': {
      pool.addShadowBlob(g, 0.5, 0.5);
      g.add(pool.cyl(0.18, 0.04, darkMat, 0, 0.02, 0));
      g.add(pool.cyl(0.02, 1.65, steelMat, 0, 0.84, 0, true));
      g.add(pool.cone(0.24, 0.3, mat, 0, 1.72, 0));
      break;
    }
    case 'art_easel': {
      pool.addShadowBlob(g, 0.8, 0.8);
      const legL = pool.box(0.04, 1.75, 0.04, mat, -0.26, 0.85, 0);
      legL.rotation.z = -0.14;
      const legR = pool.box(0.04, 1.75, 0.04, mat, 0.26, 0.85, 0);
      legR.rotation.z = 0.14;
      const canvas = pool.box(0.68, 0.82, 0.03, cushionMat, 0, 1.28, -0.08);
      g.add(legL, legR, canvas);
      break;
    }
    case 'coat_rack': {
      pool.addShadowBlob(g, 0.5, 0.5);
      g.add(pool.cyl(0.18, 0.04, mat, 0, 0.02, 0));
      g.add(pool.cyl(0.028, 1.75, mat, 0, 0.88, 0, true));
      for (let i = 0; i < 4; i++) {
        const peg = pool.box(0.18, 0.025, 0.025, darkMat, Math.cos(i * 1.57) * 0.09, 1.68, Math.sin(i * 1.57) * 0.09);
        peg.rotation.y = i * 1.57;
        g.add(peg);
      }
      break;
    }
    case 'speaker_tower': {
      pool.addShadowBlob(g, 0.45, 0.45);
      g.add(pool.box(0.36, 1.12, 0.38, mat, 0, 0.56, 0));
      g.add(pool.cyl(0.12, 0.02, steelMat, 0, 0.38, -0.19).rotateX(Math.PI / 2));
      g.add(pool.cyl(0.1, 0.02, steelMat, 0, 0.72, -0.19).rotateX(Math.PI / 2));
      break;
    }
    case 'guitar_stand': {
      pool.addShadowBlob(g, 0.45, 0.45);
      g.add(pool.cyl(0.18, 0.05, darkMat, 0, 0.03, 0));
      g.add(pool.cyl(0.015, 0.9, darkMat, 0, 0.45, 0.08, true));
      g.add(pool.box(0.34, 0.44, 0.07, mat, 0, 0.38, 0));
      g.add(pool.box(0.04, 0.55, 0.03, darkMat, 0, 0.85, 0));
      break;
    }
    case 'drum_kit': {
      pool.addShadowBlob(g, 1.7, 1.3);
      const kick = pool.cyl(0.32, 0.46, mat, 0, 0.34, 0);
      kick.rotation.x = Math.PI / 2;
      const snare = pool.cyl(0.18, 0.14, chromeMat, -0.35, 0.72, -0.2);
      const floorTom = pool.cyl(0.22, 0.42, mat, 0.46, 0.45, -0.1);
      const cym = pool.cyl(0.26, 0.015, pool.getMat('#eab308', 0.2, 0.85), -0.58, 1.25, 0.1);
      g.add(kick, snare, floorTom, cym);
      break;
    }
    case 'microphone_stand': {
      pool.addShadowBlob(g, 0.4, 0.4);
      g.add(pool.cyl(0.14, 0.03, darkMat, 0, 0.015, 0));
      g.add(pool.cyl(0.014, 1.55, chromeMat, 0, 0.78, 0, true));
      const boom = pool.cyl(0.01, 0.65, chromeMat, 0, 1.52, -0.15, true);
      boom.rotation.x = Math.PI / 2.4;
      g.add(boom);
      break;
    }
    case 'vase_pedestal': {
      pool.addShadowBlob(g, 0.55, 0.55);
      g.add(pool.box(0.45, 1.05, 0.45, mat, 0, 0.525, 0));
      g.add(pool.cyl(0.12, 0.38, pool.getMat('#0f766e', 0.25, 0.1), 0, 1.24, 0));
      break;
    }
    case 'wall_clock': {
      const face = pool.cyl(0.24, 0.05, mat, 0, 1.8, 0);
      face.rotation.x = Math.PI / 2;
      g.add(face);
      break;
    }
    case 'suitcase': {
      pool.addShadowBlob(g, 0.58, 0.38);
      g.add(pool.box(0.5, 0.68, 0.28, mat, 0, 0.34, 0));
      g.add(pool.box(0.22, 0.3, 0.04, steelMat, 0, 0.82, 0.06));
      break;
    }
    case 'cardboard_box': {
      pool.addShadowBlob(g, 0.65, 0.65);
      g.add(pool.box(0.56, 0.48, 0.56, mat, 0, 0.24, 0));
      g.add(pool.box(0.57, 0.04, 0.08, pool.getMat('#92400e', 0.5), 0, 0.48, 0));
      break;
    }
    case 'safe_vault': {
      pool.addShadowBlob(g, 0.85, 0.85);
      g.add(pool.box(0.76, 0.92, 0.68, mat, 0, 0.46, 0));
      g.add(pool.cyl(0.1, 0.06, chromeMat, 0.12, 0.5, -0.35).rotateX(Math.PI / 2));
      break;
    }
    case 'podium': {
      pool.addShadowBlob(g, 0.8, 0.7);
      g.add(pool.box(0.72, 1.12, 0.52, mat, 0, 0.56, 0));
      g.add(pool.box(0.8, 0.06, 0.6, mat, 0, 1.15, 0));
      break;
    }
    case 'trophy_case': {
      pool.addShadowBlob(g, 1.25, 0.55);
      g.add(pool.box(1.18, 0.48, 0.46, mat, 0, 0.24, 0));
      g.add(pool.box(1.12, 1.45, 0.42, glassMat, 0, 1.2, 0));
      break;
    }
    case 'arcade_cabinet': {
      pool.addShadowBlob(g, 0.82, 0.9);
      g.add(pool.box(0.72, 1.82, 0.78, mat, 0, 0.91, 0));
      g.add(pool.box(0.62, 0.45, 0.04, pool.getBasicMat('#38bdf8'), 0, 1.32, -0.4));
      g.add(pool.box(0.72, 0.12, 0.24, darkMat, 0, 0.94, -0.45));
      break;
    }

    // 6. ARCHITECTURE & STAGE
    case 'pillar': {
      pool.addShadowBlob(g, 0.8, 0.8);
      g.add(pool.cyl(0.24, 3.1, mat, 0, 1.55, 0));
      g.add(pool.box(0.64, 0.16, 0.64, mat, 0, 0.08, 0));
      g.add(pool.box(0.64, 0.14, 0.64, mat, 0, 3.05, 0));
      break;
    }
    case 'concrete_column': {
      pool.addShadowBlob(g, 0.75, 0.75);
      g.add(pool.box(0.55, 3.2, 0.55, mat, 0, 1.6, 0));
      break;
    }
    case 'stairs': {
      pool.addShadowBlob(g, 1.4, 2.6);
      for (let step = 0; step < 8; step++) {
        g.add(pool.box(1.15, 0.22, 0.32, mat, 0, 0.11 + step * 0.22, 1.05 - step * 0.3));
      }
      break;
    }
    case 'spiral_stairs': {
      pool.addShadowBlob(g, 2.1, 2.1);
      g.add(pool.cyl(0.11, 2.9, steelMat, 0, 1.45, 0, true));
      for (let s = 0; s < 12; s++) {
        const ang = s * 0.45;
        const step = pool.box(0.9, 0.08, 0.28, mat, Math.cos(ang) * 0.5, 0.22 + s * 0.22, Math.sin(ang) * 0.5);
        step.rotation.y = -ang;
        g.add(step);
      }
      break;
    }
    case 'glass_partition': {
      g.add(pool.box(2.4, 2.5, 0.04, glassMat, 0, 1.25, 0));
      g.add(pool.box(2.44, 0.08, 0.08, darkMat, 0, 0.04, 0));
      g.add(pool.box(2.44, 0.08, 0.08, darkMat, 0, 2.5, 0));
      break;
    }
    case 'railing': {
      g.add(pool.box(2.2, 0.05, 0.05, mat, 0, 1.0, 0));
      g.add(pool.box(2.2, 0.04, 0.04, mat, 0, 0.52, 0));
      for (const px of [-1.05, 0, 1.05]) {
        g.add(pool.cyl(0.025, 1.0, mat, px, 0.5, 0, true));
      }
      break;
    }
    case 'stage_truss': {
      g.add(pool.box(4.2, 0.35, 0.35, mat, 0, 3.3, 0));
      g.add(pool.cyl(0.04, 3.3, steelMat, -1.9, 1.65, 0, true));
      g.add(pool.cyl(0.04, 3.3, steelMat, 1.9, 1.65, 0, true));
      break;
    }
    case 'acoustic_panel': {
      pool.addShadowBlob(g, 1.4, 0.35);
      g.add(pool.box(1.25, 2.2, 0.1, mat, 0, 1.1, 0));
      break;
    }
    case 'crate': {
      pool.addShadowBlob(g, 1.05, 1.05);
      g.add(pool.box(0.9, 0.9, 0.9, mat, 0, 0.45, 0));
      g.add(pool.box(0.94, 0.08, 0.94, mat, 0, 0.86, 0));
      break;
    }
    case 'pallet': {
      pool.addShadowBlob(g, 1.3, 1.1);
      g.add(pool.box(1.2, 0.14, 1.0, mat, 0, 0.07, 0));
      break;
    }
    case 'steel_barrel': {
      pool.addShadowBlob(g, 0.7, 0.7);
      g.add(pool.cyl(0.29, 0.9, mat, 0, 0.45, 0));
      g.add(pool.cyl(0.3, 0.04, darkMat, 0, 0.3, 0));
      g.add(pool.cyl(0.3, 0.04, darkMat, 0, 0.65, 0));
      break;
    }
    case 'barrier_fence': {
      pool.addShadowBlob(g, 2.1, 0.55);
      g.add(pool.box(2.0, 0.95, 0.08, mat, 0, 0.55, 0));
      g.add(pool.box(0.12, 0.06, 0.48, darkMat, -0.82, 0.03, 0));
      g.add(pool.box(0.12, 0.06, 0.48, darkMat, 0.82, 0.03, 0));
      break;
    }
    case 'scaffolding': {
      pool.addShadowBlob(g, 2.1, 1.3);
      for (const [px, pz] of [[-0.95, -0.55], [0.95, -0.55], [-0.95, 0.55], [0.95, 0.55]]) {
        g.add(pool.cyl(0.03, 2.8, mat, px, 1.4, pz, true));
      }
      g.add(pool.box(1.95, 0.06, 1.12, pool.getMat('#92400e', 0.8), 0, 1.85, 0));
      break;
    }
    case 'green_screen': {
      pool.addShadowBlob(g, 3.3, 0.55);
      g.add(pool.cyl(0.025, 2.8, chromeMat, -1.55, 1.4, 0, true));
      g.add(pool.cyl(0.025, 2.8, chromeMat, 1.55, 1.4, 0, true));
      g.add(pool.box(3.0, 2.55, 0.04, pool.getMat('#16a34a', 0.95, 0.0), 0, 1.45, 0));
      break;
    }

    // 7. EXTERIOR, NATURE & VEHICLES
    case 'car':
      buildCarBody(4.38, 1.88, 0.48, 2.05, 0.52, 0.15, 0.34);
      break;
    case 'suv':
      buildCarBody(4.65, 1.98, 0.58, 2.85, 0.62, 0.4, 0.39);
      break;
    case 'sports_car':
      buildCarBody(4.25, 1.94, 0.38, 1.65, 0.42, 0.18, 0.33);
      break;
    case 'pickup_truck':
      buildCarBody(5.1, 2.02, 0.58, 1.75, 0.62, -0.45, 0.41, true);
      break;
    case 'motorcycle': {
      pool.addShadowBlob(g, 0.75, 2.1);
      const wF = pool.cyl(0.32, 0.12, darkMat, 0, 0.32, -0.7, true);
      wF.rotation.z = Math.PI / 2;
      const wR = pool.cyl(0.32, 0.14, darkMat, 0, 0.32, 0.7, true);
      wR.rotation.z = Math.PI / 2;
      g.add(wF, wR, pool.box(0.34, 0.42, 1.15, mat, 0, 0.66, 0));
      g.add(pool.box(0.68, 0.05, 0.06, chromeMat, 0, 0.98, -0.46));
      break;
    }
    case 'bicycle': {
      pool.addShadowBlob(g, 0.5, 1.7);
      const w1 = pool.cyl(0.34, 0.05, darkMat, 0, 0.34, -0.56, true);
      w1.rotation.z = Math.PI / 2;
      const w2 = pool.cyl(0.34, 0.05, darkMat, 0, 0.34, 0.56, true);
      w2.rotation.z = Math.PI / 2;
      g.add(w1, w2, pool.box(0.06, 0.45, 0.95, mat, 0, 0.58, 0));
      g.add(pool.box(0.46, 0.04, 0.04, chromeMat, 0, 0.94, -0.42));
      break;
    }
    case 'bus_stop': {
      pool.addShadowBlob(g, 3.1, 1.5);
      g.add(pool.box(3.0, 0.08, 1.4, mat, 0, 2.38, 0));
      g.add(pool.box(2.9, 2.25, 0.05, glassMat, 0, 1.18, 0.62));
      g.add(pool.box(0.06, 2.35, 0.06, darkMat, -1.45, 1.18, -0.62));
      g.add(pool.box(0.06, 2.35, 0.06, darkMat, 1.45, 1.18, -0.62));
      g.add(pool.box(1.9, 0.06, 0.42, mat, 0, 0.46, 0.35));
      break;
    }
    case 'bench': {
      pool.addShadowBlob(g, 1.8, 0.8);
      g.add(pool.box(1.64, 0.05, 0.46, mat, 0, 0.45, 0));
      g.add(pool.box(1.64, 0.34, 0.05, mat, 0, 0.72, 0.22));
      g.add(pool.box(0.07, 0.45, 0.46, darkMat, -0.68, 0.225, 0));
      g.add(pool.box(0.07, 0.45, 0.46, darkMat, 0.68, 0.225, 0));
      break;
    }
    case 'tree': {
      pool.addShadowBlob(g, 2.6, 2.6);
      const bark = pool.getMat('#52341e', 0.92);
      const leaf = pool.getMat(prop.color, 0.88);
      g.add(pool.cyl(0.22, 2.1, bark, 0, 1.05, 0));
      g.add(pool.sphere(1.08, 0.95, 1.08, leaf, 0, 2.85, 0));
      g.add(pool.sphere(0.82, 0.78, 0.82, leaf, -0.58, 2.6, 0.42));
      g.add(pool.sphere(0.85, 0.78, 0.85, leaf, 0.62, 2.7, -0.35));
      break;
    }
    case 'pine_tree': {
      pool.addShadowBlob(g, 2.1, 2.1);
      g.add(pool.cyl(0.18, 1.5, pool.getMat('#52341e', 0.92), 0, 0.75, 0));
      g.add(pool.cone(1.05, 1.6, mat, 0, 1.8, 0));
      g.add(pool.cone(0.82, 1.5, mat, 0, 2.7, 0));
      g.add(pool.cone(0.55, 1.3, mat, 0, 3.5, 0));
      break;
    }
    case 'bush': {
      pool.addShadowBlob(g, 1.25, 1.25);
      g.add(pool.sphere(0.55, 0.45, 0.55, mat, 0, 0.42, 0));
      g.add(pool.sphere(0.42, 0.36, 0.42, mat, 0.32, 0.34, 0.22));
      break;
    }
    case 'hedge': {
      pool.addShadowBlob(g, 2.3, 0.85);
      g.add(pool.box(2.2, 0.95, 0.72, mat, 0, 0.475, 0));
      break;
    }
    case 'fire_hydrant': {
      pool.addShadowBlob(g, 0.42, 0.42);
      g.add(pool.cyl(0.14, 0.68, mat, 0, 0.34, 0));
      g.add(pool.sphere(0.14, 0.12, 0.14, mat, 0, 0.72, 0));
      g.add(pool.box(0.42, 0.1, 0.1, mat, 0, 0.48, 0));
      break;
    }
    case 'mailbox': {
      pool.addShadowBlob(g, 0.6, 0.6);
      g.add(pool.box(0.48, 1.05, 0.48, mat, 0, 0.525, 0));
      g.add(pool.box(0.36, 0.08, 0.08, darkMat, 0, 0.84, -0.24));
      break;
    }
    case 'traffic_cone': {
      pool.addShadowBlob(g, 0.45, 0.45);
      g.add(pool.box(0.36, 0.04, 0.36, darkMat, 0, 0.02, 0));
      g.add(pool.cone(0.14, 0.68, mat, 0, 0.36, 0));
      break;
    }
    case 'dumpster': {
      pool.addShadowBlob(g, 2.0, 1.45);
      g.add(pool.box(1.85, 1.15, 1.25, mat, 0, 0.58, 0));
      g.add(pool.box(1.88, 0.08, 1.28, darkMat, 0, 1.18, 0));
      break;
    }
    case 'picnic_table': {
      pool.addShadowBlob(g, 1.9, 1.6);
      g.add(pool.box(1.75, 0.06, 0.8, mat, 0, 0.75, 0));
      g.add(pool.box(1.75, 0.05, 0.32, mat, 0, 0.44, -0.66));
      g.add(pool.box(1.75, 0.05, 0.32, mat, 0, 0.44, 0.66));
      g.add(pool.box(0.08, 0.74, 1.4, mat, -0.65, 0.37, 0));
      g.add(pool.box(0.08, 0.74, 1.4, mat, 0.65, 0.37, 0));
      break;
    }
    case 'streetlight': {
      pool.addShadowBlob(g, 0.7, 0.7);
      g.add(pool.cyl(0.07, 4.4, darkMat, 0, 2.2, 0, true));
      g.add(pool.box(0.06, 0.06, 0.9, darkMat, 0, 4.35, -0.4));
      g.add(pool.cone(0.22, 0.14, darkMat, 0, 4.3, -0.82));
      const bulb = pool.sphere(0.12, 0.12, 0.12, pool.getBasicMat('#fef08a'), 0, 4.2, -0.82);
      bulb.userData.noShadowCast = true;
      g.add(bulb);
      break;
    }
    // 8. BLENDER PRIMITIVES & IMPORTED MESHES
    case 'primitive_box': {
      pool.addShadowBlob(g, 1.15, 1.15);
      g.add(pool.box(1, 1, 1, mat, 0, 0.5, 0));
      break;
    }
    case 'primitive_sphere': {
      pool.addShadowBlob(g, 1.1, 1.1);
      g.add(pool.sphere(0.5, 0.5, 0.5, mat, 0, 0.5, 0));
      break;
    }
    case 'primitive_cylinder': {
      pool.addShadowBlob(g, 1.05, 1.05);
      g.add(pool.cyl(0.5, 1, mat, 0, 0.5, 0));
      break;
    }
    case 'primitive_cone': {
      pool.addShadowBlob(g, 1.05, 1.05);
      g.add(pool.cone(0.5, 1, mat, 0, 0.5, 0));
      break;
    }
    case 'primitive_torus': {
      pool.addShadowBlob(g, 1.25, 0.6);
      const t = new THREE.Mesh(pool.torusGeo, mat);
      t.position.set(0, 0.64, 0);
      g.add(t);
      break;
    }
    case 'primitive_capsule': {
      pool.addShadowBlob(g, 0.75, 0.75);
      const cap = new THREE.Mesh(pool.capsuleGeo, mat);
      cap.position.set(0, 0.65, 0);
      g.add(cap);
      break;
    }
    case 'primitive_plane': {
      const pl = new THREE.Mesh(pool.planeGeo, mat);
      pl.scale.set(2, 2, 1);
      pl.rotation.x = -Math.PI / 2;
      pl.position.set(0, 0.02, 0);
      g.add(pl);
      break;
    }
    case 'primitive_ring': {
      const rg = new THREE.Mesh(pool.ringGeo, mat);
      rg.scale.set(1.6, 1.6, 1);
      rg.rotation.x = -Math.PI / 2;
      rg.position.set(0, 0.03, 0);
      g.add(rg);
      break;
    }
    case 'blender_model': {
      pool.addShadowBlob(g, 1.2, 1.2);
      const placeholderMat = new THREE.MeshStandardMaterial({
        color: prop.color,
        wireframe: true,
        transparent: true,
        opacity: 0.65,
      });
      const ph = new THREE.Mesh(pool.boxGeo, placeholderMat);
      ph.scale.set(1, 1, 1);
      ph.position.set(0, 0.5, 0);
      ph.userData.isBlenderPlaceholder = true;
      g.add(ph);
      g.userData.customMeshId = prop.customMeshId ?? '';
      break;
    }
  }

  applyPropPbrOverrides(g, prop);
  finalizeGroupShadows(g);
  updateElementTransformInPlace(g, prop);
  return g;
}

export function applyPropPbrOverrides(g: THREE.Group, prop: PropElement) {
  const isFlatPrimitive = prop.propType === 'primitive_plane' || prop.propType === 'primitive_ring';
  const hasOverride =
    isFlatPrimitive ||
    prop.metalness !== undefined ||
    prop.roughness !== undefined ||
    (prop.opacity !== undefined && prop.opacity < 0.999) ||
    prop.wireframe === true;

  if (!hasOverride) return;

  g.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (child.userData?.noShadowCast || child.userData?.isBlenderPlaceholder) return;
    const rawMats = Array.isArray(child.material) ? child.material : [child.material];
    const nextMats = rawMats.map((m) => {
      if (!(m instanceof THREE.MeshStandardMaterial)) return m;
      const cloned = m.userData?.shared ? m.clone() : m;
      cloned.userData.shared = false;
      if (prop.metalness !== undefined) cloned.metalness = prop.metalness;
      if (prop.roughness !== undefined) cloned.roughness = prop.roughness;
      if (prop.opacity !== undefined) {
        cloned.opacity = prop.opacity;
        cloned.transparent = prop.opacity < 0.999;
      }
      if (prop.wireframe !== undefined) {
        cloned.wireframe = prop.wireframe;
      }
      if (prop.propType.startsWith('primitive_')) {
        cloned.color.set(prop.color);
      }
      if (isFlatPrimitive) {
        cloned.side = THREE.DoubleSide;
      }
      cloned.needsUpdate = true;
      return cloned;
    });
    child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
  });
}

// ============================================================
// WALLS & ROADS BUILDERS (Cached via Wall/Road Signature)
// ============================================================
export function buildWallGroup(wall: WallSegment, pool: StudioAssetPool): THREE.Group {
  const g = new THREE.Group();
  const dx = wall.x2 - wall.x1;
  const dz = wall.z2 - wall.z1;
  const length = Math.hypot(dx, dz);
  if (length < 0.05) return g;

  const angle = Math.atan2(dx, dz);
  const cx = (wall.x1 + wall.x2) / 2;
  const cz = (wall.z1 + wall.z2) / 2;

  const wallMat = pool.getWallMat(wall.color);
  const trimMat = pool.getMat('#ecece8', 0.52);

  if (wall.wallType === 'solid' || length < 1.3) {
    g.add(pool.box(wall.thickness, wall.height, length, wallMat, 0, wall.height / 2, 0));
    g.add(pool.box(wall.thickness + 0.035, 0.13, length, trimMat, 0, 0.065, 0));
    g.add(pool.box(wall.thickness + 0.045, 0.09, length, trimMat, 0, wall.height - 0.045, 0));
  } else if (wall.wallType === 'door' || wall.wallType === 'archway') {
    const openW = Math.min(wall.wallType === 'archway' ? 1.85 : 1.05, length * 0.45);
    const sideLen = (length - openW) / 2;
    const openH = Math.min(2.25, wall.height - 0.3);

    g.add(pool.box(wall.thickness, wall.height, sideLen, wallMat, 0, wall.height / 2, -(openW / 2 + sideLen / 2)));
    g.add(pool.box(wall.thickness, wall.height, sideLen, wallMat, 0, wall.height / 2, openW / 2 + sideLen / 2));
    g.add(pool.box(wall.thickness, wall.height - openH, openW, wallMat, 0, openH + (wall.height - openH) / 2, 0));
    g.add(pool.box(wall.thickness + 0.04, 0.08, openW + 0.14, trimMat, 0, openH + 0.02, 0));

    if (wall.wallType === 'door') {
      const doorMat = pool.getMat('#734b32', 0.55, 0.02, 1, '#734b32');
      const leaf = pool.box(0.055, openH, openW * 0.92, doorMat, openW * 0.34, openH / 2, openW * 0.42);
      leaf.rotation.y = Math.PI / 4;
      const knob = pool.sphere(0.042, 0.042, 0.042, pool.getMat('#d4af37', 0.18, 0.92), openW * 0.6, 1.02, openW * 0.14);
      g.add(leaf, knob);
    }
  } else {
    const winW = Math.min(2.5, length * 0.56);
    const sideLen = (length - winW) / 2;
    const sillH = 0.9;
    const topH = 0.6;
    const winH = Math.max(0.6, wall.height - sillH - topH);

    g.add(pool.box(wall.thickness, wall.height, sideLen, wallMat, 0, wall.height / 2, -(winW / 2 + sideLen / 2)));
    g.add(pool.box(wall.thickness, wall.height, sideLen, wallMat, 0, wall.height / 2, winW / 2 + sideLen / 2));
    g.add(pool.box(wall.thickness, sillH, winW, wallMat, 0, sillH / 2, 0));
    g.add(pool.box(wall.thickness + 0.09, 0.05, winW + 0.08, trimMat, 0, sillH + 0.025, 0));
    g.add(pool.box(wall.thickness, topH, winW, wallMat, 0, wall.height - topH / 2, 0));
    g.add(pool.box(0.06, winH, 0.055, trimMat, 0, sillH + winH / 2, 0));
    g.add(pool.box(0.06, 0.055, winW, trimMat, 0, sillH + winH / 2, 0));
    g.add(pool.box(0.02, winH, winW, pool.getMat('#bae6fd', 0.06, 0.15, 0.24), 0, sillH + winH / 2, 0));
  }

  finalizeGroupShadows(g);
  g.position.set(cx, 0, cz);
  g.rotation.y = angle;
  return g;
}

export function buildRoadGroup(road: RoadSegment, pool: StudioAssetPool): THREE.Group {
  const g = new THREE.Group();
  const dx = road.x2 - road.x1;
  const dz = road.z2 - road.z1;
  const length = Math.hypot(dx, dz);
  if (length < 0.2) return g;

  const angle = Math.atan2(dx, dz);
  const cx = (road.x1 + road.x2) / 2;
  const cz = (road.z1 + road.z2) / 2;

  const asphalt = pool.box(road.width, 0.04, length, pool.getMat('#1f232c', 0.92), 0, 0.02, 0);
  asphalt.receiveShadow = true;
  asphalt.userData.noShadowCast = true;
  g.add(asphalt);

  const swMat = pool.getMat('#9ca3af', 0.85);
  const swL = pool.box(1.4, 0.12, length, swMat, -(road.width / 2 + 0.7), 0.06, 0);
  const swR = pool.box(1.4, 0.12, length, swMat, road.width / 2 + 0.7, 0.06, 0);
  swL.receiveShadow = true;
  swR.receiveShadow = true;
  g.add(swL, swR);

  const dashMat = pool.getBasicMat('#f59e0b');
  for (let z = -length / 2 + 0.8; z < length / 2 - 0.8; z += 2.2) {
    const dash = pool.box(0.14, 0.01, 1.0, dashMat, 0, 0.045, z);
    dash.userData.noShadowCast = true;
    g.add(dash);
  }

  g.position.set(cx, 0, cz);
  g.rotation.y = angle;
  return g;
}

// ============================================================
// PROCEDURAL CANVAS TEXTURES (Created once per context)
// ============================================================
function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.45)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallPlasterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f2f0ec';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 225 + (i % 24);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createFloorTexture(material: FloorMaterial, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (material === 'hardwood') {
    ctx.fillStyle = '#734b2f';
    ctx.fillRect(0, 0, 512, 512);
    const plankH = 64;
    for (let row = 0; row < 8; row++) {
      const y = row * plankH;
      const shade = (row % 3) * 8 - 8;
      ctx.fillStyle = `rgb(${118 + shade}, ${78 + shade}, ${48 + shade})`;
      ctx.fillRect(0, y, 512, plankH - 2);
      ctx.fillStyle = 'rgba(40, 22, 10, 0.14)';
      for (let g = 0; g < 16; g++) {
        ctx.fillRect(0, y + ((g * 17) % (plankH - 4)), 512, 1.5);
      }
      ctx.fillStyle = 'rgba(20, 12, 6, 0.5)';
      ctx.fillRect(0, y + plankH - 2, 512, 2);
      const offset = (row % 2) * 256 + 64;
      ctx.fillRect(offset % 512, y, 2, plankH);
    }
  } else if (material === 'tile') {
    ctx.fillStyle = '#dcdad4';
    ctx.fillRect(0, 0, 512, 512);
    const step = 128;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const delta = ((r + c) % 2) * 6;
        ctx.fillStyle = `rgb(${220 - delta}, ${218 - delta}, ${212 - delta})`;
        ctx.fillRect(c * step + 3, r * step + 3, step - 6, step - 6);
      }
    }
  } else if (material === 'carpet') {
    ctx.fillStyle = '#474c57';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) {
      const x = (i * 97) % 512;
      const y = (i * 193) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (material === 'asphalt') {
    ctx.fillStyle = '#23262d';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5000; i++) {
      const x = (i * 113) % 512;
      const y = (i * 211) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (material === 'grass') {
    ctx.fillStyle = '#365028';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4500; i++) {
      const x = (i * 89) % 512;
      const y = (i * 167) % 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(95,138,62,0.22)' : 'rgba(30,48,20,0.25)';
      ctx.fillRect(x, y, 2, 4);
    }
  } else {
    ctx.fillStyle = '#282b33';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 512, 512);
    for (let i = 0; i < 2500; i++) {
      const x = (i * 83) % 512;
      const y = (i * 149) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createWoodGrainTexture(baseHex = '#7c5338'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(20, 10, 4, 0.14)' : 'rgba(255, 225, 190, 0.06)';
    ctx.fillRect(0, y, 128, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
