const DEFAULT_CURRENCY = (import.meta.env.VITE_DEFAULT_CURRENCY as string | undefined) || 'INR';
const DEFAULT_LOCALE = (import.meta.env.VITE_DEFAULT_LOCALE as string | undefined) || 'en-IN';

export function formatCurrency(amount: number | null | undefined): string {
  const safeValue = Number.isFinite(amount) ? Number(amount) : 0;
  return new Intl.NumberFormat(DEFAULT_LOCALE, {
    style: 'currency',
    currency: DEFAULT_CURRENCY,
    maximumFractionDigits: 2,
  }).format(safeValue);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toISODate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function sanitizeErrorMessage(error: unknown, fallback = 'Operation failed. Please try again.'): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error instanceof Error) {
    const msg = error.message;
    // Strip internal PostgreSQL/stack details while preserving actionable validation errors
    if (msg.includes('JWT') || msg.includes('row-level security')) {
      return 'You do not have permission to perform this action.';
    }
    if (msg.includes('duplicate key')) {
      return 'A record with this unique identifier already exists.';
    }
    return msg || fallback;
  }
  return fallback;
}

/**
 * Converts supported uploaded image files (PNG/JPEG) into WebP format on the client
 * to enforce the WebP image standard and reduce bandwidth before Supabase Storage upload.
 */
export async function convertImageToWebP(file: File, quality = 0.82, maxWidth = 1400): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/webp') {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((result) => resolve(result), 'image/webp', quality)
  );
  if (!blob) return file;

  const baseName = file.name.replace(/\.[^.]+$/, '');
  return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
}

export function generateReferenceCode(prefix: string): string {
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}
