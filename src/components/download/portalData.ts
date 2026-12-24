import blockingImg from '../../assets/images/sraonex_blender_blocking_1797869359266.jpg';
import opticsImg from '../../assets/images/sraonex_camera_optics_1797869364302.jpg';
import gradingImg from '../../assets/images/sraonex_color_grading_1797869364480.jpg';
import collabImg from '../../assets/images/sraonex_live_collab_1797869363774.jpg';

export type PlatformId = 'windows' | 'macos' | 'linux';
export type ShortcutCategory = 'all' | 'viewport' | 'transform' | 'timeline';

export const APP_VERSION = '1.0.2';

export interface InstallerItem {
  id: string;
  label: string;
  format: string;
  arch: string;
  fileName: string;
  note: string;
  installTip?: (file: string) => string;
}

export const PLATFORM_META: Record<
  PlatformId,
  {
    name: string;
    shortName: string;
    requirements: string[];
    verifyCmd: (file: string) => string;
    installers: InstallerItem[];
  }
> = {
  windows: {
    name: 'Windows',
    shortName: 'Windows',
    requirements: [
      'Windows 10 or Windows 11 (64-bit)',
      '8 GB RAM recommended for dense Blender .glb imports',
      'WebGL 2 compatible GPU (Intel Iris, AMD Radeon, or NVIDIA)',
      'Per-user setup — asks Terms & Conditions without requiring admin access',
    ],
    verifyCmd: (file) => `Get-FileHash .\\${file} -Algorithm SHA256`,
    installers: [
      {
        id: 'win-nsis',
        label: 'Windows Setup Installer',
        format: '.exe (NSIS)',
        arch: 'x64',
        fileName: `Sraonex-Studio-${APP_VERSION}-win-x64.exe`,
        note: 'Guided installer with Terms & Conditions screen, install folder choice, Start Menu shortcut, and safe per-user mode.',
      },
      {
        id: 'win-zip',
        label: 'Windows Portable Archive',
        format: '.zip',
        arch: 'x64',
        fileName: `Sraonex-Studio-${APP_VERSION}-win-x64.zip`,
        note: 'Extract to any drive or USB stick and launch without touching system folders.',
      },
    ],
  },
  macos: {
    name: 'macOS',
    shortName: 'macOS',
    requirements: [
      'macOS 12 Monterey or newer',
      'Apple Silicon (M1–M4) or Intel x64 Mac',
      'Built-in Metal-capable GPU (all supported Macs)',
      'Hardened Runtime with optional camera/mic prompt only for Live Rooms',
    ],
    verifyCmd: (file) => `shasum -a 256 ${file}`,
    installers: [
      {
        id: 'mac-arm',
        label: 'macOS (Apple Silicon)',
        format: '.dmg',
        arch: 'arm64',
        fileName: `Sraonex-Studio-${APP_VERSION}-mac-arm64.dmg`,
        note: 'Native build for M1, M2, M3, and M4 MacBook, Mac mini, iMac, and Mac Studio.',
      },
    ],
  },
  linux: {
    name: 'Linux',
    shortName: 'Linux',
    requirements: [
      '64-bit x86_64 Linux (glibc 2.31 or newer)',
      'Ubuntu 22.04+, Fedora 38+, Debian 12+, or Arch Linux',
      'OpenGL 3.3 / WebGL 2 compatible driver (Mesa or proprietary)',
      'No root permission needed for portable AppImage',
    ],
    verifyCmd: (file) => `sha256sum ${file}`,
    installers: [
      {
        id: 'linux-appimage',
        label: 'Linux AppImage',
        format: '.AppImage',
        arch: 'x64',
        fileName: `Sraonex-Studio-${APP_VERSION}-linux-x86_64.AppImage`,
        note: 'Self-contained executable — mark executable once and run on almost any Linux distro.',
        installTip: (file) => `chmod +x ${file} && ./${file}`,
      },
      {
        id: 'linux-deb',
        label: 'Debian / Ubuntu Package',
        format: '.deb',
        arch: 'x64',
        fileName: `Sraonex-Studio-${APP_VERSION}-linux-amd64.deb`,
        note: 'Installs cleanly via apt with application menu entry and safe uninstall.',
        installTip: (file) => `sudo apt install ./${file}`,
      },
    ],
  },
};

