import React, { useState } from 'react';
import {
  Camera,
  Diamond,
  Film,
  Hammer,
  HelpCircle,
  Keyboard,
  LayoutPanelLeft,
  Palette,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

interface HelpModalProps {
  onClose: () => void;
}

type HelpTab =
  | 'overview'
  | 'sets'
  | 'cameras'
  | 'timeline'
  | 'export'
  | 'shortcuts';

const TABS: { id: HelpTab; label: string }[] = [
  { id: 'overview', label: 'Start & Layout' },
  { id: 'sets', label: 'Sets, Walls & Roads' },
  { id: 'cameras', label: 'Cameras, Cast & 3D' },
  { id: 'timeline', label: 'Timeline & Keys' },
  { id: 'export', label: 'Export, AI & Privacy' },
  { id: 'shortcuts', label: 'Shortcuts' },
];

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<HelpTab>('overview');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={onClose}
    >
      <div
        className="st-modal w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--st-border)]">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#C85A17] dark:text-[#E07A2E]" />
            <div>
              <h2 className="text-sm font-semibold leading-tight">
                Sraonex Studio — Complete User Guide
              </h2>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                How every tool, panel, camera control, keyframe, and export option works
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="st-tile rounded-lg p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            aria-label="Close help"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2 border-b border-[var(--st-border)] flex flex-wrap gap-1.5">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-all ${
                activeTab === tab.id
                  ? 'st-pill-active font-semibold'
                  : 'st-tile text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'overview' && (
            <div className="space-y-3">
              <SectionCard
                icon={LayoutPanelLeft}
                title="Workspace & View Modes"
                items={[
                  'Top Bar: Access Presets (plus recent scenes saved in cookies), Build Room, Shot List, Make Video, AI Scene, Room (live online collaboration), Save, Open, Soft UI / Glass mood switch, Help, Privacy & Security, Light / Dark theme, and Install App.',
                  'View Switcher: Switch between 2D Plan (top-down blocking blueprint), Split (both views side by side), and 3D View (full-width live viewfinder or orbit camera).',
                  'Collapsible Sidebars: Click Assets (104+) on the left or Inspector on the right (or use the small side handle tabs) to slide drawers open or closed for a larger canvas.',
                  'Project Name: Click the project title next to the Assets button to rename your scene at any time.',
                ]}
              />

              <SectionCard
                icon={Hammer}
                title="2D Floor Plan Navigation & Controls"
                items={[
                  'Select Tool (V): Click any camera, actor, light, prop, wall, or road to select it. Drag elements to reposition them. Drag the orange rotation handle to rotate (hold Shift for 15 degree snap).',
                  'Pan & Zoom: Drag empty floor space (or middle/right-drag) to pan. Scroll your mouse wheel or use the bottom-right - / + buttons to zoom. Click the expand icon to reset the view.',
                  'Snap & 180 Degree Line: Toggle Snap in the bottom-right corner for 0.25m grid alignment. Toggle 180° to show the axis of action line between your first two actors.',
                  'Offline App Install: Click Install App in the top right (supported browsers) to install Sraonex Studio on desktop or mobile and use blocking, cameras, keyframes, and exports completely offline.',
                ]}
              />

              <SectionCard
                icon={Users}
                title="Quick Start Workflow"
                items={[
                  '1. Load a preset or click Build Room to create walls and choose your floor surface.',
                  '2. Add actors (Woman, Man, Child), props from the 104+ library, lights, and cameras.',
                  '3. Frame shots in the 3D Viewfinder, pick a Color or B&W look, and fine-tune exposure/contrast.',
                  '4. Press K to set keyframes, scrub the timeline, move objects to animate, then open Make Video or Shot List to export.',
                ]}
              />
            </div>
          )}

          {activeTab === 'sets' && (
            <div className="space-y-3">
              <SectionCard
                icon={Hammer}
                title="Building Rooms & Environment"
                items={[
                  'Build Room Modal: Set room width, depth, height, wall color, floor material (Concrete, Hardwood, Tile, Carpet, Asphalt, Grass), and pick Solid, Door, Window, Archway, or None for each side. Choose whether to replace existing walls or append.',
                  'Atmosphere & Sky: With nothing selected, use the right Inspector to change Floor Surface, Atmosphere preset (Soundstage, Apartment, Downtown Night, Suburban Daylight, Countryside), and Ambient Exposure.',
                ]}
              />

              <SectionCard
                icon={LayoutPanelLeft}
                title="Drawing, Editing & Deleting Walls and Roads"
                items={[
                  'Draw Walls (W): Pick Solid, Door, Window, or Archway in the left drawer, then drag across the 2D floor plan to draw a wall. Hold Shift to snap straight horizontal or vertical.',
                  'Draw Roads (R): Switch to the Road tool and drag across the 2D plan to place an exterior road segment with lane markings.',
                  'Measure Tool (M): Drag between any two points on the floor plan to display exact distance in meters and feet without altering your scene.',
                  'Edit a Wall or Road: Switch to Select (V) and click any wall or road. It highlights in orange and opens its controls in the Inspector (wall type, height, thickness, color; road width, crosswalk toggle).',
                  'Delete a Wall or Road: Either (a) double-click the wall or road directly on the 2D floor plan, (b) click it to select and press Delete / Backspace, (c) click the red Delete Wall / Delete Road button at the top-left of the floor plan, or (d) click Delete inside the Inspector.',
                ]}
              />

              <SectionCard
                icon={Users}
                title="104+ Searchable Prop Library"
                items={[
                  'Browse cinema grip and rigging (dolly track, jib crane, C-stand, flags, bounce, diffusion, monitors), living/lounge furniture, kitchen, bedroom/office, decor & music instruments, architecture/stage, vehicles, and exterior nature.',
                  'Use the search bar or category chips in the left drawer to filter instantly. Click any item to drop it at center stage, then drag, rotate, scale, or recolor it in the Inspector.',
                ]}
              />
            </div>
          )}

          {activeTab === 'cameras' && (
            <div className="space-y-3">
              <SectionCard
                icon={Camera}
                title="Cinema Cameras & Optics"
                items={[
                  'Sensor & Lens Settings: Choose real sensor formats (ARRI, RED, Sony, etc.), focal length (14–200mm with quick presets), anamorphic squeeze (1.0x–2.0x), and aspect ratio (2.39:1, 1.85:1, 16:9, 1.66:1, 1.33:1, 9:16).',
                  'Exposure & Focus: Adjust Tilt, Roll, T-Stop, ISO, Shutter Angle, ND stops, and Focus Distance. The live Depth of Field readout calculates Near, Far, and Hyperfocal distances automatically.',
                  'Rig Mount & Lock To: Set mount type (Tripod, Dolly, Steadicam, Crane, Car Mount) or lock a camera to a moving actor or vehicle so it tracks their motion and rotation.',
                  'Shot Notes: Save camera blocking cues and lens notes per camera; they appear in exported Shot Lists.',
                ]}
              />

              <SectionCard
                icon={Users}
                title="Cast (Actors) & Studio Lighting"
                items={[
                  'Add Woman, Man, or Child performers from the left drawer. Customize body build (Slim, Avg, Fit, Heavy), stature/height, hairstyle, skin tone, hair color, top/bottom wardrobe, pose (Standing, Walking, Sitting, Pointing), and Eyeline ray visibility.',
                  'Studio Lights: Add Fresnel, Softbox, HMI Sun, or LED Panel fixtures. Adjust Kelvin color temperature (2700K–7500K), intensity, beam angle, height, pan, and tilt in the Inspector.',
                ]}
              />

              <SectionCard
                icon={Palette}
                title="3D Viewfinder, Spring Glide & Color Grading"
                items={[
                  'Viewfinder vs 3D Orbit: Switch between looking through the active camera lens (Viewfinder) or freely orbiting the whole set (3D Orbit).',
                  'Blender-Style 3D Gizmos (3D Orbit): Click any actor, prop, light, or camera to select it. Use the bottom-left viewport toolbar for Select, Move (G), Rotate (E), Scale (S), World/Local axes, Snap (0.25m / 15°), and Wireframe shading (Z).',
                  'Primitives & Blender Import: Open the 3D Primitives category in the Prop Library for Cubes, Spheres, Cylinders, Cones, Torus, Capsules, Planes, and Rings. Use Import Blender (.glb/.gltf/.obj/.stl) to bring in your own Blender models (up to 25 MB, stored privately in your browser’s IndexedDB, external URLs blocked). Tip: in Blender use File > Export > glTF 2.0 (.glb).',
                  'Object & Character Shading: Select any prop or imported mesh to edit non-uniform Scale X/Y/Z, Pitch X / Roll Z, Base Color, Metalness, Roughness, Opacity, and Wireframe. Select any actor to customize Head Scale, Shoulders, and Scale X/Y/Z.',
                  'Spring Camera Glide & Lens Control: Clicking a camera letter chip (A, B, C...) glides smoothly between angles. In Viewfinder mode, drag to pan/tilt and hold Alt + Drag to zoom focal length (14–200mm). Use Color / B&W looks and Guides for framing overlays.',
                ]}
              />
            </div>
          )}

          {activeTab === 'timeline' && (
            <div className="space-y-3">
              <SectionCard
                icon={Diamond}
                title="Animating with Keyframes (Step-by-Step)"
                items={[
                  '1. Select any camera, actor, light, or prop.',
                  '2. Move the playhead to the start time (for example 00:00:00) and press K (or click Key (K)) to save the first keyframe diamond.',
                  '3. Scrub the timeline forward (for example to 3s).',
                  '4. Drag the object on the 2D floor plan, pan/tilt in the 3D viewfinder, or change transform/lens/intensity sliders in the Inspector. A new keyframe is automatically added (or updated) at the playhead and playback pauses so the object moves smoothly where you put it.',
                  '5. Press Space or click Play to preview the interpolated motion path (dashed line on the 2D plan). Adjust the easing curve and set any custom timeline length from 1s up to 600s (10 minutes) using the number input, - / + buttons, or quick presets.',
                ]}
              />

              <SectionCard
                icon={Keyboard}
                title="How to Jump To or Delete Keyframes"
                items={[
                  'Jump to a Keyframe: Click any orange diamond on the timeline track, or click its timestamp row inside the Inspector Keyframes list.',
                  'Delete a Single Keyframe (3 easy ways): (a) Double-click or right-click the diamond on the timeline track, (b) park the playhead on a keyframe and click the red Del button beside the keyframe count, or (c) click the trash icon beside that keyframe in the Inspector.',
                  'Clear All Keyframes: In the right Inspector under Keyframes, click Clear All to remove every keyframe for the selected object while keeping it at its current position.',
                  'Last Keyframe Safety: Removing an element’s final remaining keyframe preserves its current position, rotation, and lens values so it never snaps away.',
                ]}
              />
            </div>
          )}

          {activeTab === 'export' && (
            <div className="space-y-3">
              <SectionCard
                icon={Film}
                title="Make Video & Shot List Export"
                items={[
                  'Make Video (Video Studio): Apply 1-click camera motion presets (Slow Push In, Pull Out Reveal, Track Left, Track Right, Orbit Arc, Crane Up, Rack Focus) to generate start/end keyframes automatically.',
                  'Render Offline WebM Video: Choose 720p or 1080p, frame rate (24/25/30 fps), optional Multi-Cam auto-cut across all cameras, and optional camera slate overlay. The render runs completely locally in your browser with your active Color/B&W grade and downloads as a .webm video.',
                  'Shot List & Storyboard: Click Shot List in the top bar to capture fresh graded snapshots from every camera with focal length, T-Stop, aspect ratio, shot size estimate, timecode, and notes. Refresh anytime after editing.',
                ]}
              />

              <SectionCard
                icon={Sparkles}
                title="Save, Open & Optional AI Scene Generator"
                items={[
                  'Save & Open Projects: Click Save to download a portable .sraonex.json project file containing all elements, walls, roads, keyframes, and color grades. Click Open to reload a saved file (files are validated up to 2 MB for safety).',
                  'Optional AI Scene Director & BYOK: Click AI Scene (18+, Terms, and Human Check). You can paste your own Gemini API key (BYOK) inside the window—it stays only on your own device (Clear on tab close by default, or Remember on device), is never written to exports, rooms, or cookies, and is only forwarded per single request without being logged or stored on the server.',
                ]}
              />

              <SectionCard
                icon={Users}
                title="Live Studio Rooms (Online Only · Solo Works Offline)"
                items={[
                  'Create or Join a Room: Click Room in the top bar while online to start a room or join with a friend’s room code / ?room=CODE invite link. Add an optional passcode for extra privacy.',
                  'View Only & Request Edit: Friends join as View Only so they can watch your scene, orbit 3D views, and inspect cameras safely. They can click Request Edit; the Host can Approve, Deny, Revoke back to View Only, Lock the room, or Remove participants.',
                  'Chat, Voice & Video: Use the floating Room dock to send text messages, toggle Talk (Mic), and turn on Video. Voice and video connect free peer-to-peer with WebRTC encryption (DTLS-SRTP).',
                  'Offline Solo Mode: Without internet, Live Rooms pause cleanly while blocking, cameras, keyframes, grading, shot lists, and WebM export continue working 100% offline.',
                ]}
              />

              <SectionCard
                icon={ShieldCheck}
                title="Privacy, Cookies & Security"
                items={[
                  'Local Drafts & Cookies: Recent scene metadata is stored in sanitized cookies, and your working draft autosaves locally unless you enable Clear Draft When Tab Closes inside the Privacy & Security panel.',
                  'Room Safety: Room passcodes are hashed with scrypt, edits are enforced server-side (viewers cannot push scene changes), and room state stays in memory only while active.',
                  'Clear Session Data: Open the shield icon in the top bar and click Clear Now to wipe local drafts, recent cookies, and server session state immediately.',
                  'Hardened Builds: Production builds disable sourcemaps, sanitize imported project files, enforce same-origin and rate limits on AI endpoints, and apply strict Content Security Policy headers.',
                ]}
              />
            </div>
          )}

          {activeTab === 'shortcuts' && <InteractiveShortcutsTab />}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--st-border)] flex items-center justify-between gap-3">
          <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
            Tip: Press <kbd className="font-mono-tabular font-semibold">?</kbd> anytime to toggle this guide.
          </span>
          <button
            onClick={onClose}
            className="st-pill-active rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};

