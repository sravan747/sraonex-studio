import React from 'react';
import { Download, Printer, RefreshCw, X } from 'lucide-react';
import { ShotSnapshot } from '../types/previs';

interface ShotListModalProps {
  projectName: string;
  shots: ShotSnapshot[];
  onClose: () => void;
  onRefresh: () => void;
}

export const ShotListModal: React.FC<ShotListModalProps> = ({
  projectName,
  shots,
  onClose,
  onRefresh,
}) => {
  const handleDownloadCSV = () => {
    const header = [
      'Shot #',
      'Camera',
      'Name',
      'Sensor',
      'Focal Length (mm)',
      'Anamorphic',
      'Aspect Ratio',
      'T-Stop',
      'Shot Size',
      'Timecode',
      'Notes',
    ];
    const rows = shots.map((s, idx) => [
      String(idx + 1),
      `CAM ${s.cameraLabel}`,
      `"${s.cameraName.replace(/"/g, '""')}"`,
      `"${s.sensorName}"`,
      String(Math.round(s.focalLength)),
      `${s.anamorphic}x`,
      s.aspectRatio,
      `T${s.tStop.toFixed(1)}`,
      `"${s.shotSizeEstimate}"`,
      s.timecode,
      `"${(s.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-shot-list.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPNGSheet = async () => {
    if (shots.length === 0) return;
    const cols = Math.min(2, shots.length);
    const rows = Math.ceil(shots.length / cols);
    const cardW = 640;
    const cardH = 440;
    const pad = 32;
    const headerH = 84;

    const canvas = document.createElement('canvas');
    canvas.width = cols * cardW + (cols + 1) * pad;
    canvas.height = headerH + rows * cardH + (rows + 1) * pad;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#F7F7F5';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#18181B';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(projectName, pad, 44);
    ctx.fillStyle = '#71717A';
    ctx.font = '14px monospace';
    ctx.fillText(`STORYBOARD & SHOT LIST · ${shots.length} CAMERAS`, pad, 68);

    for (let i = 0; i < shots.length; i++) {
      const shot = shots[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = pad + col * (cardW + pad);
      const y = headerH + pad + row * (cardH + pad);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = '#E4E4E2';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cardW, cardH);

      if (shot.dataUrl) {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            const targetH = 310;
            const scale = Math.min(cardW / img.width, targetH / img.height);
            const dw = img.width * scale;
            const dh = img.height * scale;
            ctx.drawImage(
              img,
              x + (cardW - dw) / 2,
              y + (targetH - dh) / 2,
              dw,
              dh
            );
            resolve();
          };
          img.onerror = () => resolve();
          img.src = shot.dataUrl;
        });
      }

      ctx.fillStyle = '#18181B';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(
        `SHOT ${i + 1} · CAM ${shot.cameraLabel} · ${Math.round(shot.focalLength)}mm T${shot.tStop.toFixed(1)}`,
        x + 16,
        y + 340
      );
      ctx.fillStyle = '#3F3F46';
      ctx.font = '14px sans-serif';
      ctx.fillText(`${shot.cameraName} · ${shot.shotSizeEstimate}`, x + 16, y + 368);
      ctx.fillStyle = '#71717A';
      ctx.font = '12px sans-serif';
      ctx.fillText((shot.notes || 'No director notes').slice(0, 75), x + 16, y + 396);
    }

    const link = document.createElement('a');
    link.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-storyboard.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="st-modal w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl border overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[var(--st-border)]">
          <div>
            <h2 className="text-base font-semibold">
              Shot List &amp; Storyboard — {projectName}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Generated offline directly from your active 3D cameras.
            </p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              onClick={onRefresh}
              className="st-tile inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Re-Capture
            </button>
            <button
              onClick={handleDownloadCSV}
              className="st-tile inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              onClick={() => void handleDownloadPNGSheet()}
              className="st-pill-active inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export PNG Sheet
            </button>
            <button
              onClick={() => window.print()}
              className="st-tile inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
            <button
              onClick={onClose}
              className="st-tile rounded-lg p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              aria-label="Close shot list"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {shots.length === 0 ? (
            <div className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Add at least one camera to your floor plan to generate a storyboard and shot list.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {shots.map((shot, idx) => (
                <div
                  key={shot.cameraId}
                  className="rounded-lg border border-[#CFD4DC] dark:border-[#2E3138] bg-[#EAECEF] dark:bg-[#16171A] overflow-hidden flex flex-col"
                >
                  <div className="bg-black flex items-center justify-center aspect-video overflow-hidden">
                    {shot.dataUrl ? (
                      <img
                        src={shot.dataUrl}
                        alt={`Shot ${idx + 1} - ${shot.cameraName}`}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-zinc-500">Frame preview unavailable</span>
                    )}
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-[#181A1F] dark:text-[#ECEEF2]">
                        Shot {idx + 1}: {shot.cameraName}
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                        CAM {shot.cameraLabel}
                      </span>
                    </div>
                    <div className="text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400 flex flex-wrap gap-x-2 gap-y-1">
                      <span>{shot.sensorName}</span>
                      <span>·</span>
                      <span>{Math.round(shot.focalLength)}mm</span>
                      <span>·</span>
                      <span>T{shot.tStop.toFixed(1)}</span>
                      <span>·</span>
                      <span>{shot.aspectRatio}</span>
                      <span>·</span>
                      <span className="text-[#C85A17] dark:text-[#E07A2E] font-semibold">{shot.shotSizeEstimate}</span>
                    </div>
                    {shot.notes && (
                      <p className="text-xs text-zinc-700 dark:text-zinc-300 pt-1">{shot.notes}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