export interface WorkflowChapter {
  id: string;
  num: string;
  title: string;
  shortLabel: string;
  image: string;
  imageAlt: string;
  caption: string;
  summary: string;
  points: string[];
  meta: string[];
  keys: string[];
}

export const WORKFLOW_CHAPTERS: WorkflowChapter[] = [
  {
    id: 'blocking',
    num: '01',
    title: 'Set blocking & direct Blender import',
    shortLabel: 'Set blocking',
    image: blockingImg,
    imageAlt: 'High-angle 3D film soundstage showing matte wooden walls, grid floor, poseable actor mannequins, and a warm amber key light',
    caption: 'Build rooms from a 2D floor plan or import custom .glb, .gltf, .obj, and .stl models.',
    summary:
      'Draw walls, doors, windows, and roads in top-down plan view, then step into 3D to pose actors, drop primitives, and adjust non-uniform scale or rotation with gizmos familiar to any Blender artist. Imported meshes are centered, grounded, and stored locally — external texture URLs are blocked during parsing for safety.',
    points: [
      '8 primitives plus poseable actors with head and shoulder proportion sliders',
      'Local import for .glb, .gltf, .obj, and .stl assets up to 25 MB each',
      'PBR overrides for metalness, roughness, opacity, and wireframe shading',
    ],
    meta: ['GLB / GLTF / OBJ / STL', '25 MB per asset', 'IndexedDB local store'],
    keys: ['G', 'E', 'S', 'Z'],
  },
  {
    id: 'optics',
    num: '02',
    title: 'Multiple camera bodies, ratios & timelines',
    shortLabel: 'Cameras & ratios',
    image: opticsImg,
    imageAlt: 'Close-up documentary photo of a cinema prime lens and follow focus mounted on a heavy metal dolly inside a lit soundstage',
    caption: 'Switch between 8 camera rigs and 13 aspect ratios across timelines from 1 to 600 seconds.',
    summary:
      'Drop Cinema 35mm, Anamorphic 2x, IMAX 70mm, Super 16mm, DSLR 3:2, Vertical Phone 9:16, Drone Aerial, or Action/CCTV cameras into the same scene. Frame with 13 real aspect ratios — from 2.76:1 Ultra Panavision and 2.39:1 Scope down to 1:1 Square and 9:16 Reels — and animate keyframes along a custom 1–600 second timeline.',
    points: [
      '8 ready-to-drop camera bodies with authentic sensor dimensions and focal presets',
      '13 aspect ratios including 2.76:1, 2.39:1, 1.85:1, 1.43:1 IMAX, 4:3, 1:1, 4:5, and 9:16',
      'Keyframed lens zoom, pan, tilt, roll, and dolly moves up to 10 minutes long',
    ],
    meta: ['8 camera types', '13 aspect ratios', '1–600 s timeline'],
    keys: ['K', 'Space', '←', '→'],
  },
  {
    id: 'grading',
    num: '03',
    title: 'Lighting, color looks & printable shot lists',
    shortLabel: 'Lighting & boards',
    image: gradingImg,
    imageAlt: 'Film director edit suite at night with warm brass desk lamp, dark monitor displaying a lit 3D interior room, and pencil storyboard notebook',
    caption: 'Shape shadows, dial film looks, and export watermark-free shot lists before shoot day.',
    summary:
      'Place Fresnel, HMI, LED panel, softbox, or practical lamps to preview contrast and warm/cool separation. Test color looks like Noir B&W, Warm Film, Teal & Orange, or Bleach Bypass, then capture crisp shot lists and portable JSON files ready to share with your gaffer or AD.',
    points: [
      'Live exposure, contrast, saturation, temperature, vignette, and film grain controls',
      'Side-by-side 2D floor plan and 3D camera monitor views',
      'Zero watermarks on printed shot lists and saved project files',
    ],
    meta: ['7 color looks', 'Printable shot list', 'Portable JSON projects'],
    keys: ['V', 'W', 'R', 'M'],
  },
  {
    id: 'collab',
    num: '04',
    title: 'Offline by default, Live Rooms when you want',
    shortLabel: 'Offline & rooms',
    image: collabImg,
    imageAlt: 'Cinematographer and director reviewing printed storyboard sheets and a lit 3D interior set on a laptop under a warm studio lamp',
    caption: 'Work solo without Wi-Fi, or invite your crew into a host-controlled Live Studio Room.',
    summary:
      'Open the desktop app on a plane or remote location and keep working smoothly offline. Whenever you want feedback from a director, DP, or friend, start a Live Room with encrypted WebRTC voice/video, chat, and host-approved edit permissions — free with no account required.',
    points: [
      'Full offline blocking, import, timeline playback, and JSON saving',
      'Host approves or pauses edit requests in real time during crew reviews',
      'Optional Gemini BYOK key stays strictly on your own computer',
    ],
    meta: ['Host-approved editing', 'BYOK local key', 'No forced signup'],
    keys: ['Ctrl + D', 'Del', '?'],
  },
];

