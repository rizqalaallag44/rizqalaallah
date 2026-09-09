import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { pick, useI18n } from '../lib/i18n'
import { supabase, type Product, type Variant } from '../lib/supabase'
import { MAX_PER_LINE, useCart } from '../lib/cart'
import { money } from '../lib/utils'
import { IconCoins, IconPhone, IconTruck, Placeholder, useToast } from '../components/ui'

export default function ProductPage() {
  const { slug } = useParams()
  const { t, lang } = useI18n()
  const cart = useCart()
  const toast = useToast()

  const [p, setP] = useState<Product | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading')
  const [shot, setShot] = useState(0)
  const [size, setSize] = useState<string | null>(null)
  const [color, setColor] = useState<string | null>(null)
  const [qty, setQty] = useState(1)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    let alive = true
    setState('loading')
    ;(async () => {
      const { data } = await supabase
        .from('products')
        .select('*, product_images(*), product_variants(*)')
        .eq('slug', slug ?? '')
        .maybeSingle()
      if (!alive) return
      if (!data) { setState('missing'); return }
      const prod = data as Product
      prod.product_images = [...(prod.product_images ?? [])].sort((a, b) => a.position - b.position)
      setP(prod)
      setShot(0)
      setSize(null)
      setColor(null)
      setQty(Math.max(1, prod.min_quantity || 1))
      setTouched(false)
      setState('ok')
    })()
    return () => { alive = false }
  }, [slug])

  const variants = useMemo(() => (p?.product_variants ?? []).filter((v) => v.is_active), [p])
  const sizes = useMemo(
    () => [...new Set(variants.map((v) => v.size).filter((s): s is string => !!s))],
    [variants],
  )
  const colors = useMemo(() => {
    const seen = new Map<string, Variant>()
    for (const v of variants) if (v.color_fr && !seen.has(v.color_fr)) seen.set(v.color_fr, v)
    return [...seen.values()]
  }, [variants])

  const selected = useMemo(() => {
    if (variants.length === 0) return null
    return (
      variants.find(
        (v) => (sizes.length === 0 || v.size === size) && (colors.length === 0 || v.color_fr === color),
      ) ?? null
    )
  }, [variants, sizes, colors, size, color])

  const needsChoice = variants.length > 0 && !selected
  const stockLeft = selected?.stock ?? null
  const soldOut =
    (variants.length > 0 && variants.every((v) => v.stock !== null && v.stock <= 0)) ||
    (selected != null && selected.stock !== null && selected.stock <= 0)

  const sizeAvailable = (s: string) =>
    variants.some((v) => v.size === s && (colors.length === 0 || !color || v.color_fr === color) && (v.stock === null || v.stock > 0))
  const colorAvailable = (c: string) =>
    variants.some((v) => v.color_fr === c && (sizes.length === 0 || !size || v.size === size) && (v.stock === null || v.stock > 0))

  if (state === 'loading') {
    return (
      <div className="wrap pdp">
        <div className="gallery"><div className="gallery-main skel" /></div>
        <div><div className="skel" style={{ height: 34, marginBottom: 14 }} /><div className="skel" style={{ height: 200 }} /></div>
      </div>
    )
  }

  if (state === 'missing' || !p) {
    return (
      <div className="wrap empty" style={{ padding: '90px 20px' }}>
        <h4>{t('p.notfound')}</h4>
        <Link className="btn btn-ghost" to="/boutique">{t('p.back')}</Link>
      </div>
    )
  }

  const imgs = p.product_images ?? []
  const onSale = p.compare_at != null && p.compare_at > p.price
  const minQty = Math.max(1, p.min_quantity || 1)
  const maxQty = stockLeft != null ? Math.min(MAX_PER_LINE, stockLeft) : MAX_PER_LINE
  const canAdd = p.is_active && !soldOut && !needsChoice

  function add() {
    setTouched(true)
    if (!p || !canAdd) return
    cart.add(p, selected, qty)
    cart.setOpen(true)
    toast.show(t('p.added'))
  }

  return (
    <>
      <div className="wrap pdp">
        <div className="gallery">
          <div className="gallery-main">
            {imgs[shot] ? (
              <img src={imgs[shot].url} alt={pick(lang, p.name_fr, p.name_ar)} />
            ) : (
              <Placeholder />
            )}
          </div>
          {imgs.length > 1 && (
            <div className="thumbs">
              {imgs.map((im, i) => (
                <button key={im.id} className={i === shot ? 'on' : ''} onClick={() => setShot(i)} aria-label={`${i + 1}`}>
                  <img src={im.url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pdp-info stack" style={{ ['--gap' as string]: '20px' }}>
          <div>
            <h1>{pick(lang, p.name_fr, p.name_ar)}</h1>
            <div className="pdp-price">
              {money(p.price, t('currency'))}
              {onSale && <s>{money(p.compare_at!, t('currency'))}</s>}
            </div>
          </div>

          {pick(lang, p.description_fr, p.description_ar) && (
            <p className="pdp-desc">{pick(lang, p.description_fr, p.description_ar)}</p>
          )}

          <hr className="seam" />

          {sizes.length > 0 && (
            <div>
              <span className="opt-label">{t('p.size')}</span>
              <div className="opt-row">
                {sizes.map((s2) => (
                  <button
                    key={s2}
                    className={`chip ${size === s2 ? 'on' : ''}`}
                    disabled={!sizeAvailable(s2)}
                    onClick={() => setSize(size === s2 ? null : s2)}
                  >
                    {s2}
                  </button>
                ))}
              </div>
              {touched && !size && <div className="err">{t('p.pickSize')}</div>}
            </div>
          )}

          {colors.length > 0 && (
            <div>
              <span className="opt-label">{t('p.color')}</span>
              <div className="opt-row">
                {colors.map((v) => (
                  <button
                    key={v.color_fr!}
                    className={`chip chip-color ${color === v.color_fr ? 'on' : ''}`}
                    disabled={!colorAvailable(v.color_fr!)}
                    onClick={() => setColor(color === v.color_fr ? null : v.color_fr)}
                  >
                    {v.color_hex && <i className="dot" style={{ background: v.color_hex }} />}
                    {pick(lang, v.color_fr, v.color_ar)}
                  </button>
                ))}
              </div>
              {touched && !color && <div className="err">{t('p.pickColor')}</div>}
            </div>
          )}

          {minQty > 1 && (
            <div className="notice">{t('p.minQty').replace('{n}', String(minQty))}</div>
          )}

          {stockLeft != null && stockLeft > 0 && stockLeft <= 5 && (
            <div className="notice">{t('p.left')} : {stockLeft}</div>
          )}

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="opt-label" style={{ marginBottom: 0, width: '100%' }}>{t('p.qty')}</span>
            <div className="qty">
              <button onClick={() => setQty((q) => Math.max(minQty, q - 1))} disabled={qty <= minQty} aria-label="-">−</button>
              <span>{qty}</span>
              <button onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label="+">+</button>
            </div>
            <button className="btn pdp-desktop-cta" style={{ flex: 1, minWidth: 200 }} onClick={add} disabled={!p.is_active || soldOut}>
              {soldOut ? t('p.out') : !p.is_active ? t('p.unavailable') : t('p.add')}
            </button>
          </div>

          <hr className="seam" />

          <div className="reassure">
            <div><IconCoins /><span>{t('p.r1')}</span></div>
            <div><IconTruck /><span>{t('p.r2')}</span></div>
            <div><IconPhone /><span>{t('p.r3')}</span></div>
          </div>
        </div>
      </div>

      <div className="buybar">
        <div className="p">{money(p.price * qty, t('currency'))}</div>
        <button className="btn" onClick={add} disabled={!p.is_active || soldOut}>
          {soldOut ? t('p.out') : t('p.add')}
        </button>
      </div>

      {toast.node}
    </>
  )
}
