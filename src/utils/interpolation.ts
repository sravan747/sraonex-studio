import { EasingType, Keyframe, PrevisProject, SceneElement } from '../types/previs';

function applyEasing(t: number, easing: EasingType): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'easeIn':
      return x * x;
    case 'easeOut':
      return 1 - (1 - x) * (1 - x);
    case 'easeInOut':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'linear':
    default:
      return x;
  }
}

function lerpAngleDeg(a: number, b: number, t: number): number {
  const diff = ((((b - a) % 360) + 540) % 360) - 180;
  return a + diff * t;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function interpolateElementAtTime<T extends SceneElement>(
  element: T,
  keyframes: Keyframe[],
  time: number
): T {
  const tracks = keyframes
    .filter((k) => k.elementId === element.id)
    .sort((a, b) => a.time - b.time);

  if (tracks.length === 0) return element;

  if (time <= tracks[0].time) {
    const k = tracks[0];
    return applyKeyframeValues(element, k);
  }

  const last = tracks[tracks.length - 1];
  if (time >= last.time) {
    return applyKeyframeValues(element, last);
  }

  let prev = tracks[0];
  let next = last;
  for (let i = 0; i < tracks.length - 1; i++) {
    if (time >= tracks[i].time && time <= tracks[i + 1].time) {
      prev = tracks[i];
      next = tracks[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, next.time - prev.time);
  const rawT = (time - prev.time) / span;
  const easedT = applyEasing(rawT, next.easing);

  const interpolated: SceneElement = {
    ...element,
    x: lerp(prev.x, next.x, easedT),
    y: lerp(prev.y, next.y, easedT),
    z: lerp(prev.z, next.z, easedT),
    rotation: lerpAngleDeg(prev.rotation, next.rotation, easedT),
  };

  if (interpolated.kind === 'camera') {
    interpolated.tilt = lerp(prev.tilt ?? interpolated.tilt, next.tilt ?? interpolated.tilt, easedT);
    interpolated.focalLength = lerp(
      prev.focalLength ?? interpolated.focalLength,
      next.focalLength ?? interpolated.focalLength,
      easedT
    );
    interpolated.focusDistance = lerp(
      prev.focusDistance ?? interpolated.focusDistance,
      next.focusDistance ?? interpolated.focusDistance,
      easedT
    );
  } else if (interpolated.kind === 'light') {
    interpolated.tilt = lerp(prev.tilt ?? interpolated.tilt, next.tilt ?? interpolated.tilt, easedT);
    interpolated.intensity = lerp(
      prev.intensity ?? interpolated.intensity,
      next.intensity ?? interpolated.intensity,
      easedT
    );
  } else if (interpolated.kind === 'actor') {
    // Hold the previous keyframe's action until reaching the next keyframe
    if (prev.pose !== undefined) {
      interpolated.pose = rawT >= 0.999 && next.pose !== undefined ? next.pose : prev.pose;
    } else if (next.pose !== undefined && rawT >= 0.999) {
      interpolated.pose = next.pose;
    }
  }

  return interpolated as T;
}

function applyKeyframeValues<T extends SceneElement>(element: T, k: Keyframe): T {
  const out: SceneElement = {
    ...element,
    x: k.x,
    y: k.y,
    z: k.z,
    rotation: k.rotation,
  };
  if (out.kind === 'camera') {
    if (k.tilt !== undefined) out.tilt = k.tilt;
    if (k.focalLength !== undefined) out.focalLength = k.focalLength;
    if (k.focusDistance !== undefined) out.focusDistance = k.focusDistance;
  } else if (out.kind === 'light') {
    if (k.tilt !== undefined) out.tilt = k.tilt;
    if (k.intensity !== undefined) out.intensity = k.intensity;
  } else if (out.kind === 'actor') {
    if (k.pose !== undefined) out.pose = k.pose;
  }
  return out as T;
}

/**
 * Evaluates all scene elements at a given playhead time, including
 * camera parent-locking (e.g., camera rigged to a moving car or actor).
 */
export function evaluateSceneAtTime(
  project: PrevisProject,
  time: number
): SceneElement[] {
  const baseEval = project.elements.map((el) =>
    interpolateElementAtTime(el, project.keyframes, time)
  );

  // Resolve parent lock deltas (compare parent evaluated pos vs parent base pos)
  const baseMap = new Map(project.elements.map((el) => [el.id, el]));
  const evalMap = new Map(baseEval.map((el) => [el.id, el]));

  return baseEval.map((el) => {
    if (el.kind === 'camera' && el.lockedToId) {
      const parentBase = baseMap.get(el.lockedToId);
      const parentEval = evalMap.get(el.lockedToId);
      if (parentBase && parentEval) {
        const dx = parentEval.x - parentBase.x;
        const dy = parentEval.y - parentBase.y;
        const dz = parentEval.z - parentBase.z;
        const dRot = parentEval.rotation - parentBase.rotation;

        // Rotate local offset around parent center
        const relX = el.x - parentBase.x;
        const relZ = el.z - parentBase.z;
        const rad = (dRot * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        return {
          ...el,
          x: parentEval.x + (relX * cos - relZ * sin),
          y: el.y + dy,
          z: parentEval.z + (relX * sin + relZ * cos),
          rotation: el.rotation + dRot,
        };
      }
    }
    return el;
  });
}

export function formatTimecode(seconds: number, fps: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const frames = Math.floor((clamped % 1) * fps);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}
