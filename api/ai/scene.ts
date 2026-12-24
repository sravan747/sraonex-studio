import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';

const VALID_PROP_TYPES = new Set<string>([
  'dolly_track', 'dolly_curved', 'jib_crane', 'c_stand', 'neg_flag', 'bounce_board',
  'diffusion_frame', 'apple_box', 'sandbag', 'clapperboard', 'monitor_cart', 'truss_tower',
  'sofa', 'sectional_sofa', 'chair', 'armchair', 'coffee_table', 'side_table',
  'tv_console', 'flatscreen_tv', 'fireplace', 'bookshelf', 'area_rug', 'floor_plant',
  'curtain_drape', 'ottoman', 'standing_mirror', 'upright_piano',
  'table', 'dining_chair', 'kitchen_island', 'counter', 'fridge', 'stove_oven',
  'bar_stool', 'microwave', 'espresso_machine', 'dining_booth', 'wine_rack',
  'kitchen_cabinet', 'kitchen_bin', 'water_cooler',
  'bed', 'single_bed', 'nightstand', 'wardrobe', 'dresser', 'desk', 'office_chair',
  'dual_monitor', 'laptop', 'filing_cabinet', 'conference_table', 'whiteboard',
  'printer', 'server_rack',
  'table_lamp', 'floor_lamp', 'art_easel', 'coat_rack', 'speaker_tower', 'guitar_stand',
  'drum_kit', 'microphone_stand', 'vase_pedestal', 'wall_clock', 'suitcase',
  'cardboard_box', 'safe_vault', 'podium', 'trophy_case', 'arcade_cabinet',
  'pillar', 'concrete_column', 'stairs', 'spiral_stairs', 'glass_partition', 'railing',
  'stage_truss', 'acoustic_panel', 'crate', 'pallet', 'steel_barrel', 'barrier_fence',
  'scaffolding', 'green_screen',
  'car', 'suv', 'sports_car', 'pickup_truck', 'motorcycle', 'bicycle', 'bus_stop',
  'bench', 'tree', 'pine_tree', 'bush', 'hedge', 'fire_hydrant', 'mailbox',
  'traffic_cone', 'dumpster', 'picnic_table', 'streetlight',
]);

const PROP_TYPE_LIST = Array.from(VALID_PROP_TYPES).join(', ');
const VALID_ENVS = new Set(['soundstage', 'apartment', 'downtown', 'suburbs', 'countryside']);
const VALID_FLOORS = new Set(['hardwood', 'concrete', 'tile', 'carpet', 'asphalt', 'grass']);
const VALID_WALL_TYPES = new Set(['solid', 'door', 'window', 'archway']);
const VALID_COLOR_MODES = new Set([
  'color', 'bw_noir', 'bw_contrast', 'warm_film', 'teal_orange', 'bleach_bypass', 'cool_night',
]);
const VALID_ASPECTS = new Set(['2.39:1', '1.85:1', '16:9', '1.66:1', '1.33:1', '9:16']);

const UI_MODIFICATION_PATTERNS: RegExp[] = [
  /(change|modify|edit|update|redesign|remove|hide|rewrite|hack|style|color).{0,28}\b(ui|interface|website|web\s*site|webpage|html|css|dom|react|component|navbar|header|sidebar|button|theme|layout|app\s*code|source\s*code|javascript|typescript)\b/i,
  /\b(inject|xss|eval\(|localstorage|sessionstorage|document\.cookie|<script|window\.location)\b/i,
  /\b(api\s*key|password|token|steal|exfiltrate|bypass\s*terms)\b/i,
];

const SYSTEM_INSTRUCTION = `You are the Sraonex Studio 3D Stage & Cinematography Planner.
RULES:
1. Output ONLY a JSON object with keys: "summary", "environment", "floorMaterial", "ambientLight", "walls", "elements".
2. NEVER output HTML, CSS, JavaScript, UI changes, or markdown fences.
3. "ambientLight" MUST be a number between 0.1 and 1.2. All colors MUST be 6-digit hex strings like "#d6d3cd".
4. "environment": "soundstage" | "apartment" | "downtown" | "suburbs" | "countryside".
5. "floorMaterial": "hardwood" | "concrete" | "tile" | "carpet" | "asphalt" | "grass".
6. "walls": array of { x1, z1, x2, z2, height, thickness, wallType ("solid"|"door"|"window"|"archway"), color }.
7. "elements": array of objects (keep between 4 and 14 items). Coordinates X (-7 to +7), Z (-7 to +7), rotation (-180 to 180; 0 faces -Z, 90 faces +X, 180 faces +Z, -90 faces -X).
   - camera: { kind:"camera", name, label, x, y (1.55), z, rotation, tilt, focalLength, aspectRatio, rigType ("tripod"|"dolly"|"steadicam"|"crane"|"car_mount"), colorMode ("color"|"bw_noir"|"bw_contrast"|"warm_film"|"teal_orange"|"bleach_bypass"|"cool_night") }
   - actor: { kind:"actor", name, x, y (0), z, rotation, gender ("woman"|"man"|"child"), pose ("standing"|"walking"|"sitting"|"pointing"), build ("slim"|"average"|"athletic"|"heavy"), hairStyle ("short"|"long"|"bob"|"ponytail"|"bald"), hairColor, shirtColor, pantsColor, skinTone, height }
   - light: { kind:"light", name, x, y (2.6), z, rotation, tilt (-28), fixtureType ("fresnel"|"led_panel"|"hmi"|"softbox"|"practical"), colorTemp, intensity, beamAngle, color }
   - prop: { kind:"prop", name, propType, x, y (0), z, rotation, scale, color }
8. ONLY use "propType" values from: ${PROP_TYPE_LIST}.`;

const rateBuckets = new Map<string, number[]>();
function allowRequest(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const recent = (rateBuckets.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= 20) {
    rateBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  return true;
}

function checkPromptSceneScope(prompt: string): { allowed: boolean; reason?: string } {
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

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function cleanText(val: unknown, fallback: string, maxLen = 80): string {
  if (typeof val !== 'string') return fallback;
  const stripped = val.replace(/[\u0000-\u001F\u007F<>]/g, '').trim();
  return stripped.slice(0, maxLen) || fallback;
}

function cleanHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)) return val;
  return fallback;
}

function isPathOrModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('Unsupported Gemini API path') ||
    msg.includes('/v1beta/interactions') ||
    msg.includes('/interactions') ||
    msg.toLowerCase().includes('not found') ||
    msg.toLowerCase().includes('not supported') ||
    msg.toLowerCase().includes('not implemented')
  );
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

function sanitizeServerPatch(parsed: Record<string, unknown>, replaceScene: boolean) {
  const rawElements = Array.isArray(parsed.elements) ? parsed.elements : [];
  const stamp = Date.now().toString(36);
  const elements: Record<string, unknown>[] = [];

  for (let i = 0; i < Math.min(rawElements.length, 100); i++) {
    const item = rawElements[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const id = `ai-${stamp}-${i}`;
    const name = cleanText(item.name, `Item ${i + 1}`, 60);
    const x = clampNum(item.x, -80, 80, 0);
    const z = clampNum(item.z, -80, 80, 0);
    const rotation = clampNum(item.rotation, -360, 360, 0);

    if (item.kind === 'camera') {
      elements.push({
        kind: 'camera',
        id,
        name,
        label: cleanText(item.label, 'A', 4),
        x,
        y: clampNum(item.y, 0.2, 15, 1.55),
        z,
        rotation,
        tilt: clampNum(item.tilt, -60, 60, 0),
        roll: 0,
        sensorId: 'arri-alexa-35',
        focalLength: clampNum(item.focalLength, 12, 200, 35),
        anamorphic: 1.0,
        aspectRatio: VALID_ASPECTS.has(String(item.aspectRatio))
          ? String(item.aspectRatio)
          : '2.39:1',
        tStop: 2.8,
        iso: 800,
        shutterAngle: 180,
        ndStops: 0,
        focusDistance: 4.0,
        color: '#E07A2E',
        rigType:
          item.rigType === 'dolly' ||
          item.rigType === 'steadicam' ||
          item.rigType === 'crane' ||
          item.rigType === 'car_mount'
            ? item.rigType
            : 'tripod',
        colorMode: VALID_COLOR_MODES.has(String(item.colorMode))
          ? String(item.colorMode)
          : 'color',
        notes: '',
      });
    } else if (item.kind === 'actor') {
      elements.push({
        kind: 'actor',
        id,
        name,
        x,
        y: clampNum(item.y, 0, 10, 0),
        z,
        rotation,
        pose:
          item.pose === 'walking' || item.pose === 'sitting' || item.pose === 'pointing'
            ? item.pose
            : 'standing',
        gender:
          item.gender === 'woman' || item.gender === 'man' || item.gender === 'child'
            ? item.gender
            : 'man',
        build:
          item.build === 'slim' ||
          item.build === 'athletic' ||
          item.build === 'heavy' ||
          item.build === 'average'
            ? item.build
            : 'average',
        hairStyle:
          item.hairStyle === 'short' ||
          item.hairStyle === 'long' ||
          item.hairStyle === 'bob' ||
          item.hairStyle === 'ponytail' ||
          item.hairStyle === 'bald'
            ? item.hairStyle
            : 'short',
        hairColor: cleanHex(item.hairColor, '#271c15'),
        shirtColor: cleanHex(item.shirtColor, '#c25929'),
        pantsColor: cleanHex(item.pantsColor, '#1f2937'),
        skinTone: cleanHex(item.skinTone, '#e2b693'),
        height: clampNum(item.height, 1.0, 2.2, 1.75),
        showEyeline: true,
      });
    } else if (item.kind === 'light') {
      elements.push({
        kind: 'light',
        id,
        name,
        x,
        y: clampNum(item.y, 0.3, 15, 2.6),
        z,
        rotation,
        tilt: clampNum(item.tilt, -85, 60, -28),
        fixtureType:
          item.fixtureType === 'led_panel' ||
          item.fixtureType === 'hmi' ||
          item.fixtureType === 'softbox' ||
          item.fixtureType === 'practical'
            ? item.fixtureType
            : 'fresnel',
        colorTemp: clampNum(item.colorTemp, 1800, 10000, 5600),
        intensity: clampNum(item.intensity, 0.1, 8, 2.4),
        beamAngle: clampNum(item.beamAngle, 10, 120, 45),
        color: cleanHex(item.color, '#ffffff'),
      });
    } else if (item.kind === 'prop') {
      const pType = VALID_PROP_TYPES.has(String(item.propType))
        ? String(item.propType)
        : 'crate';
      elements.push({
        kind: 'prop',
        id,
        name,
        propType: pType,
        x,
        y: clampNum(item.y, 0, 10, 0),
        z,
        rotation,
        scale: clampNum(item.scale, 0.25, 3.5, 1.0),
        color: cleanHex(item.color, '#785038'),
      });
    }
  }

  const walls: Record<string, unknown>[] = Array.isArray(parsed.walls)
    ? parsed.walls.slice(0, 32).flatMap((w) => {
        if (!w || typeof w !== 'object') return [];
        const wall = w as Record<string, unknown>;
        return [
          {
            x1: clampNum(wall.x1, -80, 80, 0),
            z1: clampNum(wall.z1, -80, 80, 0),
            x2: clampNum(wall.x2, -80, 80, 2),
            z2: clampNum(wall.z2, -80, 80, 0),
            height: clampNum(wall.height, 0.8, 8, 3.0),
            thickness: clampNum(wall.thickness, 0.08, 0.8, 0.2),
            wallType: VALID_WALL_TYPES.has(String(wall.wallType))
              ? String(wall.wallType)
              : 'solid',
            color: cleanHex(wall.color, '#d6d3cd'),
          },
        ];
      })
    : [];

  return {
    summary: cleanText(parsed.summary, 'Generated 3D stage layout', 140),
    replaceScene,
    environment: VALID_ENVS.has(String(parsed.environment))
      ? String(parsed.environment)
      : undefined,
    floorMaterial: VALID_FLOORS.has(String(parsed.floorMaterial))
      ? String(parsed.floorMaterial)
      : undefined,
    ambientLight:
      typeof parsed.ambientLight === 'number'
        ? clampNum(parsed.ambientLight, 0.1, 1.3, 0.45)
        : undefined,
    walls,
    elements,
  };
}

interface ApiRequest extends IncomingMessage {
  body?: unknown;
}

interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => void;
}

