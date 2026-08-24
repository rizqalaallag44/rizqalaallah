/**
 * Browser-side image compression, run before anything reaches Supabase.
 *
 * A phone photo is 3–5 MB. The shop renders product images at ~700 CSS px,
 * so anything past 1400 px is pixels nobody will ever see — and every one of
 * them is billed against the storage egress quota. Resizing to 1400 px and
 * re-encoding as WebP q82 lands a typical photo at 120–180 KB, visually
 * identical on screen, roughly 25x smaller, and 25x faster to upload on
 * Algerian mobile data.
 *
 * Everything happens on the client. No server, no library, no cost.
 */

export type CompressOptions = {
  /** Longest edge, in pixels. */
  maxEdge?: number
  /** WebP quality, 0–1. Below ~0.75 fabric folds go blotchy. */
  quality?: number
  /** Files already this small and correctly sized are passed through untouched. */
  skipUnderBytes?: number
}

export const DEFAULTS: Required<CompressOptions> = {
  maxEdge: 1400,
  quality: 0.82,
  skipUnderBytes: 220 * 1024,
}

export type CompressResult = {
  file: File
  original: number
  compressed: number
  width: number
  height: number
  skipped: boolean
}

/** WebP encoding is universal now, but verify rather than assume. */
let webpSupport: boolean | null = null
function supportsWebp(): boolean {
  if (webpSupport !== null) return webpSupport
  const c = document.createElement('canvas')
  c.width = c.height = 1
  webpSupport = c.toDataURL('image/webp').startsWith('data:image/webp')
  return webpSupport
}

/**
 * Phone cameras store the sensor image unrotated plus an orientation flag.
 * Drawing to a canvas discards that flag, which is why naive browser resizing
 * famously turns portrait shots sideways. createImageBitmap with
 * imageOrientation:'from-image' applies the rotation for us; the manual path
 * below is the fallback for browsers that lack it.
 */
async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      /* fall through */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Image illisible'))
      img.src = url
    })
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

function renamed(name: string, ext: string) {
  const base = name.replace(/\.[^.]+$/, '').replace(/[^\w\-]+/g, '-').slice(0, 40) || 'photo'
  return `${base}.${ext}`
}

export async function compressImage(file: File, opts: CompressOptions = {}): Promise<CompressResult> {
  const { maxEdge, quality, skipUnderBytes } = { ...DEFAULTS, ...opts }

  // Never re-encode something that is already small — a second pass only
  // throws away quality it cannot get back.
  if (file.size <= skipUnderBytes && /image\/(webp|avif)/.test(file.type)) {
    return { file, original: file.size, compressed: file.size, width: 0, height: 0, skipped: true }
  }

  const bmp = await loadBitmap(file)
  const srcW = 'width' in bmp ? bmp.width : 0
  const srcH = 'height' in bmp ? bmp.height : 0
  if (!srcW || !srcH) throw new Error('Image illisible')

  // Aspect ratio is preserved on purpose: the product grid crops visually with
  // object-fit, so cropping here would permanently cut off someone's head.
  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH))
  const w = Math.max(1, Math.round(srcW * scale))
  const h = Math.max(1, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponible')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  // Flatten transparency onto white so PNG logos don't turn black in WebP.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bmp as CanvasImageSource, 0, 0, w, h)
  if ('close' in bmp && typeof bmp.close === 'function') bmp.close()

  const type = supportsWebp() ? 'image/webp' : 'image/jpeg'
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, type, quality))
  if (!blob) throw new Error('Compression impossible')

  // Re-encoding a small, already-efficient file can make it bigger. Keep
  // whichever is smaller, but only if the original was not oversized.
  if (blob.size >= file.size && scale === 1) {
    return { file, original: file.size, compressed: file.size, width: srcW, height: srcH, skipped: true }
  }

  const out = new File([blob], renamed(file.name, type === 'image/webp' ? 'webp' : 'jpg'), {
    type,
    lastModified: Date.now(),
  })

  // Note: the canvas output carries no EXIF, so GPS coordinates of the
  // workshop are stripped along with everything else.
  return { file: out, original: file.size, compressed: out.size, width: w, height: h, skipped: false }
}

export function kb(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} Mo`
    : `${Math.max(1, Math.round(bytes / 1024))} Ko`
}
