import { digits } from './utils'

export type Store = {
  phone: string
  phone2: string
  whatsapp: string
  instagram: string
  facebook: string
  tiktok: string
  announcement_fr: string
  announcement_ar: string
}

export const EMPTY_STORE: Store = {
  phone: '',
  phone2: '',
  whatsapp: '',
  instagram: '',
  facebook: '',
  tiktok: '',
  announcement_fr: '',
  announcement_ar: '',
}

/**
 * The shop owner will paste whatever is easiest: a full URL, a bare handle,
 * "@handle", or "instagram.com/x". All of those should produce a working link
 * rather than a broken one, so we normalise here instead of nagging in the form.
 */
function link(value: string, host: string, prefix = ''): string {
  const v = (value || '').trim()
  if (!v) return ''
  if (/^https?:\/\//i.test(v)) return v
  if (v.startsWith(host) || v.startsWith(`www.${host}`)) return `https://${v.replace(/^www\./, '')}`
  return `https://${host}/${prefix}${v.replace(/^@/, '')}`
}

export const instagramUrl = (v: string) => link(v, 'instagram.com')
export const facebookUrl = (v: string) => link(v, 'facebook.com')
export const tiktokUrl = (v: string) => link(v, 'tiktok.com', '@')

/** 0555 12 34 56 -> https://wa.me/213555123456 */
export function whatsappUrl(v: string): string {
  const raw = (v || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) return raw
  let d = digits(raw)
  if (!d) return ''
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('0')) d = `213${d.slice(1)}`
  else if (!d.startsWith('213')) d = `213${d}`
  return `https://wa.me/${d}`
}

export const telUrl = (v: string) => {
  const d = (v || '').replace(/[^\d+]/g, '')
  return d ? `tel:${d}` : ''
}
