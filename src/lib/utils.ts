/** Algerian mobile: 05/06/07 + 8 digits. Spaces and dashes are tolerated on input. */
export const PHONE_RE = /^0[5-7][0-9]{8}$/
/** Second number may be a landline (02x, 03x, 04x) or a mobile. */
export const PHONE2_RE = /^0[1-9][0-9]{7,8}$/

export const digits = (s: string) => (s || '').replace(/[^0-9]/g, '')

export const isPhone = (s: string) => PHONE_RE.test(digits(s))
export const isPhone2 = (s: string) => PHONE2_RE.test(digits(s))

/** 4500 -> "4 500 DA" (narrow no-break space so it never wraps mid-number) */
export function money(n: number, currency = 'DA') {
  const s = Math.round(n || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F')
  return `${s}\u00A0${currency}`
}

export function slugify(s: string) {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

export function dt(iso: string | null) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString('fr-DZ', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Escape user text before putting it in a CSV/XLSX cell that Excel might evaluate. */
export function safeCell(v: string | number | null | undefined) {
  const s = v == null ? '' : String(v)
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
}

/** Map a Postgres error from place_order() to a dictionary key. */
export function orderErrorKey(message: string): string {
  const known = [
    'BAD_NAME', 'BAD_PHONE', 'BAD_PHONE2', 'BAD_WILAYA', 'BAD_COMMUNE', 'BAD_METHOD',
    'METHOD_OFF', 'BAD_ADDRESS', 'EMPTY_CART', 'CART_TOO_BIG', 'BAD_QTY', 'MIN_QTY', 'RATE_LIMIT',
    'PHONE_BLOCKED', 'PRODUCT_UNAVAILABLE', 'VARIANT_UNAVAILABLE', 'VARIANT_REQUIRED',
    'OUT_OF_STOCK', 'TOO_FAST', 'REJECTED',
  ]
  const hit = known.find((k) => (message || '').includes(k))
  if (hit) return `err.${hit}`
  if (/fetch|network|Failed to fetch/i.test(message || '')) return 'err.NETWORK'
  return 'err.generic'
}
