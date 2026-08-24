/**
 * Draws the order receipt onto a canvas and hands back a JPEG.
 *
 * Why draw it by hand instead of screenshotting the DOM: html-to-image style
 * libraries are heavy, break on web fonts, and produce different results per
 * browser. The receipt is a fixed set of fields, so a 2D canvas gives an
 * identical, predictable image everywhere — and on a phone it can go straight
 * into WhatsApp through the Web Share API.
 *
 * 1080px wide is the safe width for WhatsApp and Instagram without re-encoding.
 */

export type ReceiptData = {
  reference: string
  full_name: string
  phone: string
  wilaya: string
  commune: string
  method: 'home' | 'bureau'
  address: string
  products_total: number
  delivery_fee: number
  total: number
  items: { name: string; size: string | null; color: string; quantity: number; line_total: number }[]
}

export type ReceiptLabels = {
  brand: string
  brandSub: string
  title: string
  client: string
  phone: string
  dest: string
  method: string
  methodValue: string
  address: string
  items: string
  products: string
  fee: string
  total: string
  note: string
  currency: string
}

const W = 1080
const PAD = 76
const INK = '#14110C'
const IRON = '#211D16'
const BRASS = '#8A6F45'
const BRASS_L = '#A98A5C'
const PARCH = '#F6EFE3'
const PARCH2 = '#EDE2CE'
const MUTED = '#6B5F4B'
const LINE = '#D3C3A5'

const money = (n: number, cur: string) =>
  `${Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${cur}`

function seam(ctx: CanvasRenderingContext2D, y: number, color = LINE) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.setLineDash([9, 8])
  ctx.beginPath()
  ctx.moveTo(PAD, y)
  ctx.lineTo(W - PAD, y)
  ctx.stroke()
  ctx.restore()
}

