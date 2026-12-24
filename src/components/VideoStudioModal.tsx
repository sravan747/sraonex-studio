import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Film,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { CameraElement, CameraMotionPreset, PrevisProject } from '../types/previs';
import { COLOR_MODE_PRESETS } from '../utils/colorGrading';
import { evaluateSceneAtTime, formatTimecode } from '../utils/interpolation';
import { Viewfinder3DHandle } from './Viewfinder3D';

interface VideoStudioModalProps {
  project: PrevisProject;
  activeCamera: CameraElement | null;
  viewfinderRef: React.RefObject<Viewfinder3DHandle | null>;
  onApplyMotionPreset: (cameraId: string, preset: CameraMotionPreset) => void;
  onClose: () => void;
}

const MOTION_PRESETS: { id: CameraMotionPreset; label: string; desc: string }[] = [
  { id: 'push_in', label: 'Slow Push In', desc: 'Dolly forward + slight zoom' },
  { id: 'pull_out', label: 'Pull Out Reveal', desc: 'Dolly back to widen scene' },
  { id: 'truck_left', label: 'Track Left', desc: 'Smooth lateral dolly left' },
  { id: 'truck_right', label: 'Track Right', desc: 'Smooth lateral dolly right' },
  { id: 'orbit_arc', label: 'Orbit Arc', desc: 'Sweep 40° curved camera move' },
  { id: 'crane_up', label: 'Crane Up', desc: 'Rise vertically + tilt down' },
  { id: 'rack_focus', label: 'Rack Focus', desc: 'Shift focus near to far' },
];