interface SectionCardProps {
  icon: React.FC<{ className?: string }>;
  title: string;
  items: string[];
}

const SectionCard: React.FC<SectionCardProps> = ({ icon: Icon, title, items }) => (
  <div className="st-well rounded-xl p-3.5 space-y-2">
    <div className="flex items-center gap-2 text-xs font-semibold text-[#181A1F] dark:text-[#ECEEF2]">
      <Icon className="w-3.5 h-3.5 text-[#C85A17] dark:text-[#E07A2E] shrink-0" />
      <span>{title}</span>
    </div>
    <ul className="space-y-1.5 text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed list-disc pl-4">
      {items.map((text, idx) => (
        <li key={idx}>{text}</li>
      ))}
    </ul>
  </div>
);

const HELP_SHORTCUTS: { key: string; label: string; cat: 'all' | 'viewport' | 'transform' | 'timeline' }[] = [
  { key: 'Space', label: 'Play / Pause timeline', cat: 'timeline' },
  { key: 'K', label: 'Add or update keyframe at playhead', cat: 'timeline' },
  { key: '← / →', label: 'Step playhead 0.5s back / forward', cat: 'timeline' },
  { key: 'Dbl / Right-click Key', label: 'Delete keyframe diamond on timeline', cat: 'timeline' },
  { key: 'G', label: 'Move / Grab gizmo (3D Orbit)', cat: 'transform' },
  { key: 'E', label: 'Rotate gizmo (3D Orbit)', cat: 'transform' },
  { key: 'S', label: 'Scale gizmo (3D Orbit)', cat: 'transform' },
  { key: 'Shift + Rotate / Draw', label: 'Snap rotation (15°) or straight line', cat: 'transform' },
  { key: 'Ctrl / Cmd + D', label: 'Duplicate selected element', cat: 'transform' },
  { key: 'Del / Backspace', label: 'Delete selected wall, road, or item', cat: 'transform' },
  { key: 'Z', label: 'Toggle Wireframe viewport shading', cat: 'viewport' },
  { key: 'V', label: 'Select / Move / Rotate tool', cat: 'viewport' },
  { key: 'W', label: 'Draw Wall tool', cat: 'viewport' },
  { key: 'R', label: 'Draw Road tool', cat: 'viewport' },
  { key: 'M', label: 'Measure distance tool', cat: 'viewport' },
  { key: 'Alt + Drag', label: 'Zoom focal length (14–200mm)', cat: 'viewport' },
  { key: 'Scroll Wheel', label: 'Zoom 2D floor plan in / out', cat: 'viewport' },
  { key: 'Middle / Right Drag', label: 'Pan 2D floor plan canvas', cat: 'viewport' },
  { key: 'Double-click Wall/Road', label: 'Remove wall or road immediately', cat: 'viewport' },
  { key: '? / F1', label: 'Open / Close this User Guide', cat: 'viewport' },
];

