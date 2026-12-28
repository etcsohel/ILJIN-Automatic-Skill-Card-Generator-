import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crop, ImagePlus, Trash2, Check, X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import {
  cropPhotoToDataUrl,
  getImageNaturalSize,
  readFileAsOptimizedDataUrl,
} from '../utils/imageUtils';

interface EmployeePhotoUploaderProps {
  photoDataUrl: string | null;
  aspectRatio: number;
  onChange: (dataUrl: string | null) => void;
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export const EmployeePhotoUploader: React.FC<EmployeePhotoUploaderProps> = ({
  photoDataUrl,
  aspectRatio,
  onChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const [cropNaturalSize, setCropNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [isApplying, setIsApplying] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    baseOffsetX: number;
    baseOffsetY: number;
  }>({ active: false, startX: 0, startY: 0, baseOffsetX: 0, baseOffsetY: 0 });
  const cropFrameRef = useRef<HTMLDivElement | null>(null);

  const openCropper = useCallback(async (src: string) => {
    try {
      const size = await getImageNaturalSize(src);
      setCropNaturalSize(size);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setCropSource(src);
      setError(null);
    } catch {
      setError('Could not open the image for cropping. Please try another photo.');
    }
  }, []);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type.toLowerCase())) {
      setError('Please upload a JPG, JPEG, PNG, or WEBP image file.');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setError('Image is larger than 15 MB. Please choose a smaller photograph.');
      return;
    }

    try {
      setError(null);
      const dataUrl = await readFileAsOptimizedDataUrl(file);
      await openCropper(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process selected image.');
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseOffsetX: offsetX,
      baseOffsetY: offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !cropFrameRef.current || !cropNaturalSize) return;
    const rect = cropFrameRef.current.getBoundingClientRect();
    const imgRatio = cropNaturalSize.width / cropNaturalSize.height;
    let baseW = rect.width;
    let baseH = rect.height;
    if (imgRatio > aspectRatio) {
      baseH = rect.height;
      baseW = baseH * imgRatio;
    } else {
      baseW = rect.width;
      baseH = baseW / imgRatio;
    }
    const maxShiftX = Math.max(1, (baseW * zoom - rect.width) / 2);
    const maxShiftY = Math.max(1, (baseH * zoom - rect.height) / 2);

    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;

    const nextX = Math.max(-1, Math.min(1, dragStateRef.current.baseOffsetX + dx / maxShiftX));
    const nextY = Math.max(-1, Math.min(1, dragStateRef.current.baseOffsetY + dy / maxShiftY));

    setOffsetX(baseW * zoom <= rect.width + 1 ? 0 : nextX);
    setOffsetY(baseH * zoom <= rect.height + 1 ? 0 : nextY);
  };

  const handlePointerUp = () => {
    dragStateRef.current.active = false;
  };

  // Clamp offsets if zoom decreases
  useEffect(() => {
    if (zoom <= 1 && cropNaturalSize) {
      const imgRatio = cropNaturalSize.width / cropNaturalSize.height;
      if (Math.abs(imgRatio - aspectRatio) < 0.01) {
        setOffsetX(0);
        setOffsetY(0);
      }
    }
  }, [zoom, cropNaturalSize, aspectRatio]);

  const handleApplyCrop = async () => {
    if (!cropSource) return;
    setIsApplying(true);
    try {
      const cropped = await cropPhotoToDataUrl(cropSource, {
        aspectRatio,
        zoom,
        offsetX,
        offsetY,
        outputWidth: 640,
      });
      onChange(cropped);
      setCropSource(null);
      setCropNaturalSize(null);
      setError(null);
    } catch {
      setError('Could not save cropped photo. Please try again.');
    } finally {
      setIsApplying(false);
    }
  };