export interface LearnLesson {
  id: string;
  num: string;
  title: string;
  duration: string;
  level: string;
  goal: string;
  steps: { heading: string; detail: string }[];
  practice: string;
  shortcuts: string[];
}

export const LEARN_LESSONS: LearnLesson[] = [
  {
    id: 'first-scene',
    num: '01',
    title: 'Build your first room & dialogue shot',
    duration: '4 min',
    level: 'Beginner',
    goal: 'Create walls, place two actors, drop a camera, and frame your opening wide shot.',
    steps: [
      {
        heading: 'Sketch the room perimeter',
        detail: 'Press W in the 2D Floor Plan to draw four connected walls. Switch wall type to Door or Window to punch practical openings.',
      },
      {
        heading: 'Drop cast & furniture',
        detail: 'Add Woman, Man, or Child actors from the left panel and drag props from the asset catalog to establish a realistic conversation axis.',
      },
      {
        heading: 'Place your camera & check the monitor',
        detail: 'Pick Cinema 35mm or Anamorphic 2x under Cameras & Cast, aim the cone toward your actors, and press V to fine-tune position and rotation.',
      },
    ],
    practice: 'Try switching the camera from 35mm to 85mm and watch how background compression separates your lead actor from the back wall.',
    shortcuts: ['W', 'V', 'Alt + Drag'],
  },
  {
    id: 'cameras-ratios',
    num: '02',
    title: 'Pick the right camera type & aspect ratio',
    duration: '5 min',
    level: 'Beginner',
    goal: 'Match your framing to theatrical cinema, IMAX, documentary 16mm, or vertical social video.',
    steps: [
      {
        heading: 'Select a camera body preset',
        detail: 'Every camera button spawns real sensor dimensions: Cinema 35mm (2.39:1), IMAX 70mm (1.43:1), Super 16mm (1.66:1), DSLR (1.50:1), Phone (9:16), Drone Aerial (16:9), or Action/CCTV (4:3).',
      },
      {
        heading: 'Adjust aspect ratio & anamorphic squeeze',
        detail: 'Open the Inspector panel to swap between all 13 aspect ratios (2.76:1 Ultra Panavision to 9:16 Vertical) and test 1.33x, 1.8x, or 2.0x anamorphic horizontal FOV.',
      },
      {
        heading: 'Compare multiple angles',
        detail: 'Add A-Cam (wide master), B-Cam (close-up), and C-Cam (vertical reel crop) so one lighting setup covers every delivery format.',
      },
    ],
    practice: 'Drop a Phone 9:16 camera beside an Anamorphic 2x camera facing the same desk scene to verify social-safe framing.',
    shortcuts: ['Ctrl + D', 'Z'],
  },
  {
    id: 'blender-import',
    num: '03',
    title: 'Import custom props from Blender safely',
    duration: '6 min',
    level: 'Intermediate',
    goal: 'Export clean .glb meshes from Blender and tweak transforms & PBR shading inside Sraonex.',
    steps: [
      {
        heading: 'Export compact binary .glb from Blender',
        detail: 'In Blender choose File → Export → glTF 2.0 (.glb), enable Selected Objects + Apply Modifiers, and keep file size under 25 MB.',
      },
      {
        heading: 'Load into Sraonex Studio',
        detail: 'Click Import Blender in the studio sidebar. Files stay inside your device IndexedDB, and external texture URLs are automatically blocked for security.',
      },
      {
        heading: 'Position & shade with viewport gizmos',
        detail: 'In 3D Orbit mode press G (Move), E (Rotate), or S (Scale) to snap your hero asset onto the floor, then fine-tune metalness, roughness, or wireframe mode (Z).',
      },
    ],
    practice: 'Import a chair or vehicle .glb and press Z to inspect silhouette readability in wireframe before lighting it.',
    shortcuts: ['G', 'E', 'S', 'Z'],
  },
  {
    id: 'timeline-moves',
    num: '04',
    title: 'Animate camera moves on a 1–600 s timeline',
    duration: '5 min',
    level: 'Intermediate',
    goal: 'Keyframe smooth push-ins, crane rises, and multi-minute scene rehearsals.',
    steps: [
      {
        heading: 'Set your custom scene duration',
        detail: 'Type any length from 1 second up to 600 seconds (10 minutes) directly in the Timeline Bar duration field or click a quick preset.',
      },
      {
        heading: 'Block start and end keyframes',
        detail: 'Move the playhead to 00:00, select your camera, and press K. Scrub to 00:08, reposition or zoom the lens, and press K again.',
      },
      {
        heading: 'Play back & refine pacing',
        detail: 'Press Space to play or pause, and tap Left/Right arrows to nudge the playhead in 0.5-second increments. Double-click or right-click a diamond to remove it.',
      },
    ],
    practice: 'Animate a Drone Aerial camera dropping smoothly from 5.5m down to eye level (1.6m) across a 12-second opening reveal.',
    shortcuts: ['K', 'Space', '← / →'],
  },
  {
    id: 'live-rooms',
    num: '05',
    title: 'Run a secure offline or Live Room review',
    duration: '4 min',
    level: 'Crew Workflow',
    goal: 'Share camera blocking securely with your team while keeping full control of edits and keys.',
    steps: [
      {
        heading: 'Save a local backup JSON first',
        detail: 'Use Save Project before opening a collaborative session so your baseline blocking always lives safely on disk.',
      },
      {
        heading: 'Start a Live Studio Room',
        detail: 'Click Live Room when online, share the room link with friends or your DP, and approve or decline edit requests as host.',
      },
      {
        heading: 'Optional voice, video & BYOK AI',
        detail: 'Camera and microphone permissions are only requested if you toggle them on. Any Gemini BYOK key you add stays locally in your device storage and is never shared with guests.',
      },
    ],
    practice: 'Test opening your project JSON offline with Wi-Fi disabled to confirm every set piece and keyframe renders immediately.',
    shortcuts: ['?'],
  },
];