export const VideoStudioModal: React.FC<VideoStudioModalProps> = ({
  project,
  activeCamera,
  viewfinderRef,
  onApplyMotionPreset,
  onClose,
}) => {
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [fps, setFps] = useState<24 | 25 | 30>(project.fps);
  const [multiCamCut, setMultiCamCut] = useState(false);
  const [includeSlate, setIncludeSlate] = useState(true);
  const [isRendering, setIsRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [appliedPresetNotice, setAppliedPresetNotice] = useState<string | null>(null);
  const cancelRef = useRef(false);

  const cameras = project.elements.filter((e): e is CameraElement => e.kind === 'camera');
  const activeLookLabel = activeCamera
    ? COLOR_MODE_PRESETS[activeCamera.colorMode ?? 'color']?.label ?? 'Rec.709 Color'
    : 'Rec.709 Color';

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const handleRenderVideo = async () => {
    const vf = viewfinderRef.current;
    if (!vf || cameras.length === 0 || typeof MediaRecorder === 'undefined') return;

    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }

    cancelRef.current = false;
    setIsRendering(true);
    setProgress(0);

    const outW = resolution === '1080p' ? 1920 : 1280;
    const outH = resolution === '1080p' ? 1080 : 720;
    const offCanvas = document.createElement('canvas');
    offCanvas.width = outW;
    offCanvas.height = outH;

    const stream = offCanvas.captureStream(fps);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: resolution === '1080p' ? 6_000_000 : 3_200_000,
    });
    const chunks: BlobPart[] = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    const finishedPromise = new Promise<string>((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mime });
        resolve(URL.createObjectURL(blob));
      };
    });

    recorder.start();

    const totalFrames = Math.max(12, Math.round(project.duration * fps));
    const frameIntervalMs = Math.round(1000 / fps);

    for (let f = 0; f <= totalFrames; f++) {
      if (cancelRef.current) break;
      const t = (f / totalFrames) * project.duration;
      const evaluated = evaluateSceneAtTime(project, t);
      const evalCams = evaluated.filter((e): e is CameraElement => e.kind === 'camera');

      let camToRender =
        evalCams.find((c) => c.id === activeCamera?.id) ?? evalCams[0];
      if (multiCamCut && evalCams.length > 1) {
        const slice = project.duration / evalCams.length;
        const camIdx = Math.min(evalCams.length - 1, Math.floor(t / slice));
        camToRender = evalCams[camIdx];
      }

      if (camToRender) {
        vf.renderFrameToCanvas(
          camToRender,
          offCanvas,
          includeSlate,
          formatTimecode(t, fps)
        );
      }

      setProgress(Math.round((f / totalFrames) * 100));
      await new Promise((r) => window.setTimeout(r, frameIntervalMs));
    }

    recorder.stop();
    const url = await finishedPromise;
    if (!cancelRef.current) {
      setVideoUrl(url);
    } else {
      URL.revokeObjectURL(url);
    }
    setIsRendering(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={() => {
        if (!isRendering) onClose();
      }}
    >
      <div
        className="st-modal w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--st-border)]">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[#C85A17] dark:text-[#E07A2E]" />
            <h2 className="text-sm font-semibold">
              Video &amp; Camera Motion Studio
            </h2>
          </div>
          <button
            onClick={() => {
              cancelRef.current = true;
              onClose();
            }}
            className="st-tile rounded-lg p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            aria-label="Close video studio"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1-Click Camera Motion Presets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-[#181A1F] dark:text-[#ECEEF2]">
                <Sparkles className="w-3.5 h-3.5 text-[#C85A17] dark:text-[#E07A2E]" />
                1-Click Camera Motion Presets
              </div>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Target:{' '}
                <strong className="text-[#181A1F] dark:text-[#ECEEF2]">
                  {activeCamera ? `${activeCamera.name} · ${activeLookLabel}` : 'No camera selected'}
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {MOTION_PRESETS.map((p) => (
                <button
                  key={p.id}
                  disabled={!activeCamera || isRendering}
                  onClick={() => {
                    if (!activeCamera) return;
                    onApplyMotionPreset(activeCamera.id, p.id);
                    setAppliedPresetNotice(`Applied "${p.label}" keyframes to ${activeCamera.name}`);
                  }}
                  className="text-left rounded-lg border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2.5 py-2 hover:border-[#C85A17] dark:hover:border-[#E07A2E] disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-[#181A1F] dark:text-[#ECEEF2]">
                    {p.label}
                  </div>
                  <div className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {p.desc}
                  </div>
                </button>
              ))}
            </div>
            {appliedPresetNotice && (
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                {appliedPresetNotice}
              </div>
            )}
          </div>

          {/* Export Configuration */}
          <div className="space-y-3 pt-3 border-t border-[#CFD4DC] dark:border-[#2E3138]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-[#181A1F] dark:text-[#ECEEF2]">
                <Video className="w-3.5 h-3.5 text-[#C85A17] dark:text-[#E07A2E]" />
                Offline Graded Video Render
              </div>
              <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                Includes active camera Color / B&amp;W grade
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  Resolution
                </label>
                <select
                  value={resolution}
                  disabled={isRendering}
                  onChange={(e) => setResolution(e.target.value as '720p' | '1080p')}
                  className="w-full rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2.5 py-1.5 text-xs text-[#181A1F] dark:text-[#ECEEF2]"
                >
                  <option value="720p">1280 × 720 (HD)</option>
                  <option value="1080p">1920 × 1080 (Full HD)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  Frame Rate
                </label>
                <select
                  value={fps}
                  disabled={isRendering}
                  onChange={(e) => setFps(parseInt(e.target.value, 10) as 24 | 25 | 30)}
                  className="w-full rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2.5 py-1.5 text-xs font-mono-tabular text-[#181A1F] dark:text-[#ECEEF2]"
                >
                  <option value={24}>24 fps (Cinema)</option>
                  <option value={25}>25 fps (PAL)</option>
                  <option value={30}>30 fps (Smooth)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  Camera Cut Mode
                </label>
                <select
                  value={multiCamCut ? 'multicam' : 'active'}
                  disabled={isRendering || cameras.length < 2}
                  onChange={(e) => setMultiCamCut(e.target.value === 'multicam')}
                  className="w-full rounded-md border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-2.5 py-1.5 text-xs text-[#181A1F] dark:text-[#ECEEF2]"
                >
                  <option value="active">
                    Active Cam ({activeCamera?.label ?? 'A'})
                  </option>
                  <option value="multicam">
                    Auto-Cut Sequence ({cameras.length} Cams)
                  </option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between rounded-lg border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] px-3 py-2 cursor-pointer">
              <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <Camera className="w-3.5 h-3.5 text-zinc-400" />
                Burn-in lens metadata slate &amp; timecode bar
              </span>
              <input
                type="checkbox"
                checked={includeSlate}
                disabled={isRendering}
                onChange={(e) => setIncludeSlate(e.target.checked)}
                className="accent-[#E07A2E]"
              />
            </label>
          </div>

          {/* Progress or Rendered Video Preview */}
          {isRendering && (
            <div className="space-y-1.5 rounded-lg border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] p-3">
              <div className="flex justify-between text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                <span>Rendering {project.duration}s offline video ({resolution})...</span>
                <span className="font-mono-tabular">{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#C85A17] dark:bg-[#E07A2E] transition-all duration-100"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {videoUrl && !isRendering && (
            <div className="space-y-2.5 rounded-lg border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] p-3">
              <video
                src={videoUrl}
                controls
                loop
                autoPlay
                className="w-full rounded-md bg-black max-h-64 object-contain"
              />
              <a
                href={videoUrl}
                download={`${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'scene'}-${resolution}.webm`}
                className="inline-flex items-center justify-center gap-1.5 w-full rounded-md bg-emerald-600 hover:bg-emerald-700 py-2 text-xs font-semibold text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download Rendered Video (.webm)
              </a>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#CFD4DC] dark:border-[#2E3138] flex items-center justify-end gap-2">
          <button
            onClick={() => {
              cancelRef.current = true;
              onClose();
            }}
            className="rounded-md border border-[#CFD4DC] dark:border-[#2E3138] px-3.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            Close
          </button>
          <button
            onClick={() => void handleRenderVideo()}
            disabled={isRendering || cameras.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#C85A17] hover:bg-[#B24E12] dark:bg-[#E07A2E] dark:hover:bg-[#CE6A20] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Film className="w-3.5 h-3.5" />
            {isRendering ? 'Rendering...' : 'Render Video'}
          </button>
        </div>
      </div>
    </div>
  );
};
