import {
  AiScenePatch,
  EnvironmentPreset,
  FloorMaterial,
  SceneElement,
  WallSegment,
} from '../types/previs';
import {
  clampNum,
  cleanText,
  sanitizeSceneElementsList,
  sanitizeWallSegment,
} from './storage';

const UI_MODIFICATION_PATTERNS: RegExp[] = [
  /(change|modify|edit|update|redesign|remove|hide|rewrite|hack|style|color).{0,28}\b(ui|interface|website|web\s*site|webpage|html|css|dom|react|component|navbar|header|sidebar|button|theme|layout|app\s*code|source\s*code|javascript|typescript)\b/i,
  /\b(inject|xss|eval\(|localstorage|sessionstorage|document\.cookie|<script|window\.location)\b/i,
  /\b(api\s*key|password|token|steal|exfiltrate|bypass\s*terms)\b/i,
];

export function checkPromptSceneScope(prompt: string): { allowed: boolean; reason?: string } {
  const trimmed = prompt.trim();
  if (trimmed.length < 4) {
    return {
      allowed: false,
      reason: 'Enter a description of the 3D scene, actors, props, lighting, or cameras.',
    };
  }
  if (trimmed.length > 800) {
    return { allowed: false, reason: 'Prompt exceeds 800 character limit.' };
  }
  for (const pat of UI_MODIFICATION_PATTERNS) {
    if (pat.test(trimmed)) {
      return {
        allowed: false,
        reason:
          'Scene-only restriction: prompts can only build or edit 3D sets, walls, props, actors, lighting, and cameras.',
      };
    }
  }
  return { allowed: true };
}

const VALID_ENVS = new Set<EnvironmentPreset>([
  'soundstage',
  'apartment',
  'downtown',
  'suburbs',
  'countryside',
]);
const VALID_FLOORS = new Set<FloorMaterial>([
  'hardwood',
  'concrete',
  'tile',
  'carpet',
  'asphalt',
  'grass',
]);

export async function generateSceneViaServer(params: {
  prompt: string;
  replaceScene: boolean;
  apiKey?: string;
}): Promise<AiScenePatch> {
  const scope = checkPromptSceneScope(params.prompt);
  if (!scope.allowed) {
    throw new Error(scope.reason || 'Request rejected.');
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 60000);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'SraonexStudio',
  };
  const trimmedKey = params.apiKey?.trim();
  if (trimmedKey) {
    headers['X-User-Gemini-Key'] = trimmedKey;
  }

  let res: Response;
  try {
    res = await fetch('/api/ai/scene', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        prompt: params.prompt.trim(),
        replaceScene: params.replaceScene,
      }),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Scene generation timed out. Check your API key and connection, then try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }

  const payload = (await res.json().catch(() => ({}))) as {
    patch?: Record<string, unknown>;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(payload.error || `Server error (${res.status}) while generating scene.`);
  }

  const rawPatch = payload.patch;
  if (!rawPatch || typeof rawPatch !== 'object') {
    throw new Error('Server returned an empty scene layout.');
  }

  const rawElements = Array.isArray(rawPatch.elements) ? rawPatch.elements : [];
  const stampedElements = rawElements.map((el, idx) => ({
    ...(el as Record<string, unknown>),
    id: `ai-${Date.now().toString(36)}-${idx}`,
  }));
  const elements: SceneElement[] = sanitizeSceneElementsList(stampedElements);

  if (elements.length === 0) {
    throw new Error('No valid 3D scene items were created for that prompt.');
  }

  const walls: Omit<WallSegment, 'id'>[] = Array.isArray(rawPatch.walls)
    ? rawPatch.walls
        .slice(0, 32)
        .map((w, i) => sanitizeWallSegment(w, i))
        .filter((w): w is WallSegment => w !== null)
        .map(({ id: _id, ...rest }) => rest)
    : [];

  return {
    summary: cleanText(rawPatch.summary, 'Generated 3D stage layout', 140),
    replaceScene: Boolean(rawPatch.replaceScene),
    environment: VALID_ENVS.has(rawPatch.environment as EnvironmentPreset)
      ? (rawPatch.environment as EnvironmentPreset)
      : undefined,
    floorMaterial: VALID_FLOORS.has(rawPatch.floorMaterial as FloorMaterial)
      ? (rawPatch.floorMaterial as FloorMaterial)
      : undefined,
    ambientLight:
      typeof rawPatch.ambientLight === 'number'
        ? clampNum(rawPatch.ambientLight, 0.1, 1.3, 0.45)
        : undefined,
    walls,
    elements,
  };
}