export const COMPARISON_ROWS: {
  capability: string;
  web: string;
  desktop: string;
  highlight?: boolean;
}[] = [
  {
    capability: 'Works completely offline',
    web: 'After first visit (PWA cache)',
    desktop: 'Immediately after install',
    highlight: true,
  },
  {
    capability: 'Install Terms & Permissions prompt',
    web: 'In-app / browser prompt',
    desktop: 'Setup wizard + first-launch consent',
    highlight: true,
  },
  {
    capability: 'Camera presets & aspect ratios',
    web: '8 camera types · 13 ratios',
    desktop: '8 camera types · 13 ratios',
  },
  {
    capability: 'Dedicated OS window & memory',
    web: 'Shared with browser tabs',
    desktop: 'Standalone process & window',
  },
  {
    capability: 'Local server binding',
    web: 'Hosted HTTPS origin',
    desktop: 'Loopback only (127.0.0.1)',
    highlight: true,
  },
  {
    capability: 'Blender import (.glb/.gltf/.obj/.stl)',
    web: 'Up to 25 MB (IndexedDB)',
    desktop: 'Up to 25 MB (local profile)',
  },
  {
    capability: 'Live Studio Rooms (chat + voice)',
    web: 'Built-in when online',
    desktop: 'Supported when connected online',
  },
  {
    capability: 'BYOK Gemini API key storage',
    web: 'Session or local device storage',
    desktop: 'Device-only, never in installer',
  },
  {
    capability: 'Checksum verification',
    web: 'HTTPS origin delivery',
    desktop: 'SHA256SUMS.txt & signing ready',
    highlight: true,
  },
];

