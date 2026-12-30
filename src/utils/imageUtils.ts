/**
 * Load an image from a data URL, object URL, or path and return HTMLImageElement.
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src.slice(0, 64)}`));
    img.src = src;
  });
}

/**
 * Convert a base64 data URL into a binary Blob for efficient IndexedDB storage.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = /:(.*?);/.exec(parts[0] || '');
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Convert a Blob or object URL image into a data URL + natural dimensions for jsPDF.
 */
export async function imageSrcToDataUrl(
  src: string,
  preferredFormat?: 'PNG' | 'JPEG'
): Promise<{ dataUrl: string; width: number; height: number; format: 'PNG' | 'JPEG' }> {
  const img = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 600;
  canvas.height = img.naturalHeight || 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context for image encoding.');
  }
  const format: 'PNG' | 'JPEG' =
    preferredFormat ?? (src.startsWith('data:image/png') ? 'PNG' : 'JPEG');
  if (format === 'JPEG') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);
  return {
    dataUrl:
      format === 'PNG' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.92),
    width: canvas.width,
    height: canvas.height,
    format,
  };
}

/**
 * Convert an image URL or asset path to a PNG data URL + natural dimensions
 * (cached in memory so bulk PDF exports never re-fetch the ILJIN logo).
 */
const logoCache = new Map<string, { dataUrl: string; width: number; height: number }>();

export async function fetchImageAsDataUrl(
  src: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  const cached = logoCache.get(src);
  if (cached) return cached;

  const img = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 1000;
  canvas.height = img.naturalHeight || 309;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context for logo loading.');
  }
  ctx.drawImage(img, 0, 0);
  const result = {
    dataUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height,
  };
  logoCache.set(src, result);
  return result;
}

/**
 * Crop & scale an uploaded employee photo to exact aspect ratio matching
 * the Skill Card's lower-left photo area while preventing any distortion.
 */
export async function cropPhotoToDataUrl(
  sourceDataUrl: string,
  options: {
    aspectRatio: number;
    zoom: number;
    offsetX: number;
    offsetY: number;
    outputWidth?: number;
  }
): Promise<string> {
  const img = await loadImage(sourceDataUrl);
  const outW = options.outputWidth ?? 600;
  const outH = Math.round(outW / options.aspectRatio);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable for cropping.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);

  const imgRatio = img.naturalWidth / img.naturalHeight;
  let baseW: number;
  let baseH: number;
  if (imgRatio > options.aspectRatio) {
    baseH = outH;
    baseW = baseH * imgRatio;
  } else {
    baseW = outW;
    baseH = baseW / imgRatio;
  }

  const drawW = baseW * options.zoom;
  const drawH = baseH * options.zoom;

  const maxShiftX = Math.max(0, (drawW - outW) / 2);
  const maxShiftY = Math.max(0, (drawH - outH) / 2);

  const dx = (outW - drawW) / 2 + options.offsetX * maxShiftX;
  const dy = (outH - drawH) / 2 + options.offsetY * maxShiftY;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);

  return canvas.toDataURL('image/jpeg', 0.92);
}

/**
 * Crop & scale an uploaded photo directly to a compact binary JPEG Blob.
 */
export async function cropPhotoToBlob(
  sourceUrl: string,
  options: {
    aspectRatio: number;
    zoom: number;
    offsetX: number;
    offsetY: number;
    outputWidth?: number;
  }
): Promise<Blob> {
  const dataUrl = await cropPhotoToDataUrl(sourceUrl, options);
  return dataUrlToBlob(dataUrl);
}

/**
 * Resize an uploaded raw image if it is excessively large (> 2000px) so
 * browser memory stays fast during cropping & bulk PDF generation.
 */
export function readFileAsOptimizedDataUrl(file: File, maxDimension = 2000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = async () => {
      try {
        const rawUrl = String(reader.result);
        const img = await loadImage(rawUrl);
        if (img.naturalWidth <= maxDimension && img.naturalHeight <= maxDimension) {
          resolve(rawUrl);
          return;
        }
        const scale = Math.min(maxDimension / img.naturalWidth, maxDimension / img.naturalHeight);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.92));
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to process image file.'));
      }
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Validates that a binary Blob is actually a decodable image.
 */
export async function validateImageBlob(blob: Blob): Promise<boolean> {
  const url = URL.createObjectURL(blob);
  try {
    await loadImage(url);
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function getImageNaturalSize(
  src: string
): Promise<{ width: number; height: number }> {
  return loadImage(src).then((img) => ({
    width: img.naturalWidth || 1,
    height: img.naturalHeight || 1,
  }));
}

export function sanitizeFilename(value: string): string {
  return (
    value
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'skill_card'
  );
}
