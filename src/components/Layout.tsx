import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { EMPTY_STORE, telUrl, type Store } from '../lib/store'
import { IconClose, IconMenu, IconPhone } from './ui'
import Socials, { FollowBand, WhatsappFloat } from './Socials'
import { initTikTok, trackPage } from '../lib/tiktok'

const DEFAULTS: Store = {
  ...EMPTY_STORE,
  announcement_fr: 'Livraison partout en Algérie — paiement à la livraison',
  announcement_ar: 'التوصيل إلى جميع ولايات الوطن — الدفع عند الاستلام',
}

export default function Layout() {
  const { t, lang, setLang } = useI18n()
  const loc = useLocation()
  const [menu, setMenu] = useState(false)
  const [store, setStore] = useState<Store>(DEFAULTS)

  useEffect(() => {
    supabase
      .from('settings')
      .select('value')
      .eq('key', 'store')
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value) setStore({ ...DEFAULTS, ...(data.value as Partial<Store>) })
      })
  }, [])

  useEffect(() => {
    setMenu(false)
    window.scrollTo(0, 0)
  }, [loc.pathname])

  useEffect(() => { initTikTok() }, [])
  useEffect(() => { trackPage() }, [loc.pathname])

  const announcement = lang === 'ar' ? store.announcement_ar : store.announcement_fr

  return (
    <>
      {announcement && <div className="topbar">{announcement}</div>}

      <header className="header">
        <div className="wrap header-in">
          <Link className="brand" to="/">
            <img src="/logo-512.png" alt="" />
            <div>
              <div className="brand-name" dir="rtl" lang="ar">الرزق على الله</div>
              <div className="brand-sub">{lang === 'ar' ? 'ورشة خياطة' : 'Atelier de couture'}</div>
            </div>
          </Link>

          <nav className="nav">
            <NavLink to="/boutique" className={({ isActive }) => (isActive ? 'on' : '')}>{t('nav.shop')}</NavLink>
            <NavLink to="/livraison" className={({ isActive }) => (isActive ? 'on' : '')}>{t('f.delivery')}</NavLink>
            <NavLink to="/atelier" className={({ isActive }) => (isActive ? 'on' : '')}>{t('nav.about')}</NavLink>
            <NavLink to="/contact" className={({ isActive }) => (isActive ? 'on' : '')}>{t('nav.contact')}</NavLink>
          </nav>

          <div className="header-actions">
            <div className="lang-switch" role="group" aria-label="Langue">
              <button className={lang === 'fr' ? 'on' : ''} onClick={() => setLang('fr')} aria-pressed={lang === 'fr'}>FR</button>
              <button className={lang === 'ar' ? 'on' : ''} onClick={() => setLang('ar')} aria-pressed={lang === 'ar'}>ع</button>
            </div>

            <button className="icon-btn burger" onClick={() => setMenu((v) => !v)} aria-label={t('nav.menu')} aria-expanded={menu}>
              {menu ? <IconClose /> : <IconMenu />}
            </button>
          </div>
        </div>

        {menu && (
          <nav className="mobile-nav">
            <Link to="/boutique">{t('nav.shop')}</Link>
            <Link to="/livraison">{t('f.delivery')}</Link>
            <Link to="/atelier">{t('nav.about')}</Link>
            <Link to="/contact">{t('nav.contact')}</Link>
            <Socials store={store} size="inline" />
          </nav>
        )}
      </header>

      <main>
        <Outlet />
      </main>

      <WhatsappFloat store={store} />
      <FollowBand store={store} />

      <footer className="footer">
        <div className="wrap">
          <div className="footer-grid footer-grid-4">
            <div>
              <h4>{t('f.about')}</h4>
              <p style={{ margin: 0, fontSize: 14, maxWidth: '42ch' }}>{t('f.aboutText')}</p>
            </div>
            <div>
              <h4>{t('f.links')}</h4>
              <ul>
                <li><Link to="/boutique">{t('nav.shop')}</Link></li>
                <li><Link to="/livraison">{t('f.delivery')}</Link></li>
                <li><Link to="/atelier">{t('nav.about')}</Link></li>
                <li><Link to="/contact">{t('nav.contact')}</Link></li>
              </ul>
            </div>
            <div>
              <h4>{t('f.help')}</h4>
              <ul>
                {store.phone && (
                  <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <IconPhone /> <a href={telUrl(store.phone)} dir="ltr">{store.phone}</a>
                  </li>
                )}
                {store.phone2 && (
                  <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <IconPhone /> <a href={telUrl(store.phone2)} dir="ltr">{store.phone2}</a>
                  </li>
                )}
                <li><Link to="/contact">{t('nav.contact')}</Link></li>
                <li>{t('f.cod')}</li>
              </ul>
            </div>

            <div>
              <h4>{t('f.follow')}</h4>
              <Socials store={store} />
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} Rizqalaallah — {t('f.rights')}</span>
            <span>الرزق على الله</span>
          </div>
        </div>
      </footer>
    </>
  )
}
