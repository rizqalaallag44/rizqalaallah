import { Link } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import { money } from '../lib/utils'
import { IconCheck } from '../components/ui'

type Receipt = {
  reference: string
  products_total: number
  delivery_fee: number
  total: number
  full_name: string
  phone: string
  wilaya: string
  commune: string
  method: 'home' | 'bureau'
  address: string
  items: { name: string; size: string | null; color: string; quantity: number; line_total: number }[]
}

function read(): Receipt | null {
  try {
    const raw = sessionStorage.getItem('rizq-receipt')
    return raw ? (JSON.parse(raw) as Receipt) : null
  } catch {
    return null
  }
}

export default function Confirmation() {
  const { t } = useI18n()
  const r = read()

  if (!r) {
    return (
      <div className="wrap empty" style={{ padding: '90px 20px' }}>
        <h4>{t('ok.lost')}</h4>
        <Link className="btn btn-ghost" to="/boutique">{t('ok.home')}</Link>
      </div>
    )
  }

  return (
    <div className="wrap done">
      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 52, height: 52, border: '1px dashed var(--brass)', color: 'var(--brass)', marginBottom: 14 }}>
        <IconCheck />
      </div>
      <div className="eyebrow">{t('ok.title')}</div>
      <div className="done-ref">{r.reference}</div>
      <p style={{ color: 'var(--muted)', margin: 0 }}>{t('ok.sub')}</p>

      <div className="done-card">
        <h3 style={{ fontSize: 18, fontWeight: 500, marginBottom: 12 }}>{t('ok.next')}</h3>
        <p style={{ color: 'var(--muted)', fontSize: 14.5, margin: 0 }}>{t('ok.nextD')}</p>
      </div>

      <div className="done-card">
        <h3 style={{ fontSize: 18, fontWeight: 500, marginBottom: 12 }}>{t('ok.recap')}</h3>
        <div className="kv"><span>{t('ok.name')}</span><span>{r.full_name}</span></div>
        <div className="kv"><span>{t('ok.phone')}</span><span dir="ltr">{r.phone}</span></div>
        <div className="kv"><span>{t('ok.dest')}</span><span>{r.commune}, {r.wilaya}</span></div>
        <div className="kv"><span>{t('ok.method')}</span><span>{r.method === 'home' ? t('co.home') : t('co.bureau')}</span></div>
        {r.address && <div className="kv"><span>{t('ok.address')}</span><span>{r.address}</span></div>}
      </div>

      <div className="done-card">
        <h3 style={{ fontSize: 18, fontWeight: 500, marginBottom: 12 }}>{t('ok.items')}</h3>
        {r.items.map((it, i) => (
          <div className="kv" key={i}>
            <span>
              {it.name}
              {(it.size || it.color) && ` — ${[it.size, it.color].filter(Boolean).join(' · ')}`}
              {` × ${it.quantity}`}
            </span>
            <span>{money(it.line_total, t('currency'))}</span>
          </div>
        ))}
        <div className="kv"><span>{t('co.products')}</span><span>{money(r.products_total, t('currency'))}</span></div>
        <div className="kv"><span>{t('co.fee')}</span><span>{money(r.delivery_fee, t('currency'))}</span></div>
        <div className="kv" style={{ fontSize: 18, paddingTop: 12 }}>
          <span style={{ color: 'var(--ink)', fontWeight: 700 }}>{t('co.total')}</span>
          <span style={{ fontWeight: 800 }}>{money(r.total, t('currency'))}</span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 24, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost" onClick={() => window.print()}>{t('ok.print')}</button>
        <Link className="btn" to="/boutique">{t('ok.home')}</Link>
      </div>
    </div>
  )
}
