import type { AttachmentKind } from '../types/chat';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_MESSAGE = 6;

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const DOCUMENT_EXTENSIONS = new Set(['.pdf', '.txt', '.doc', '.docx', '.xls', '.xlsx', '.pptx']);

export function getFileExtension(filename: string): string {
  const dotIdx = filename.lastIndexOf('.');
  if (dotIdx === -1) return '';
  return filename.slice(dotIdx).toLowerCase();
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateClientFile(
  file: File,
  source: 'gallery' | 'camera' | 'files',
): { valid: true; kind: AttachmentKind; extension: string } | { valid: false; error: string } {
  const ext = getFileExtension(file.name);

  if (source === 'gallery' || source === 'camera') {
    const isAllowedImageExt = IMAGE_EXTENSIONS.has(ext);
    const isAllowedImageMime =
      file.type === 'image/jpeg' ||
      file.type === 'image/jpg' ||
      file.type === 'image/png' ||
      file.type === 'image/webp';

    if (!isAllowedImageExt && !isAllowedImageMime) {
      return {
        valid: false,
        error: `"${file.name}" is not a supported image. Please choose JPG, JPEG, PNG, or WEBP.`,
      };
    }
    if (file.size === 0) {
      return { valid: false, error: `"${file.name}" is empty.` };
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return {
        valid: false,
        error: `"${file.name}" (${formatFileSize(file.size)}) exceeds the 10 MB image limit.`,
      };
    }
    return {
      valid: true,
      kind: 'image',
      extension: isAllowedImageExt ? ext : '.jpg',
    };
  }

  // source === 'files' (accepts both documents and images if user picks from Android file browser)
  if (IMAGE_EXTENSIONS.has(ext)) {
    if (file.size === 0) return { valid: false, error: `"${file.name}" is empty.` };
    if (file.size > MAX_IMAGE_BYTES) {
      return {
        valid: false,
        error: `"${file.name}" (${formatFileSize(file.size)}) exceeds the 10 MB image limit.`,
      };
    }
    return { valid: true, kind: 'image', extension: ext };
  }

  if (DOCUMENT_EXTENSIONS.has(ext)) {
    if (file.size === 0) return { valid: false, error: `"${file.name}" is empty.` };
    if (file.size > MAX_DOCUMENT_BYTES) {
      return {
        valid: false,
        error: `"${file.name}" (${formatFileSize(file.size)}) exceeds the 15 MB document limit.`,
      };
    }
    return { valid: true, kind: 'document', extension: ext };
  }

  return {
    valid: false,
    error: `"${file.name}" is not supported. Allowed: JPG, PNG, WEBP, PDF, TXT, DOC, DOCX, XLS, XLSX, PPTX.`,
  };
}

export async function createThumbnailDataUrl(file: File, maxDimension = 560): Promise<string | undefined> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(undefined);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(undefined);
    };
    img.src = objectUrl;
  });
}

export async function normalizeCameraPhoto(file: File): Promise<File> {
  // If a phone camera outputs > 9 MB or non-standard image MIME (e.g. HEIC decoded by browser), convert/compress to JPEG
  const ext = getFileExtension(file.name);
  const standardImage =
    (IMAGE_EXTENSIONS.has(ext) ||
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      file.type === 'image/webp') &&
    file.size <= MAX_IMAGE_BYTES;

  if (standardImage) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 2048;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, '') || 'camera-photo';
            resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.88,
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export interface UploadedFileResponse {
  id: string;
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
}

export function uploadSingleFileWithProgress(
  file: File,
  onProgress: (percent: number, stage: 'uploading' | 'processing') => void,
): Promise<UploadedFileResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('files', file);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct, pct >= 99 ? 'processing' : 'uploading');
      }
    };

    xhr.upload.onload = () => {
      onProgress(100, 'processing');
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as {
          files?: UploadedFileResponse[];
          error?: string;
          errors?: Array<{ name: string; error: string }>;
        };
        if (xhr.status >= 200 && xhr.status < 300 && data.files && data.files.length > 0) {
          resolve(data.files[0]);
          return;
        }
        const errMsg =
          data.error ||
          data.errors?.[0]?.error ||
          `Upload failed (${xhr.status}). Please try again.`;
        reject(new Error(errMsg));
      } catch {
        reject(new Error(`Upload failed (${xhr.status}). Please try again.`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading file. Please check your connection.'));
    };

    xhr.open('POST', '/api/upload');
    xhr.send(formData);
  });
}