  // Compute CSS positioning for live crop preview
  const getPreviewImageStyle = (): React.CSSProperties => {
    if (!cropNaturalSize) return { width: '100%', height: '100%', objectFit: 'cover' };
    const imgRatio = cropNaturalSize.width / cropNaturalSize.height;
    let baseWFrac = 1;
    let baseHFrac = 1;
    if (imgRatio > aspectRatio) {
      baseHFrac = 1;
      baseWFrac = imgRatio / aspectRatio;
    } else {
      baseWFrac = 1;
      baseHFrac = aspectRatio / imgRatio;
    }
    const drawWFrac = baseWFrac * zoom;
    const drawHFrac = baseHFrac * zoom;
    const maxShiftXFrac = Math.max(0, (drawWFrac - 1) / 2);
    const maxShiftYFrac = Math.max(0, (drawHFrac - 1) / 2);
    const leftPct = (0.5 - drawWFrac / 2 + offsetX * maxShiftXFrac) * 100;
    const topPct = (0.5 - drawHFrac / 2 + offsetY * maxShiftYFrac) * 100;

    return {
      position: 'absolute',
      width: `${drawWFrac * 100}%`,
      height: `${drawHFrac * 100}%`,
      left: `${leftPct}%`,
      top: `${topPct}%`,
      maxWidth: 'none',
      pointerEvents: 'none',
      userSelect: 'none',
    };
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-slate-700">Employee Photograph</label>
        <span className="text-[11px] text-slate-500">JPG, PNG, WEBP</span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        onChange={handleFileSelected}
        className="sr-only"
        aria-label="Upload employee photograph"
      />

      <div className="flex flex-col sm:flex-row items-start gap-4 p-3 rounded-lg border border-slate-200 bg-slate-50/70">
        {/* Live aspect-ratio-matched photo slot */}
        <div
          className="relative shrink-0 w-24 rounded-md overflow-hidden border border-slate-300 bg-white flex items-center justify-center"
          style={{ aspectRatio: `${aspectRatio}` }}
        >
          {photoDataUrl ? (
            <img
              src={photoDataUrl}
              alt="Employee preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50/60 transition-colors p-2 cursor-pointer"
            >
              <ImagePlus className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-tight text-center">Upload Photo</span>
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          <p className="text-xs text-slate-600 leading-relaxed">
            Automatically fitted to the card&apos;s lower-left photo area without distortion. You can drag to reposition and zoom after selecting a file.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              {photoDataUrl ? 'Replace Photo' : 'Choose Photo'}
            </button>

            {photoDataUrl && (
              <>
                <button
                  type="button"
                  onClick={() => openCropper(photoDataUrl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Crop className="w-3.5 h-3.5" />
                  Adjust Crop
                </button>
                <button
                  type="button"
                  onClick={() => onChange(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-red-200 bg-white text-red-600 hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 font-medium" role="alert">
          {error}
        </p>
      )}

      {/* Interactive Crop & Reposition Modal */}
      {cropSource && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Crop and reposition employee photo"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Crop &amp; Reposition Photo</h3>
                <p className="text-xs text-slate-500">Drag the image to frame the face inside the card box.</p>
              </div>
              <button
                type="button"
                onClick={() => setCropSource(null)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close crop dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 bg-slate-50">
              <div className="flex justify-center">
                <div
                  ref={cropFrameRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="relative w-56 rounded-md overflow-hidden bg-slate-200 border-2 border-blue-600 cursor-grab active:cursor-grabbing touch-none shadow-sm"
                  style={{ aspectRatio: `${aspectRatio}` }}
                >
                  <img
                    src={cropSource}
                    alt="Crop preview"
                    draggable={false}
                    style={getPreviewImageStyle()}
                  />
                  {/* Subtle rule-of-thirds guides */}
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-35">
                    <div className="border-r border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-b border-white" />
                    <div className="border-r border-white" />
                    <div className="border-r border-white" />
                    <div />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.1).toFixed(2))))}
                  className="p-1.5 rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="flex-1 accent-blue-600 cursor-pointer"
                  aria-label="Zoom level"
                />
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.1).toFixed(2))))}
                  className="p-1.5 rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-xs tabular-nums text-slate-600 w-11 text-right">
                  {Math.round(zoom * 100)}%
                </span>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffsetX(0);
                    setOffsetY(0);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Center &amp; Reset
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setCropSource(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isApplying}
                onClick={handleApplyCrop}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {isApplying ? 'Applying...' : 'Apply Photo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