export const SHORTCUTS_LIST: {
  key: string;
  action: string;
  category: Exclude<ShortcutCategory, 'all'>;
}[] = [
  { key: 'Space', action: 'Play or pause timeline playback', category: 'timeline' },
  { key: 'K', action: 'Set or update keyframe at playhead', category: 'timeline' },
  { key: '← / →', action: 'Step playhead 0.5 seconds back or forward', category: 'timeline' },
  { key: 'Dbl / Right-click Key', action: 'Delete keyframe diamond on track', category: 'timeline' },
  { key: 'G', action: 'Move / Grab gizmo in 3D Orbit view', category: 'transform' },
  { key: 'E', action: 'Rotate gizmo in 3D Orbit view', category: 'transform' },
  { key: 'S', action: 'Scale gizmo in 3D Orbit view', category: 'transform' },
  { key: 'Shift + Rotate / Draw', action: 'Snap rotation to 15° or lock straight line', category: 'transform' },
  { key: 'Ctrl / Cmd + D', action: 'Duplicate selected actor, camera, or prop', category: 'transform' },
  { key: 'Del / Backspace', action: 'Delete selected wall, road, or element', category: 'transform' },
  { key: 'Z', action: 'Toggle wireframe viewport shading', category: 'viewport' },
  { key: 'V', action: 'Select, move, and rotate tool', category: 'viewport' },
  { key: 'W', action: 'Draw wall tool in floor plan', category: 'viewport' },
  { key: 'R', action: 'Draw road tool in floor plan', category: 'viewport' },
  { key: 'M', action: 'Measure distance tool', category: 'viewport' },
  { key: 'Alt + Drag', action: 'Zoom camera focal length (14–200 mm)', category: 'viewport' },
  { key: 'Scroll Wheel', action: 'Zoom 2D floor plan canvas', category: 'viewport' },
  { key: 'Middle / Right Drag', action: 'Pan 2D floor plan canvas', category: 'viewport' },
  { key: 'Dbl-click Wall / Road', action: 'Remove wall or road immediately', category: 'viewport' },
  { key: '? / F1', action: 'Open or close the in-app User Guide', category: 'viewport' },
];

export const RELEASE_NOTES = [
  {
    version: '1.0.2',
    date: 'Desktop GLB Texture Fix & Persistent Local Storage',
    label: 'Latest',
    changes: [
      'Fixed embedded GLB/GLTF textures rendering white in the desktop app by decoding embedded images directly via HTMLImageElement data URIs (with blob fallback) instead of ImageBitmapLoader.',
      'Added MIME type sniffing for embedded PNG, JPEG, WebP, GIF, and AVIF textures so Blender exports render with full colors across Windows, macOS, Linux, and web.',
      'Switched the desktop loopback server to a preferred local port (47821, with automatic fallback) so saved scenes and imported 3D models persist across app restarts.',
    ],
  },
  {
    version: '1.0.1',
    date: 'Performance, AgX Colors & Auto-Update',
    label: 'Previous',
    changes: [
      'Fixed packaged desktop app startup so Windows, macOS, and Linux installers open straight into the 3D Studio.',
      'Switched the 3D viewport to Blender-matching AgX tone mapping with automatic vertex color support and sRGB texture decoding.',
      'Eliminated unnecessary shadow map rebuilds, turned off shadow casting on ultra-dense imports (>120k triangles), disabled extra framebuffer copies, and freed GPU textures on delete to keep laptops smooth.',
      'Added silent GitHub Release auto-updates (electron-updater) and a manual Help → Check for Updates option while staying 100% offline-first.',
      'Promoted the Download Portal to the main landing page (/) while keeping the Studio at /studio and preserving ?room= invite links.',
    ],
  },
  {
    version: '1.0.0',
    date: 'Desktop & Multi-Camera Update',
    label: 'Previous',
    changes: [
      'Added 8 distinct camera presets in the Studio: Cinema 35mm, Anamorphic 2x, IMAX 70mm, Super 16mm, DSLR 3:2, Phone 9:16 Vertical, Drone Aerial, and Action/CCTV Wide.',
      'Expanded aspect ratio support from 6 to 13 formats including 2.76:1 Ultra Panavision, 2.00:1 Univisium, 1.50:1 Photo 3:2, 1.43:1 IMAX, 1.37:1 Academy, 1:1 Square, and 4:5 Social.',
      'Added guided Terms & Conditions and safe optional permissions disclosure inside both the web Install Wizard and the Windows NSIS setup / Desktop first launch.',
      'Added a 5-lesson interactive Learn section covering set blocking, camera ratios, Blender imports, 600s timelines, and Live Studio Rooms.',
      'Kept hardened loopback 127.0.0.1 Electron shell, GitHub Actions multi-OS builder, and private local SHA-256 verifier.',
    ],
  },
];

