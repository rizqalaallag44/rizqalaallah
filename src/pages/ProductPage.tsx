import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { pick, useI18n } from '../lib/i18n'
import { supabase, type Product, type Variant } from '../lib/supabase'
import { MAX_PER_LINE } from '../lib/limits'
import { money } from '../lib/utils'
import { IconCoins, IconPhone, IconTruck, Placeholder } from '../components/ui'
import OrderForm, { type OrderItem } from '../components/OrderForm'

const MAX_UNITS = 2000 // same ceiling as place_order()
const NO_VARIANT = '-'

const inStock = (v: Variant) => v.stock === null || v.stock > 0

export default function ProductPage() {
  const { slug } = useParams()
  const { t, lang } = useI18n()

  const [p, setP] = useState<Product | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading')
  const [shot, setShot] = useState(0)
  const [size, setSize] = useState<string | null>(null)
  // Quantity per variant. The minimum order counts the TOTAL of all of them.
  const [qtys, setQtys] = useState<Record<string, number>>({})
  const [touched, setTouched] = useState(false)
  const [flash, setFlash] = useState<{ n: number; max?: number } | null>(null)
  const flashTimer = useRef<number | undefined>(undefined)
  const optsRef = useRef<HTMLDivElement>(null)
  const rowsRef = useRef<HTMLDivElement>(null)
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
      setFlash(null)
      setTouched(false)

      const act = (prod.product_variants ?? []).filter((v) => v.is_active)
      const min = Math.max(1, prod.min_quantity || 1)
      const sz = [...new Set(act.map((v) => v.size).filter((x): x is string => !!x))]
      const hasColors = act.some((v) => v.color_fr)
      const startSize = sz.length === 1 ? sz[0] : null
      setSize(startSize)
      // Pre-fill what most people would pick so ordering is one tap shorter:
      // the first colour in stock (with the only size, if there is just one).
      // A product with sizes but no colours is left empty: a wrong default size is worse than none.
      if (act.length === 0) setQtys({ [NO_VARIANT]: min })
      else if (hasColors && (sz.length <= 1)) {
        const first = act.find((v) => v.color_fr && inStock(v) && (sz.length === 0 || v.size === startSize))
        setQtys(first ? { [first.id]: min } : {})
      } else setQtys({})
      setState('ok')
    })()
    return () => { alive = false }
  }, [slug])

  const variants = useMemo(() => (p?.product_variants ?? []).filter((v) => v.is_active), [p])
  const sizes = useMemo(
    () => [...new Set(variants.map((v) => v.size).filter((s): s is string => !!s))],
    [variants],
  )
  const hasColors = useMemo(() => variants.some((v) => !!v.color_fr), [variants])

  // The rows of steppers. Colours only -> one row per colour. Sizes only -> one row
  // per size. Both -> size buttons first, then one row per colour of that size.
  const rows: Variant[] = useMemo(() => {
    if (variants.length === 0) return []
    if (sizes.length > 0 && hasColors) return size ? variants.filter((v) => v.size === size) : []
    return variants
  }, [variants, sizes, hasColors, size])

  const items: OrderItem[] = useMemo(() => {
    if (!p) return []
    if (variants.length === 0) {
      const q = qtys[NO_VARIANT] ?? 0
      return q > 0 ? [{ variant: null, quantity: q }] : []
    }
    return variants.filter((v) => (qtys[v.id] ?? 0) > 0).map((v) => ({ variant: v, quantity: qtys[v.id] }))
  }, [p, variants, qtys])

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
  const total = items.reduce((n, i) => n + i.quantity, 0)
  const missing = Math.max(0, minQty - total)
  const soldOutAll = variants.length > 0 && variants.every((v) => !inStock(v))
  const needSize = sizes.length > 1 && hasColors && !size
  const showMin = (touched || flash != null || total > 0) && total < minQty

  function bump(max?: number) {
    setFlash((f) => ({ n: (f?.n ?? 0) + 1, max }))
    window.clearTimeout(flashTimer.current)
    flashTimer.current = window.setTimeout(() => setFlash(null), 4000)
  }

  function setQty(key: string, q: number) {
    setQtys((prev) => ({ ...prev, [key]: q }))
  }

  function pickSize(s: string) {
    setSize(s)
    // First size chosen and nothing picked yet: start on the first colour in stock.
    if (total === 0 && p) {
      const first = variants.find((v) => v.size === s && v.color_fr && inStock(v))
      if (first) setQty(first.id, minQty)
    }
  }

  // Everything the customer must settle above the form. Returns true when the
  // order may go ahead; otherwise scrolls to the problem and says what it is.
  function checkChoices(): boolean {
    setTouched(true)
    if (needSize) {
      optsRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return false
    }
    if (total < minQty || total > MAX_UNITS) {
      bump()
      rowsRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return false
    }
    return p!.is_active
  }

  function goOrder() {
    if (!checkChoices()) return
    document.getElementById('commande')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  const minText = total === 0 && minQty === 1
    ? t('p.pickQty')
    : t('p.minTotal').replace('{n}', String(minQty)).replace('{k}', String(missing))
  const msg =
    total > MAX_UNITS ? t('p.maxTotal').replace('{n}', String(MAX_UNITS))
    : flash?.max != null ? t('p.maxStock').replace('{n}', String(flash.max))
    : showMin ? minText
    : ''

  const rowLabel = (v: Variant) => (hasColors ? pick(lang, v.color_fr, v.color_ar) : v.size) ?? ''
  const sizeCount = (s: string) =>
    variants.filter((v) => v.size === s).reduce((n, v) => n + (qtys[v.id] ?? 0), 0)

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

          {minQty > 1 && (
            <div className="notice">{t('p.minQty').replace('{n}', String(minQty))}</div>
          )}

          {sizes.length > 0 && hasColors && (
            <div ref={optsRef} style={{ scrollMarginTop: 90 }}>
              <span className="opt-label">{t('p.size')}</span>
              <div className="opt-row">
                {sizes.map((s2) => {
                  const n = sizeCount(s2)
                  return (
                    <button
                      key={s2} type="button"
                      className={`chip ${size === s2 ? 'on' : ''}`}
                      disabled={!variants.some((v) => v.size === s2 && inStock(v))}
                      onClick={() => pickSize(s2)}
                    >
                      {s2}{n > 0 && <b className="chip-n">{n}</b>}
                    </button>
                  )
                })}
              </div>
              {touched && needSize && <div className="err">{t('p.pickSize')}</div>}
            </div>
          )}

          <div ref={rowsRef} style={{ scrollMarginTop: 90 }}>
            <span className="opt-label">
              {variants.length === 0 ? t('p.qty') : hasColors ? t('p.colorQty') : t('p.sizeQty')}
            </span>

            {variants.length === 0 && (
              <div className="qrow">
                <span className="qrow-name" />
                <Stepper
                  value={qtys[NO_VARIANT] ?? 0} max={MAX_PER_LINE} label={t('p.qty')}
                  onChange={(q) => setQty(NO_VARIANT, q)} onLimit={bump}
                />
              </div>
            )}

            {needSize && <p className="hint" style={{ margin: 0 }}>{t('p.pickSize')}</p>}

            {rows.map((v) => {
              const max = v.stock != null ? Math.min(MAX_PER_LINE, v.stock) : MAX_PER_LINE
              const out = v.stock != null && v.stock <= 0
              return (
                <div key={v.id} className={`qrow ${out ? 'out' : ''}`}>
                  <span className="qrow-name">
                    {hasColors && v.color_hex && <i className="dot" style={{ background: v.color_hex }} />}
                    {rowLabel(v)}
                    {out && <em>{t('p.out')}</em>}
                    {!out && v.stock != null && v.stock <= 5 && <em>{t('p.left')} : {v.stock}</em>}
                  </span>
                  {!out && (
                    <Stepper
                      value={qtys[v.id] ?? 0} max={max} label={rowLabel(v)}
                      onChange={(q) => setQty(v.id, q)}
                      onLimit={() => bump(max)}
                    />
                  )}
                </div>
              )
            })}

            <div className="qtotal">
              <span>{total} {total > 1 ? t('p.pieces') : t('p.piece')}</span>
              <b>{money(p.price * total, t('currency'))}</b>
            </div>

            {msg && (
              <div key={flash?.n ?? 'live'} className="notice notice-bad shake" role="alert" style={{ marginTop: 10 }}>
                {msg}
              </div>
            )}

            <button
              type="button" className="btn pdp-desktop-cta" style={{ width: '100%', marginTop: 14 }}
              onClick={goOrder} disabled={!p.is_active || soldOutAll}
            >
              {soldOutAll ? t('p.out') : !p.is_active ? t('p.unavailable') : t('p.order')}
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

      {p.is_active && !soldOutAll ? (
        <OrderSection
          onPastBuy={setPastBuy}
          form={<OrderForm product={p} items={items} beforeSubmit={checkChoices} />}
        />
      ) : (
        <div className="wrap" style={{ paddingBottom: 60 }}>
          <div className="notice notice-bad">{!p.is_active ? t('p.unavailable') : t('p.out')}</div>
        </div>
      )}

      <div className={`buybar ${pastBuy ? 'gone' : ''}`}>
        <div className="p">{money(p.price * total, t('currency'))}</div>
        <button type="button" className="btn" onClick={goOrder} disabled={!p.is_active || soldOutAll}>
          {soldOutAll ? t('p.out') : t('p.order')}
        </button>
      </div>
    </>
  )
}

// − / number / +. The number can be typed (wholesale lots are too big to tap up to).
// At the ceiling the + button stays tappable and reports it through onLimit,
// so it never looks like it silently did nothing.
function Stepper({
  value, max, label, onChange, onLimit,
}: { value: number; max: number; label: string; onChange: (q: number) => void; onLimit: () => void }) {
  const [text, setText] = useState(String(value))
  useEffect(() => {
    if ((parseInt(text, 10) || 0) !== value) setText(String(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return (
    <div className="qty">
      <button type="button" className={value <= 0 ? 'limit' : ''} aria-label={`− ${label}`}
        onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <input
        className="qty-input" inputMode="numeric" pattern="[0-9]*" maxLength={3}
        value={text} aria-label={label}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10) || 0
          setText(e.target.value.replace(/\D/g, ''))
          if (n > max) { onChange(max); onLimit() } else onChange(n)
        }}
        onFocus={(e) => e.target.select()}
        onBlur={() => setText(String(value))}
      />
      <button type="button" className={value >= max ? 'limit' : ''} aria-label={`+ ${label}`}
        onClick={() => { if (value >= max) onLimit(); else onChange(value + 1) }}>+</button>
    </div>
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
