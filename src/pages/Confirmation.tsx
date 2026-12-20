import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import { money } from '../lib/utils'
import { renderReceipt, saveOrShare } from '../lib/receipt'
import { IconCheck, useToast } from '../components/ui'
import { trackPurchase } from '../lib/tiktok'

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
  const { t, lang, dir } = useI18n()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const r = read()

  useEffect(() => {
    if (r) trackPurchase(r.reference, r.total, r.items)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const canShare = typeof navigator !== 'undefined' &&
    !!(navigator as Navigator & { canShare?: (d: ShareData) => boolean }).canShare

  async function saveImage() {
    if (!r) return
    setBusy(true)
    try {
      const blob = await renderReceipt(r, {
        brand: 'Rizqalaallah',
        brandSub: lang === 'ar' ? 'ورشة خياطة' : 'Atelier de couture',
        title: t('ok.title'),
        client: t('ok.name'),
        phone: t('ok.phone'),
        dest: t('ok.dest'),
        method: t('ok.method'),
        methodValue: r.method === 'home' ? t('co.home') : t('co.bureau'),
        address: t('ok.address'),
        items: t('ok.items'),
        products: t('co.products'),
        fee: t('co.fee'),
        total: t('co.total'),
        note: t('ok.imgnote'),
        currency: t('currency'),
      }, dir === 'rtl')

      const how = await saveOrShare(blob, `${r.reference}.jpg`, `Rizqalaallah — ${r.reference}`)
      if (how === 'shared') toast.show(t('ok.shared'))
      else if (how === 'downloaded') toast.show(t('ok.saved'))
    } catch {
      toast.fail(t('ok.savefail'))
    }
    setBusy(false)
  }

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

      <p className="notice no-print" style={{ marginTop: 22, textAlign: 'start' }}>{t('ok.keep')}</p>

      <div className="done-actions no-print">
        <button className="btn" onClick={saveImage} disabled={busy}>
          {busy ? <><span className="spin" /> {t('ok.saving')}</> : canShare ? t('ok.share') : t('ok.save')}
        </button>
        <button className="btn btn-ghost" onClick={() => window.print()}>{t('ok.print')}</button>
        <Link className="btn btn-ghost" to="/boutique">{t('ok.home')}</Link>
      </div>

      {toast.node}
    </div>
  )
}