/** Greedy wrap. Returns the lines; caller decides where to put them. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = (text || '').split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const lines: string[] = []
  let line = words[0]
  for (let i = 1; i < words.length; i++) {
    const test = `${line} ${words[i]}`
    if (ctx.measureText(test).width > maxWidth) {
      lines.push(line)
      line = words[i]
    } else line = test
  }
  lines.push(line)
  return lines
}

export async function renderReceipt(
  d: ReceiptData,
  L: ReceiptLabels,
  rtl: boolean,
): Promise<Blob> {
  // Web fonts must be resolved before measuring, or every width is wrong.
  try {
    await (document as Document & { fonts?: FontFaceSet }).fonts?.ready
  } catch {
    /* older browsers: system fonts, still fine */
  }

  const logo = await loadLogo()

  // Size the scratch surface from the real content. A fixed height would
  // silently guillotine the totals off a ten-item order.
  const estimate =
    1300 +
    d.items.length * 130 +
    (d.address ? Math.ceil(d.address.length / 34) * 44 : 0) +
    Math.ceil((L.note || '').length / 46) * 44

  const scratch = document.createElement('canvas')
  scratch.width = W
  scratch.height = Math.max(1650, Math.ceil(estimate))
  const ctx = scratch.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponible')

  const disp = 'Fraunces, Georgia, serif'
  const body = 'Karla, system-ui, sans-serif'
  const dispAr = 'Amiri, Georgia, serif'
  const bodyAr = 'Cairo, system-ui, sans-serif'
  const FD = rtl ? dispAr : disp
  const FB = rtl ? bodyAr : body

  ctx.direction = rtl ? 'rtl' : 'ltr'
  const START = rtl ? W - PAD : PAD
  const END = rtl ? PAD : W - PAD
  const alignStart: CanvasTextAlign = rtl ? 'right' : 'left'
  const alignEnd: CanvasTextAlign = rtl ? 'left' : 'right'

  ctx.fillStyle = PARCH
  ctx.fillRect(0, 0, W, scratch.height)

  // ---- header band ----
  const HEAD = 208
  ctx.fillStyle = IRON
  ctx.fillRect(0, 0, W, HEAD)

  if (logo) {
    const s = 104
    const lx = rtl ? W - PAD - s : PAD
    ctx.save()
    ctx.beginPath()
    ctx.arc(lx + s / 2, HEAD / 2, s / 2, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(logo, lx, HEAD / 2 - s / 2, s, s)
    ctx.restore()
    ctx.strokeStyle = BRASS
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(lx + s / 2, HEAD / 2, s / 2, 0, Math.PI * 2)
    ctx.stroke()
  }

  const tx = rtl ? W - PAD - 132 : PAD + 132
  ctx.textAlign = alignStart
  ctx.fillStyle = PARCH
  ctx.font = `600 46px ${FD}`
  ctx.fillText(L.brand, tx, HEAD / 2 - 4)
  ctx.fillStyle = BRASS_L
  ctx.font = `600 21px ${FB}`
  ctx.fillText(L.brandSub, tx, HEAD / 2 + 34)

  // brass stitch under the band
  ctx.save()
  ctx.strokeStyle = BRASS
  ctx.lineWidth = 6
  ctx.setLineDash([20, 14])
  ctx.beginPath()
  ctx.moveTo(0, HEAD + 3)
  ctx.lineTo(W, HEAD + 3)
  ctx.stroke()
  ctx.restore()

  let y = HEAD + 92

  // ---- reference ----
  ctx.textAlign = alignStart
  ctx.fillStyle = BRASS
  ctx.font = `700 22px ${FB}`
  ctx.fillText(L.title.toUpperCase(), START, y)
  y += 66

  ctx.fillStyle = INK
  ctx.font = `700 76px ${FD}`
  ctx.fillText(d.reference, START, y)
  y += 46

  seam(ctx, y)
  y += 56

  // ---- customer rows ----
  const rows: [string, string][] = [
    [L.client, d.full_name],
    [L.phone, d.phone],
    [L.dest, `${d.commune}, ${d.wilaya}`],
    [L.method, L.methodValue],
  ]
  if (d.address) rows.push([L.address, d.address])

  for (const [k, v] of rows) {
    ctx.font = `400 26px ${FB}`
    ctx.fillStyle = MUTED
    ctx.textAlign = alignStart
    ctx.fillText(k, START, y)

    ctx.font = `700 28px ${FB}`
    ctx.fillStyle = INK
    ctx.textAlign = alignEnd
    const maxV = W - PAD * 2 - 300
    const lines = wrap(ctx, v, maxV)
    if (lines.length <= 1) {
      ctx.fillText(v, END, y)
      y += 52
    } else {
      for (const ln of lines) {
        ctx.fillText(ln, END, y)
        y += 40
      }
      y += 12
    }
  }

  y += 10
  seam(ctx, y)
  y += 54

  // ---- items ----
  ctx.textAlign = alignStart
  ctx.fillStyle = BRASS
  ctx.font = `700 22px ${FB}`
  ctx.fillText(L.items.toUpperCase(), START, y)
  y += 48

  for (const it of d.items) {
    const opts = [it.size, it.color].filter(Boolean).join(' · ')
    const label = `${it.name}${opts ? ` — ${opts}` : ''}  ×${it.quantity}`

    ctx.font = `600 27px ${FB}`
    ctx.fillStyle = INK
    ctx.textAlign = alignStart
    const lines = wrap(ctx, label, W - PAD * 2 - 240)
    lines.forEach((ln, i) => ctx.fillText(ln, START, y + i * 38))

    ctx.textAlign = alignEnd
    ctx.font = `700 27px ${FB}`
    ctx.fillText(money(it.line_total, L.currency), END, y)

    y += lines.length * 38 + 18
  }

  y += 8
  seam(ctx, y)
  y += 52

  // ---- totals ----
  const totalRow = (k: string, v: string, big = false) => {
    ctx.textAlign = alignStart
    ctx.fillStyle = big ? INK : MUTED
    ctx.font = big ? `700 34px ${FD}` : `400 27px ${FB}`
    ctx.fillText(k, START, y)
    ctx.textAlign = alignEnd
    ctx.fillStyle = INK
    ctx.font = big ? `700 40px ${FD}` : `700 27px ${FB}`
    ctx.fillText(v, END, y)
    y += big ? 62 : 46
  }

  totalRow(L.products, money(d.products_total, L.currency))
  totalRow(L.fee, money(d.delivery_fee, L.currency))
  y += 8
  seam(ctx, y)
  y += 54
  totalRow(L.total, money(d.total, L.currency), true)

  y += 12

  // ---- footer note ----
  ctx.fillStyle = PARCH2
  const noteTop = y
  ctx.font = `400 25px ${FB}`
  const noteLines = wrap(ctx, L.note, W - PAD * 2 - 56)
  const noteH = noteLines.length * 38 + 48
  ctx.fillRect(PAD, noteTop, W - PAD * 2, noteH)
  ctx.strokeStyle = LINE
  ctx.lineWidth = 2
  ctx.strokeRect(PAD, noteTop, W - PAD * 2, noteH)

  ctx.fillStyle = MUTED
  ctx.textAlign = alignStart
  noteLines.forEach((ln, i) =>
    ctx.fillText(ln, rtl ? W - PAD - 28 : PAD + 28, noteTop + 42 + i * 38),
  )
  y = noteTop + noteH + 56

  ctx.fillStyle = MUTED
  ctx.font = `400 22px ${FB}`
  ctx.textAlign = alignStart
  ctx.fillText(new Date().toLocaleString(rtl ? 'ar-DZ' : 'fr-DZ'), START, y)
  ctx.textAlign = alignEnd
  ctx.font = `400 24px ${dispAr}`
  ctx.fillText('الرزق على الله', END, y)
  y += 46

  // ---- crop to content ----
  const H = Math.min(scratch.height, Math.round(y + 30))
  const out = document.createElement('canvas')
  out.width = W
  out.height = H
  const octx = out.getContext('2d')
  if (!octx) throw new Error('Canvas indisponible')
  octx.fillStyle = PARCH
  octx.fillRect(0, 0, W, H)
  octx.drawImage(scratch, 0, 0, W, H, 0, 0, W, H)

  // brass stitch along the bottom edge, mirroring the header
  octx.save()
  octx.strokeStyle = BRASS
  octx.lineWidth = 6
  octx.setLineDash([20, 14])
  octx.beginPath()
  octx.moveTo(0, H - 3)
  octx.lineTo(W, H - 3)
  octx.stroke()
  octx.restore()

  const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/jpeg', 0.92))
  if (!blob) throw new Error('Image impossible')
  return blob
}

function loadLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = '/logo-512.png'
  })
}

/** Share sheet on phones (straight into WhatsApp), download on desktop. */
export async function saveOrShare(blob: Blob, filename: string, title: string) {
  const file = new File([blob], filename, { type: 'image/jpeg' })
  const nav = navigator as Navigator & {
    canShare?: (d: ShareData) => boolean
    share?: (d: ShareData) => Promise<void>
  }
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title })
      return 'shared'
    } catch (e) {
      // User dismissed the sheet — not an error, and not a reason to download.
      if ((e as Error)?.name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'downloaded'
}
