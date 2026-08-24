import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pick, useI18n } from '../lib/i18n'
import { supabase, type Wilaya } from '../lib/supabase'
import { money } from '../lib/utils'
import { EMPTY_STORE, telUrl, whatsappUrl, type Store } from '../lib/store'
import { IconPhone, IconWhatsapp } from '../components/ui'
import Socials from '../components/Socials'

export function DeliveryInfo() {
  const { t, lang } = useI18n()
  const [rows, setRows] = useState<Wilaya[]>([])

  useEffect(() => {
    supabase.from('wilayas').select('*').order('code').then(({ data }) => setRows((data as Wilaya[]) ?? []))
  }, [])

  return (
    <div className="wrap section" style={{ paddingTop: 30 }}>
      <div className="section-head">
        <div>
          <div className="eyebrow">Rizqalaallah</div>
          <h2>{t('delivery.title')}</h2>
          <p style={{ maxWidth: '62ch' }}>{t('delivery.intro')}</p>
        </div>
      </div>

      <div className="card-box tablewrap">
        <table className="t">
          <thead>
            <tr>
              <th style={{ width: 60 }}>#</th>
              <th>{t('delivery.tableW')}</th>
              <th style={{ textAlign: 'end' }}>{t('delivery.tableH')}</th>
              <th style={{ textAlign: 'end' }}>{t('delivery.tableB')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((w) => (
              <tr key={w.code}>
                <td style={{ color: 'var(--muted)' }}>{String(w.code).padStart(2, '0')}</td>
                <td style={{ fontWeight: 600 }}>{pick(lang, w.name_fr, w.name_ar)}</td>
                <td style={{ textAlign: 'end' }}>
                  {w.home_enabled ? money(w.home_fee, t('currency')) : t('delivery.na')}
                </td>
                <td style={{ textAlign: 'end' }}>
                  {w.bureau_enabled ? money(w.bureau_fee, t('currency')) : t('delivery.na')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function About() {
  const { t, lang } = useI18n()
  return (
    <div className="wrap section" style={{ paddingTop: 34, maxWidth: 820 }}>
      <div className="eyebrow">{t('hero.eyebrow')}</div>
      <h1 style={{ fontSize: 'clamp(30px, 5vw, 46px)', fontWeight: 500, margin: '10px 0 22px' }}>{t('about.title')}</h1>
      <div className="hero-sign" style={{ borderColor: 'var(--line)', marginBottom: 26, maxWidth: 380 }}>
        <img src="/logo.jpeg" alt="Rizqalaallah" />
      </div>
      <p style={{ fontSize: 17, color: 'var(--muted)', lineHeight: 1.7 }}>{t('f.aboutText')}</p>
      <hr className="seam" style={{ margin: '26px 0' }} />
      <p style={{ fontSize: 17, color: 'var(--muted)', lineHeight: 1.7 }}>
        {lang === 'ar'
          ? 'نخيط على الطلب: تُقصّ القطعة وتُخاط بعد طلبك، لذلك قد يستغرق التحضير يومًا أو يومين قبل الإرسال. إن احتجت مقاسًا خاصًا، اتصل بنا قبل الطلب.'
          : 'Nous cousons à la commande : la pièce est coupée et assemblée après votre appel de confirmation, ce qui demande un à deux jours de préparation avant l’expédition. Pour une mesure particulière, appelez-nous avant de commander.'}
      </p>
      <div style={{ marginTop: 26 }}>
        <Link className="btn" to="/boutique">{t('hero.cta')}</Link>
      </div>
    </div>
  )
}

export function Contact() {
  const { t } = useI18n()
  const [store, setStore] = useState<Store>(EMPTY_STORE)

  useEffect(() => {
    supabase.from('settings').select('value').eq('key', 'store').maybeSingle().then(({ data }) => {
      if (data?.value) setStore({ ...EMPTY_STORE, ...(data.value as Partial<Store>) })
    })
  }, [])

  const wa = whatsappUrl(store.whatsapp)

  return (
    <div className="wrap section" style={{ paddingTop: 34, maxWidth: 680 }}>
      <div className="eyebrow">Rizqalaallah</div>
      <h1 style={{ fontSize: 'clamp(30px, 5vw, 42px)', fontWeight: 500, margin: '10px 0 16px' }}>{t('contact.title')}</h1>
      <p style={{ color: 'var(--muted)', fontSize: 16.5 }}>{t('contact.text')}</p>

      <div className="contact-lines">
        {store.phone && (
          <a href={telUrl(store.phone)}>
            <IconPhone /> <span dir="ltr">{store.phone}</span>
            <span className="lbl">{t('f.call')}</span>
          </a>
        )}
        {store.phone2 && (
          <a href={telUrl(store.phone2)}>
            <IconPhone /> <span dir="ltr">{store.phone2}</span>
            <span className="lbl">{t('f.call')}</span>
          </a>
        )}
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer noopener">
            <IconWhatsapp /> <span dir="ltr">{store.whatsapp}</span>
            <span className="lbl">{t('f.whatsapp')}</span>
          </a>
        )}
      </div>

      <div style={{ marginTop: 22 }}>
        <span className="opt-label">{t('f.follow')}</span>
        <Socials store={store} light />
      </div>

      <hr className="seam" style={{ margin: '28px 0' }} />
      <p className="notice">{t('co.cod')}</p>
    </div>
  )
}

export function NotFound() {
  const { t } = useI18n()
  return (
    <div className="wrap empty" style={{ padding: '110px 20px' }}>
      <h4>404</h4>
      <p>{t('p.notfound')}</p>
      <Link className="btn btn-ghost" to="/">{t('ok.home')}</Link>
    </div>
  )
}