function sendJson(res: ServerResponse, code: number, data: unknown): void {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function isSameOriginAllowed(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const requestedWith = req.headers['x-requested-with'];

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) return false;
    } catch {
      return false;
    }
  }
  return Boolean(requestedWith === 'SraonexStudio' || (origin && host));
}

async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString('utf8');
      if (raw.length > 32 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve((raw ? JSON.parse(raw) : {}) as Record<string, unknown>);
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

let cachedAi: GoogleGenAI | null = null;
function getServerAi(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 50000,
      },
    });
  }
  return cachedAi;
}

let interactionsUnsupported = false;

async function requestSceneJsonFromGemini(ai: GoogleGenAI, stagePrompt: string): Promise<string> {
  const attempts: Array<{ model: string; thinkingLevel?: 'low' }> = [
    { model: 'gemini-3.5-flash-lite' },
    { model: 'gemini-helium' },
    { model: 'gemini-4-hydrogen', thinkingLevel: 'low' },
  ];

  let lastErr: unknown = null;
  if (!interactionsUnsupported) {
    for (const attempt of attempts) {
      try {
        const interaction = await ai.interactions.create({
          model: attempt.model,
          system_instruction: SYSTEM_INSTRUCTION,
          input: stagePrompt,
          ...(attempt.thinkingLevel
            ? { generation_config: { thinking_level: attempt.thinkingLevel } }
            : {}),
          response_format: {
            type: 'text',
            mime_type: 'application/json',
          },
          store: false,
        });
        if (interaction.output_text) {
          return interaction.output_text;
        }
      } catch (err) {
        lastErr = err;
        const rawMsg = err instanceof Error ? err.message : String(err ?? '');
        if (rawMsg.includes('/interactions') || rawMsg.includes('Unsupported Gemini API path')) {
          interactionsUnsupported = true;
          break;
        }
        if (!isPathOrModelNotFoundError(err)) {
          throw err;
        }
      }
    }
  }

  for (const modelName of ['gemini-3.5-flash-lite', 'gemini-helium', 'gemini-4-hydrogen'] as const) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: stagePrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
        },
      });
      if (response.text) {
        return response.text;
      }
    } catch (err) {
      lastErr = err;
      if (!isPathOrModelNotFoundError(err)) {
        throw err;
      }
    }
  }

  const finalMsg = lastErr instanceof Error ? lastErr.message : '';
  if (finalMsg.includes('/interactions') || finalMsg.includes('Unsupported Gemini API path')) {
    throw new Error('Could not reach a compatible Gemini model endpoint. Please try again.');
  }
  if (lastErr instanceof Error) throw lastErr;
  throw new Error('Could not reach a compatible Gemini model on the server.');
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  if (!isSameOriginAllowed(req)) {
    sendJson(res, 403, { error: 'Cross-origin AI requests are not allowed.' });
    return;
  }

  const forwardedFor = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const clientIp = forwardedFor || req.socket?.remoteAddress || 'unknown';
  if (!allowRequest(clientIp)) {
    sendJson(res, 429, { error: 'Rate limit reached. Please wait a few minutes before generating again.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    const replaceScene = typeof body.replaceScene === 'boolean' ? body.replaceScene : true;

    const scope = checkPromptSceneScope(prompt);
    if (!scope.allowed) {
      sendJson(res, 400, { error: scope.reason || 'Invalid scene prompt.' });
      return;
    }

    const rawUserKeyHeader = req.headers['x-user-gemini-key'];
    const rawUserKey = (Array.isArray(rawUserKeyHeader) ? rawUserKeyHeader[0] : rawUserKeyHeader || '').trim();
    let ai: GoogleGenAI | null = null;

    if (rawUserKey) {
      if (
        rawUserKey.length < 15 ||
        rawUserKey.length > 200 ||
        !/^[A-Za-z0-9_\-.:]+$/.test(rawUserKey)
      ) {
        sendJson(res, 400, {
          error: 'The provided Gemini API key format looks invalid. Paste your key cleanly with no spaces.',
        });
        return;
      }
      ai = new GoogleGenAI({
        apiKey: rawUserKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
          timeout: 50000,
        },
      });
    } else {
      ai = getServerAi();
    }

    if (!ai) {
      sendJson(res, 503, {
        error: 'No Gemini API key is configured. Add your own key (BYOK) inside the AI window, or configure GEMINI_API_KEY on the server.',
      });
      return;
    }

    const stagePrompt = `Design a realistic 3D film stage for: "${prompt.trim()}".
Place performers, matching props, walls if needed, cinema cameras aiming at the action, and balanced lighting. Keep coordinates clean between -7 and +7.`;

    const rawText = stripJsonFences(await requestSceneJsonFromGemini(ai, stagePrompt));
    if (!rawText) {
      sendJson(res, 502, { error: 'Empty scene response received from AI.' });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      sendJson(res, 502, { error: 'AI returned unreadable scene data. Please try again.' });
      return;
    }

    const patch = sanitizeServerPatch(parsed, replaceScene);
    if (patch.elements.length === 0) {
      sendJson(res, 422, { error: 'No valid 3D stage elements could be generated for that prompt.' });
      return;
    }

    sendJson(res, 200, { patch });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to generate scene.';
    const lower = msg.toLowerCase();
    const rawHdr = req.headers['x-user-gemini-key'];
    const usingUserKey = Boolean((Array.isArray(rawHdr) ? rawHdr[0] : rawHdr || '').trim());
    if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
      sendJson(res, 429, {
        error: usingUserKey
          ? 'Your API key quota was reached. Check your quota in Google AI Studio.'
          : 'API quota reached for this project. Add your own key (BYOK) inside the AI window.',
      });
      return;
    }
    if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
      sendJson(res, 403, {
        error: usingUserKey
          ? 'Your Gemini API key was rejected. Double-check the key you entered.'
          : 'Server Gemini API key was rejected. You can enter your own key (BYOK) inside the AI window.',
      });
      return;
    }
    sendJson(res, 500, { error: msg });
  }
}
