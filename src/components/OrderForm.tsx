import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { pick, useI18n, type Key } from '../lib/i18n'
import { supabase, type Product, type Variant, type Wilaya } from '../lib/supabase'
import { digits, isPhone, isPhone2, money, orderErrorKey } from '../lib/utils'
import { Field, Placeholder } from './ui'

type Errors = Partial<Record<'full_name' | 'phone' | 'phone2' | 'wilaya' | 'commune' | 'method' | 'address', string>>

export type OrderItem = { variant: Variant | null; quantity: number }

type Props = {
  product: Product
  items: OrderItem[]
  /** Called when the customer presses the button before the choices above are valid.
   *  Returns true if everything is fine and the order may be sent. */
  beforeSubmit: () => boolean
}

export default function OrderForm({ product, items, beforeSubmit }: Props) {
  const { t, lang } = useI18n()
  const nav = useNavigate()

  const mountedAt = useRef(Date.now())
  const [wilayas, setWilayas] = useState<Wilaya[]>([])
  const [communes, setCommunes] = useState<string[]>([])

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [phone2, setPhone2] = useState('')
  const [wilayaCode, setWilayaCode] = useState('')
  const [commune, setCommune] = useState('')
  const [method, setMethod] = useState<'home' | 'bureau' | ''>('')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [hp, setHp] = useState('') // honeypot — real people never see this

  const [errors, setErrors] = useState<Errors>({})
  const [serverError, setServerError] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    supabase
      .from('wilayas')
      .select('*')
      .order('code')
      .then(({ data }) => setWilayas((data as Wilaya[]) ?? []))
  }, [])

  // The commune list depends on the delivery method: home delivery reaches
  // every commune, a stop desk only exists in some. Refetch on either change.
  useEffect(() => {
    setCommune('')
    if (!wilayaCode || !method) { setCommunes([]); return }
    let alive = true
    let query = supabase
      .from('communes')
      .select('name')
      .eq('wilaya_code', Number(wilayaCode))
    if (method === 'bureau') query = query.eq('stop_desk', true)
    query.order('name').then(({ data }) => {
      if (alive) setCommunes(((data as { name: string }[]) ?? []).map((c) => c.name))
    })
    return () => { alive = false }
  }, [wilayaCode, method])

  const wilaya = useMemo(
    () => wilayas.find((w) => w.code === Number(wilayaCode)) ?? null,
    [wilayas, wilayaCode],
  )

  // The method is chosen before the wilaya, so a wilaya that does not offer
  // it has to clear the choice rather than leave an impossible combination.
  useEffect(() => {
    if (!wilaya) return
    if (method === 'home' && !wilaya.home_enabled) setMethod('')
    if (method === 'bureau' && !wilaya.bureau_enabled) setMethod('')
  }, [wilaya, method])

  const units = items.reduce((n, i) => n + i.quantity, 0)
  const subtotal = product.price * units
  const fee =
    wilaya && method === 'home' ? wilaya.home_fee : wilaya && method === 'bureau' ? wilaya.bureau_fee : null
  const total = subtotal + (fee ?? 0)

  function validate(): boolean {
    const e: Errors = {}
    if (fullName.trim().length < 3) e.full_name = t('err.BAD_NAME')
    if (!isPhone(phone)) e.phone = t('err.BAD_PHONE')
    if (phone2.trim() && !isPhone2(phone2)) e.phone2 = t('err.BAD_PHONE2')
    if (!wilayaCode) e.wilaya = t('err.BAD_WILAYA')
    if (!commune) e.commune = t('err.BAD_COMMUNE')
    if (!method) e.method = t('err.BAD_METHOD')
    if (method === 'home' && address.trim().length < 8) e.address = t('err.BAD_ADDRESS')
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault()
    setServerError('')
    // Size / colour / quantity live above the form: if they are not valid the
    // page scrolls back up to them and says why.
    if (!beforeSubmit()) return
    if (!validate()) {
      document.querySelector('.order-form [aria-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }

    setSending(true)
    try {
      const { data, error } = await supabase.rpc('place_order', {
        payload: {
          full_name: fullName.trim(),
          phone: digits(phone),
          phone2: digits(phone2),
          wilaya_code: Number(wilayaCode),
          commune,
          delivery_method: method,
          address: method === 'home' ? address.trim() : '',
          notes: notes.trim(),
          hp,
          elapsed_ms: Date.now() - mountedAt.current,
          items: items.map((i) => ({ product_id: product.id, variant_id: i.variant?.id ?? null, quantity: i.quantity })),
        },
      })

      if (error) {
        setServerError(t(orderErrorKey(error.message) as Key))
        setSending(false)
        return
      }

      const res = data as { reference: string; products_total: number; delivery_fee: number; total: number }
      const receipt = {
        ...res,
        full_name: fullName.trim(),
        phone: digits(phone),
        wilaya: pick(lang, wilaya?.name_fr, wilaya?.name_ar),
        commune,
        method,
        address: method === 'home' ? address.trim() : '',
        items: items.map((i) => ({
          name: pick(lang, product.name_fr, product.name_ar),
          size: i.variant?.size ?? null,
          color: pick(lang, i.variant?.color_fr, i.variant?.color_ar),
          quantity: i.quantity,
          line_total: product.price * i.quantity,
        })),
      }
      sessionStorage.setItem('rizq-receipt', JSON.stringify(receipt))
      nav('/commande/confirmee', { replace: true })
    } catch (err) {
      setServerError(t(orderErrorKey((err as Error)?.message ?? '') as Key))
      setSending(false)
    }
  }

  const image = [...(product.product_images ?? [])].sort((a, b) => a.position - b.position)[0]?.url ?? null

  return (
    <form id="commande" className="wrap checkout order-form" onSubmit={submit} noValidate>
      <div className="stack" style={{ ['--gap' as string]: '18px' }}>
        <div>
          <div className="eyebrow">Rizqalaallah</div>
          <h2 style={{ fontSize: 30, fontWeight: 500, marginTop: 6 }}>{t('co.title')}</h2>
        </div>

        {/* ---- 1. contact ---- */}
        <section className="panel">
          <div className="panel-head"><span className="panel-num">1</span><h2>{t('co.contact')}</h2></div>

          <Field label={t('co.name')} required error={errors.full_name}>
            <input
              type="text" autoComplete="name" maxLength={80} placeholder={t('co.namePh')}
              value={fullName} onChange={(e) => setFullName(e.target.value)}
              aria-invalid={!!errors.full_name}
            />
          </Field>

          <div className="two">
            <Field label={t('co.phone')} required error={errors.phone} hint={t('co.phoneHint')}>
              <input
                type="tel" inputMode="numeric" autoComplete="tel" maxLength={16} placeholder={t('co.phonePh')}
                value={phone} onChange={(e) => setPhone(e.target.value)}
                aria-invalid={!!errors.phone}
              />
            </Field>
            <Field label={t('co.phone2')} error={errors.phone2}>
              <input
                type="tel" inputMode="numeric" maxLength={16} placeholder={t('co.phonePh')}
                value={phone2} onChange={(e) => setPhone2(e.target.value)}
                aria-invalid={!!errors.phone2}
              />
            </Field>
          </div>

          {/* honeypot: hidden from people, irresistible to bots */}
          <div className="hp" aria-hidden="true">
            <label>
              Ne pas remplir
              <input type="text" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
            </label>
          </div>
        </section>

        {/* ---- 2. delivery ---- */}
        <section className="panel">
          <div className="panel-head"><span className="panel-num">2</span><h2>{t('co.delivery')}</h2></div>

          <span className="opt-label">{t('co.method')} <i className="req">*</i></span>
          <div className="method">
            <MethodOption
              on={method === 'home'} disabled={!!wilaya && !wilaya.home_enabled}
              onPick={() => setMethod('home')}
              title={t('co.home')} desc={t('co.homeD')}
              fee={wilaya ? (wilaya.home_enabled ? money(wilaya.home_fee, t('currency')) : t('co.off')) : '—'}
            />
            <MethodOption
              on={method === 'bureau'} disabled={!!wilaya && !wilaya.bureau_enabled}
              onPick={() => setMethod('bureau')}
              title={t('co.bureau')} desc={t('co.bureauD')}
              fee={wilaya ? (wilaya.bureau_enabled ? money(wilaya.bureau_fee, t('currency')) : t('co.off')) : '—'}
            />
          </div>
          {errors.method && <div className="err">{errors.method}</div>}
          {method === 'bureau' && (
            <p className="hint" style={{ marginBottom: 16 }}>{t('co.bureauNote')}</p>
          )}

          <div className="two" style={{ marginTop: 18 }}>
            <Field label={t('co.wilaya')} required error={errors.wilaya}>
              <select
                value={wilayaCode} onChange={(e) => setWilayaCode(e.target.value)}
                disabled={!method} aria-invalid={!!errors.wilaya}
              >
                <option value="">{method ? t('co.wilayaPh') : t('co.methodFirst')}</option>
                {wilayas.map((w) => (
                  <option key={w.code} value={w.code}>
                    {String(w.code).padStart(2, '0')} — {pick(lang, w.name_fr, w.name_ar)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('co.commune')} required error={errors.commune}>
              <select
                value={commune} onChange={(e) => setCommune(e.target.value)}
                disabled={!wilayaCode || !method} aria-invalid={!!errors.commune}
              >
                <option value="">
                  {!method ? t('co.methodFirst') : !wilayaCode ? t('co.communeFirst') : t('co.communePh')}
                </option>
                {communes.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
          </div>

          {wilaya && !wilaya.home_enabled && !wilaya.bureau_enabled && (
            <p className="notice notice-bad">{t('co.noService')}</p>
          )}
          {wilaya && method === 'bureau' && wilaya.bureau_enabled && communes.length === 0 && (
            <p className="notice notice-bad">{t('co.noDesk')}</p>
          )}

          {method === 'home' && (
            <div style={{ marginTop: 16 }}>
              <Field label={t('co.address')} required error={errors.address}>
                <textarea
                  maxLength={200} placeholder={t('co.addressPh')} autoComplete="street-address"
                  value={address} onChange={(e) => setAddress(e.target.value)}
                  aria-invalid={!!errors.address}
                />
              </Field>
            </div>
          )}

          <Field label={t('co.notes')}>
            <textarea maxLength={500} placeholder={t('co.notesPh')} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </section>
      </div>

      {/* ---- summary ---- */}
      <aside className="summary">
        <div className="panel-head" style={{ marginBottom: 14 }}>
          <span className="panel-num">3</span><h2>{t('co.review')}</h2>
        </div>

        <div style={{ marginBottom: 14 }}>
          {items.map((i) => {
            const opts = [i.variant?.size, pick(lang, i.variant?.color_fr, i.variant?.color_ar)].filter(Boolean).join(' · ')
            return (
              <div className="line" key={i.variant?.id ?? '-'} style={{ gridTemplateColumns: '52px 1fr auto' }}>
                <div className="line-img">{image ? <img src={image} alt="" /> : <Placeholder label="" />}</div>
                <div>
                  <div className="line-name">{pick(lang, product.name_fr, product.name_ar)}</div>
                  {opts && <div className="line-opt">{opts}</div>}
                  <div className="line-opt">× {i.quantity}</div>
                </div>
                <div className="line-price">{money(product.price * i.quantity, t('currency'))}</div>
              </div>
            )
          })}
        </div>

        <div className="totals">
          <div><span>{t('co.products')}</span><b>{money(subtotal, t('currency'))}</b></div>
          <div>
            <span>{t('co.fee')}</span>
            <b>{fee == null ? <em style={{ fontWeight: 400, color: 'var(--muted)' }}>{t('co.feePending')}</em> : money(fee, t('currency'))}</b>
          </div>
          <div className="grand"><span>{t('co.total')}</span><span>{money(total, t('currency'))}</span></div>
        </div>

        <p className="notice" style={{ margin: '14px 0' }}>{t('co.cod')}</p>

        {serverError && <p className="notice notice-bad" style={{ marginBottom: 12 }}>{serverError}</p>}

        <button className="btn btn-block" type="submit" disabled={sending}>
          {sending ? <><span className="spin" /> {t('co.sending')}</> : t('co.submit')}
        </button>
      </aside>
    </form>
  )
}

function MethodOption({
  on, disabled, onPick, title, desc, fee,
}: { on: boolean; disabled?: boolean; onPick: () => void; title: string; desc: string; fee: string }) {
  return (
    <label className={`${on ? 'on' : ''} ${disabled ? 'off' : ''}`}>
      <input type="radio" name="method" checked={on} disabled={disabled} onChange={onPick} />
      <span>
        <span className="t">{title}</span>
        <span className="d" style={{ display: 'block' }}>{desc}</span>
      </span>
      <span className="f">{fee}</span>
    </label>
  )
}
