const MAX_DIMENSION = 1000;
const TARGET_QUALITY = 0.85;

/**
 * Redimensiona e comprime fotos antes do envio para reduzir tráfego 4G e espaço em disco.
 */
export async function compressProductImage(file: File): Promise<File> {
  if (typeof window === "undefined" || file.type === "image/gif") {
    return file;
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  try {
    const { width, height } = bitmap;
    if (width <= 0 || height <= 0) {
      return file;
    }

    const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

    const blob = await encodeCanvas(canvas, "image/webp") ??
      (await encodeCanvas(canvas, "image/jpeg"));

    if (!blob) {
      return file;
    }

    // Se o arquivo original já era bem pequeno e não precisou reduzir, mantém o menor.
    if (scale === 1 && blob.size >= file.size) {
      return file;
    }

    const ext = blob.type === "image/webp" ? ".webp" : ".jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "produto";
    return new File([blob], `${baseName}${ext}`, {
      type: blob.type,
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

function encodeCanvas(canvas: HTMLCanvasElement, mimeType: string): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (blob && blob.type === mimeType) {
          resolve(blob);
        } else {
          resolve(null);
        }
      },
      mimeType,
      TARGET_QUALITY
    );
  });
}
