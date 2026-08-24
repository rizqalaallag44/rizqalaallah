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

  return (
    <Link className="card" to={`/produit/${p.slug}`}>
      <div className="card-media">
        {soldOut && <span className="tag tag-out">{t('p.out')}</span>}
        {!soldOut && onSale && <span className="tag">-{Math.round((1 - p.price / p.compare_at!) * 100)}%</span>}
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