export const BUILD_STEPS = [
  {
    num: '01',
    title: 'Download the Desktop Build Kit or push your repo',
    body: 'It already contains the isolated desktop/ Electron shell, LICENSE.txt Terms screen, per-user NSIS config (no forced admin elevation), macOS entitlements, and the GitHub Actions workflow.',
    cmd: 'unzip sraonex-studio-desktop-kit.zip -d sraonex-desktop',
  },
  {
    num: '02',
    title: 'Push a release tag to compile real OS installers',
    body: 'GitHub Actions builds native Windows .exe/.zip, macOS arm64/x64 .dmg/.zip, and Linux .AppImage/.deb binaries on official OS runners for free on public repos.',
    cmd: 'git tag v1.0.0 && git push origin v1.0.0',
  },
  {
    num: '03',
    title: 'Add optional code-signing secrets',
    body: 'Store encrypted signing certificates in GitHub Repository Settings → Secrets (CSC_LINK, CSC_KEY_PASSWORD, APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID) to clear SmartScreen and Gatekeeper warnings.',
  },
  {
    num: '04',
    title: 'Publish installers & SHA256SUMS.txt automatically',
    body: 'The workflow computes SHA-256 hashes for every generated installer and attaches them cleanly to your GitHub Release.',
  },
  {
    num: '05',
    title: 'Connect direct downloads to this website',
    body: 'Set VITE_RELEASE_BASE_URL to your GitHub Release asset path and redeploy. Once set, the Download Wizard immediately delivers your compiled .exe, .dmg, .AppImage, or .deb file directly.',
    cmd: 'VITE_RELEASE_BASE_URL="https://github.com/YOU/REPO/releases/download/v1.0.0"',
  },
];

export const FAQ_ITEMS = [
  {
    q: 'Can I install Sraonex Studio directly right now without unzipping anything?',
    a: 'Yes! Click any Download button to open our Install Wizard, accept the Terms & Conditions, and click "Install Desktop App Now". In Chrome or Edge it installs Sraonex Studio directly as a standalone offline desktop window with its own shortcut — zero zip file to extract. When you want native signed .exe / .dmg / .deb installers, run the included GitHub Actions workflow and set VITE_RELEASE_BASE_URL.',
  },
  {
    q: 'What permissions does the installer ask for?',
    a: 'Sraonex Studio installs per-user without requiring Administrator/root access. It uses local storage for your projects and Blender imports. Camera and microphone are strictly optional and only requested when you turn them on inside a Live Studio Room.',
  },
  {
    q: 'Why does the Studio now have 8 camera types and 13 aspect ratios?',
    a: 'Different shoots call for very different framing. You can now drop Cinema 35mm, Anamorphic 2x, IMAX 70mm, Super 16mm, DSLR 3:2, Vertical Phone 9:16, Drone Aerial, or Action/CCTV cameras side-by-side and swap cleanly between 2.76:1 Ultra Panavision all the way to 9:16 vertical reels.',
  },
  {
    q: 'Why does a native .exe/.dmg require GitHub Actions instead of compiling in this browser?',
    a: 'Signed Windows Authenticode installers and Apple-notarized macOS .dmg packages must be compiled and signed on native Windows/macOS machines. Rather than serving fake or unsafe binaries, this site transparently offers instant standalone app installation right now plus a ready-to-run GitHub Actions workflow that builds genuine native installers.',
  },
  {
    q: 'Does Sraonex Studio work completely offline?',
    a: 'Yes. Walls, cast, cameras, aspect ratios, Blender imports (.glb/.gltf/.obj/.stl up to 25 MB), keyframes, lighting, and JSON saving all work with Wi-Fi off. Internet is only used when joining a Live Studio Room or calling your own Gemini BYOK key.',
  },
  {
    q: 'Are my files or API keys ever uploaded or shared?',
    a: 'Never. Imported 3D models stay in your device IndexedDB with external texture URLs blocked. Any Gemini BYOK API key you add stays strictly on your own device (session storage by default) and is never written into scene files or installers.',
  },
];

export function detectOs(): PlatformId {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = `${navigator.userAgent} ${navigator.platform}`.toLowerCase();
  if (ua.includes('mac') || ua.includes('darwin')) return 'macos';
  if (ua.includes('linux') && !ua.includes('android')) return 'linux';
  return 'windows';
}