const InteractiveShortcutsTab: React.FC = () => {
  const [query, setQuery] = React.useState('');
  const [cat, setCat] = React.useState<'all' | 'viewport' | 'transform' | 'timeline'>('all');
  const [copied, setCopied] = React.useState(false);

  const filtered = HELP_SHORTCUTS.filter((item) => {
    const matchCat = cat === 'all' || item.cat === cat;
    const q = query.trim().toLowerCase();
    const matchQ = !q || item.key.toLowerCase().includes(q) || item.label.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const copyAll = () => {
    const text = HELP_SHORTCUTS.map((s) => `${s.key.padEnd(24)} ${s.label}`).join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search shortcut or action…"
          className="st-well flex-1 min-w-[160px] rounded-lg px-2.5 py-1.5 text-[11px] bg-transparent focus:outline-none focus:ring-1 focus:ring-[#E07A2E]"
        />
        <div className="flex items-center gap-1">
          {(['all', 'viewport', 'transform', 'timeline'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`rounded-md px-2 py-1 text-[10px] font-medium capitalize cursor-pointer ${
                cat === c ? 'st-pill-active' : 'st-tile text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={copyAll}
          className="st-tile rounded-md px-2.5 py-1 text-[10px] font-medium cursor-pointer"
        >
          {copied ? 'Copied' : 'Copy all'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
        {filtered.map((item) => (
          <div
            key={item.key}
            className="st-well flex items-center justify-between gap-2 rounded-lg px-2.5 py-2"
          >
            <span className="text-zinc-600 dark:text-zinc-300">{item.label}</span>
            <kbd className="rounded bg-[#F7F8FA] dark:bg-[#1F2126] border border-[#CFD4DC] dark:border-[#2E3138] px-1.5 py-0.5 text-[10px] font-mono-tabular font-semibold text-[#181A1F] dark:text-[#ECEEF2] shrink-0">
              {item.key}
            </kbd>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-2 text-center py-4 text-[11px] text-zinc-400">
            No matching shortcuts found.
          </p>
        )}
      </div>
    </div>
  );
};

