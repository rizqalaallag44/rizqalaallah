import { Link } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import { pick, useI18n } from '../lib/i18n'
import { money } from '../lib/utils'
import type { Product } from '../lib/supabase'

/* ---------------- icons (stroke = thread) ---------------- */
const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const IconBag = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" {...s}>
    <path d="M4 7h16l-1.2 13H5.2L4 7Z" />
    <path d="M8.5 7V5.5a3.5 3.5 0 1 1 7 0V7" />
  </svg>
)
export const IconClose = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" {...s}><path d="M6 6l12 12M18 6 6 18" /></svg>
)
export const IconMenu = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" {...s}><path d="M4 7h16M4 12h16M4 17h16" /></svg>
)
export const IconArrow = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" {...s}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)
export const IconCheck = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...s}><path d="m5 13 4.5 4.5L19 7" /></svg>
)
export const IconPhone = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" {...s}>
    <path d="M6 3h3l1.6 4.2-2 1.3a12 12 0 0 0 6.9 6.9l1.3-2L21 15v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4 5.2 2 2 0 0 1 6 3Z" />
  </svg>
)
export const IconTruck = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" {...s}>
    <path d="M2 6h11v10H2zM13 9h4.5L21 12.5V16h-8z" /><circle cx="6.5" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" />
  </svg>
)
export const IconCoins = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" {...s}>
    <ellipse cx="12" cy="6.5" rx="7" ry="3" /><path d="M5 6.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" />
    <path d="M5 11.5v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" />
  </svg>
)

/* ---------------- social ---------------- */
export const IconFacebook = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
    <path d="M14 8.5V6.8c0-.7.2-1.1 1.2-1.1H17V3h-2.6C11.7 3 11 4.4 11 6.5v2H9v2.8h2V21h3v-9.7h2.4l.3-2.8H14Z" />
  </svg>
)
export const IconInstagram = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...s}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none" />
  </svg>
)
export const IconTiktok = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
    <path d="M16.5 3h-2.7v12.1a2.4 2.4 0 1 1-2-2.4v-2.7a5.1 5.1 0 1 0 4.7 5V9.4a6.4 6.4 0 0 0 3.6 1.1V7.8a3.7 3.7 0 0 1-3.6-3.6V3Z" />
  </svg>
)
export const IconWhatsapp = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2Zm0 1.9a8.1 8.1 0 1 1-4.1 15.1l-.3-.2-3 .8.8-2.9-.2-.3A8.1 8.1 0 0 1 12 3.9Zm-3.1 4c-.2 0-.5.1-.7.4-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.7 2.7 4.2 3.7 2.1.8 2.5.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.5-.3-1.6-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-2-1.2 7.4 7.4 0 0 1-1.3-1.7c-.1-.2 0-.4.1-.5l.4-.5.3-.5v-.5l-.7-1.7c-.2-.4-.4-.4-.6-.4h-.5Z" />
  </svg>
)

/* ---------------- toast ---------------- */
export function Toast({ msg, bad, onDone }: { msg: string; bad?: boolean; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, 3200)
    return () => clearTimeout(id)
  }, [msg, onDone])
  return (
    <div className="toast" role="status" aria-live="polite">
      <div className={bad ? 'bad' : ''}>{msg}</div>
    </div>
  )
}

export function useToast() {
  const [t, setT] = useState<{ msg: string; bad?: boolean } | null>(null)
  const node = t ? <Toast msg={t.msg} bad={t.bad} onDone={() => setT(null)} /> : null
  return {
    node,
    show: (msg: string) => setT({ msg }),
    fail: (msg: string) => setT({ msg, bad: true }),
  }
}

/* ---------------- placeholder ---------------- */
export const Placeholder = ({ label = 'Rizqalaallah' }: { label?: string }) => (
  <div className="ph">{label}</div>
)

/* ---------------- product card ---------------- */
export function ProductCard({ p, categoryName }: { p: Product; categoryName?: string }) {
  const { lang, t } = useI18n()
  const imgs = [...(p.product_images ?? [])].sort((a, b) => a.position - b.position)
  const variants = p.product_variants ?? []
  const soldOut =
    variants.length > 0 && variants.every((v) => !v.is_active || (v.stock !== null && v.stock <= 0))
  const onSale = p.compare_at != null && p.compare_at > p.price
  const minQty = Math.max(1, p.min_quantity || 1)

  return (
    <Link className="card" to={`/produit/${p.slug}`}>
      <div className="card-media">
        {soldOut && <span className="tag tag-out">{t('p.out')}</span>}
        {!soldOut && onSale && <span className="tag">-{Math.round((1 - p.price / p.compare_at!) * 100)}%</span>}
        {!soldOut && !onSale && minQty > 1 && (
          <span className="tag tag-lot">{t('p.minBadge').replace('{n}', String(minQty))}</span>
        )}
        {imgs[0] ? (
          <>
            <img src={imgs[0].url} alt={pick(lang, p.name_fr, p.name_ar)} loading="lazy" />
            {imgs[1] && <img className="alt-shot" src={imgs[1].url} alt="" loading="lazy" />}
          </>
        ) : (
          <Placeholder />
        )}
      </div>
      <div className="card-body">
        {categoryName && <div className="card-cat">{categoryName}</div>}
        <div className="card-name">{pick(lang, p.name_fr, p.name_ar)}</div>
        <div className="card-price">
          {money(p.price, t('currency'))}
          {onSale && <s>{money(p.compare_at!, t('currency'))}</s>}
        </div>
      </div>
    </Link>
  )
}

/* ---------------- misc ---------------- */
export const Seam = () => <hr className="seam" />

export function Field({
  label, required, error, hint, children,
}: { label: string; required?: boolean; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>
        {label} {required && <i className="req">*</i>}
      </span>
      {children}
      {error && <div className="err">{error}</div>}
      {!error && hint && <div className="hint">{hint}</div>}
    </label>
  )
}
