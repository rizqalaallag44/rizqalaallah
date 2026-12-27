import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { pick, useI18n } from '../lib/i18n'
import { supabase, type Product, type Variant } from '../lib/supabase'
import { MAX_PER_LINE } from '../lib/limits'
import { money } from '../lib/utils'
import { IconCoins, IconPhone, IconTruck, Placeholder } from '../components/ui'
import OrderForm from '../components/OrderForm'

export default function ProductPage() {
  const { slug } = useParams()
  const { t, lang } = useI18n()

  const [p, setP] = useState<Product | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading')
  const [shot, setShot] = useState(0)
  const [size, setSize] = useState<string | null>(null)
  const [color, setColor] = useState<string | null>(null)
  const [qtyText, setQtyText] = useState('1')
  const [touched, setTouched] = useState(false)
  // Shown when the customer tries to go below the minimum or above the maximum,
  // so the +/- buttons never look like they silently did nothing.
  const [flash, setFlash] = useState<{ kind: 'min' | 'max'; n: number } | null>(null)
  const flashTimer = useRef<number | undefined>(undefined)
  const optsRef = useRef<HTMLDivElement>(null)
  const qtyRef = useRef<HTMLDivElement>(null)
  const [pastBuy, setPastBuy] = useState(false)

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
      // Pre-select what most people would pick, so ordering is one fewer tap:
      // the first colour that is actually in stock, and the size if there is only one.
      const act = (prod.product_variants ?? []).filter((v) => v.is_active)
      const firstColor = act.find((v) => v.color_fr && (v.stock === null || v.stock > 0))?.color_fr ?? null
      const onlySizes = [...new Set(act.map((v) => v.size).filter((x): x is string => !!x))]
      setSize(onlySizes.length === 1 ? onlySizes[0] : null)
      setColor(firstColor)
      setQtyText(String(Math.max(1, prod.min_quantity || 1)))
      setFlash(null)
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
  const maxQty = Math.max(minQty, stockLeft != null ? Math.min(MAX_PER_LINE, stockLeft) : MAX_PER_LINE)
  const typed = parseInt(qtyText, 10) || 0
  const qty = Math.min(maxQty, Math.max(minQty, typed))
  const qtyBad = typed < minQty || typed > maxQty
  const soldOutAll = variants.length > 0 && variants.every((v) => v.stock !== null && v.stock <= 0)

  function showFlash(kind: 'min' | 'max') {
    setFlash((f) => ({ kind, n: (f?.n ?? 0) + 1 }))
    window.clearTimeout(flashTimer.current)
    flashTimer.current = window.setTimeout(() => setFlash(null), 4000)
  }

  function minus() {
    if (qty <= minQty) { showFlash('min'); return }
    setQtyText(String(qty - 1))
  }
  function plus() {
    if (qty >= maxQty) { showFlash('max'); return }
    setQtyText(String(qty + 1))
  }
  function onQtyBlur() {
    if (typed < minQty) showFlash('min')
    else if (typed > maxQty) showFlash('max')
    setQtyText(String(qty))
  }

  // Everything the customer must settle above the form. Returns true when the
  // order may go ahead; otherwise scrolls to the problem and explains it.
  function checkChoices(): boolean {
    setTouched(true)
    if (needsChoice || soldOut) {
      optsRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return false
    }
    if (typed < minQty || typed > maxQty) {
      showFlash(typed < minQty ? 'min' : 'max')
      qtyRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return false
    }
    return p!.is_active
  }

  function goOrder() {
    if (!checkChoices()) return
    document.getElementById('commande')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  const flashText = flash
    ? flash.kind === 'min'
      ? t('p.minHit').replace('{n}', String(minQty))
      : stockLeft != null && stockLeft < MAX_PER_LINE
        ? t('p.maxStock').replace('{n}', String(maxQty))
        : t('p.maxHit').replace('{n}', String(maxQty))
    : ''
  const liveText = !flash && qtyText !== '' && qtyBad
    ? typed < minQty ? t('p.minHit').replace('{n}', String(minQty)) : t('p.maxHit').replace('{n}', String(maxQty))
    : ''
  const qtyMsg = flashText || liveText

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

          <div ref={optsRef} className="stack" style={{ ['--gap' as string]: '20px', scrollMarginTop: 90 }}>
          {sizes.length > 0 && (
            <div>
              <span className="opt-label">{t('p.size')}</span>
              <div className="opt-row">
                {sizes.map((s2) => (
                  <button
                    key={s2}
                    className={`chip ${size === s2 ? 'on' : ''}`}
                    disabled={!sizeAvailable(s2)}
                    onClick={() => setSize(s2)}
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
                    onClick={() => setColor(v.color_fr)}
                  >
                    {v.color_hex && <i className="dot" style={{ background: v.color_hex }} />}
                    {pick(lang, v.color_fr, v.color_ar)}
                  </button>
                ))}
              </div>
              {touched && !color && <div className="err">{t('p.pickColor')}</div>}
            </div>
          )}
          {selected && soldOut && <div className="notice notice-bad">{t('p.out')}</div>}
          </div>

          {minQty > 1 && (
            <div className="notice">{t('p.minQty').replace('{n}', String(minQty))}</div>
          )}

          {stockLeft != null && stockLeft > 0 && stockLeft <= 5 && (
            <div className="notice">{t('p.left')} : {stockLeft}</div>
          )}

          <div ref={qtyRef} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', scrollMarginTop: 90 }}>
            <span className="opt-label" style={{ marginBottom: 0, width: '100%' }}>{t('p.qty')}</span>
            <div className="qty">
              <button type="button" className={qty <= minQty ? 'limit' : ''} onClick={minus} aria-label="-">−</button>
              <input
                className="qty-input" inputMode="numeric" pattern="[0-9]*" maxLength={3}
                value={qtyText} aria-label={t('p.qty')}
                onChange={(e) => setQtyText(e.target.value.replace(/\D/g, ''))}
                onFocus={(e) => e.target.select()}
                onBlur={onQtyBlur}
              />
              <button type="button" className={qty >= maxQty ? 'limit' : ''} onClick={plus} aria-label="+">+</button>
            </div>
            <button type="button" className="btn pdp-desktop-cta" style={{ flex: 1, minWidth: 200 }} onClick={goOrder} disabled={!p.is_active || soldOutAll}>
              {soldOutAll ? t('p.out') : !p.is_active ? t('p.unavailable') : t('p.order')}
            </button>
            {qtyMsg && (
              <div key={flash?.n ?? 'live'} className="notice notice-bad shake" role="alert" style={{ width: '100%' }}>
                {qtyMsg}
              </div>
            )}
          </div>

          <hr className="seam" />

          <div className="reassure">
            <div><IconCoins /><span>{t('p.r1')}</span></div>
            <div><IconTruck /><span>{t('p.r2')}</span></div>
            <div><IconPhone /><span>{t('p.r3')}</span></div>
          </div>
        </div>
      </div>

      {p.is_active && !soldOutAll ? (
        <OrderSection
          onPastBuy={setPastBuy}
          form={<OrderForm product={p} variant={selected} quantity={qty} beforeSubmit={checkChoices} />}
        />
      ) : (
        <div className="wrap" style={{ paddingBottom: 60 }}>
          <div className="notice notice-bad">{!p.is_active ? t('p.unavailable') : t('p.out')}</div>
        </div>
      )}

      <div className={`buybar ${pastBuy ? 'gone' : ''}`}>
        <div className="p">{money(p.price * qty, t('currency'))}</div>
        <button type="button" className="btn" onClick={goOrder} disabled={!p.is_active || soldOutAll}>
          {soldOutAll ? t('p.out') : t('p.order')}
        </button>
      </div>
    </>
  )
}

// Watches the order form so the sticky phone bar steps aside once the form is
// reached (and stays away after the customer scrolls past it to the footer).
function OrderSection({ form, onPastBuy }: { form: React.ReactNode; onPastBuy: (v: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => {
      onPastBuy(e.isIntersecting || e.boundingClientRect.top < 0)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [onPastBuy])
  return <div ref={ref}>{form}</div>
}
