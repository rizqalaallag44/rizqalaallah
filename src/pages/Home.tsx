import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { pick, useI18n } from '../lib/i18n'
import { supabase, type Category, type Product } from '../lib/supabase'
import { IconCheck, IconCoins, IconPhone, IconTruck, ProductCard } from '../components/ui'

export default function Home() {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const [cats, setCats] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [c, p] = await Promise.all([
        supabase.from('categories').select('*').order('position'),
        supabase
          .from('products')
          .select('*, product_images(*), product_variants(*)')
          .order('position')
          .order('created_at', { ascending: false })
          .limit(8),
      ])
      if (!alive) return
      setCats((c.data as Category[]) ?? [])
      setProducts((p.data as Product[]) ?? [])
      setLoading(false)
    })()
    return () => { alive = false }
  }, [])

  const title = t('hero.title')

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <div className="eyebrow">{t('hero.eyebrow')}</div>
            <h1 dangerouslySetInnerHTML={{ __html: title.replace(/\n/g, '<br/>') }} />
            <p>{t('hero.text')}</p>
            <div className="hero-cta">
              <button className="btn" onClick={() => nav('/boutique')}>{t('hero.cta')}</button>
              <Link className="btn btn-ghost" to="/atelier">{t('hero.cta2')}</Link>
            </div>
            <div className="hero-marks">
              <div className="hero-mark"><strong>{t('hero.m1')}</strong><span>{t('hero.m1s')}</span></div>
              <div className="hero-mark"><strong>{t('hero.m2')}</strong><span>{t('hero.m2s')}</span></div>
              <div className="hero-mark"><strong>{t('hero.m3')}</strong><span>{t('hero.m3s')}</span></div>
            </div>
          </div>
          <div className="hero-sign">
            <img src="/logo.jpeg" alt="Rizqalaallah — الرزق على الله، ورشة خياطة" width={1024} height={1024} />
          </div>
        </div>
      </section>

      {cats.length > 0 && (
        <section className="section">
          <div className="wrap">
            <div className="section-head">
              <div>
                <div className="eyebrow">{t('home.cats')}</div>
                <h2>{t('home.catsSub')}</h2>
              </div>
            </div>
            <div className="cat-row">
              {cats.map((c) => (
                <Link key={c.id} className="cat-chip" to={`/boutique?c=${encodeURIComponent(c.slug)}`}>
                  <span className="n">{pick(lang, c.name_fr, c.name_ar)}</span>
                  <span className="c">{t('home.all')}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section" style={{ paddingTop: cats.length ? 0 : undefined }}>
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="eyebrow">{t('home.latest')}</div>
              <h2>{t('home.latestSub')}</h2>
            </div>
            <Link className="section-link" to="/boutique">{t('home.all')}</Link>
          </div>

          {loading ? (
            <div className="grid">
              {[0, 1, 2, 3].map((i) => (
                <div key={i}><div className="card-media skel" /><div style={{ height: 46 }} /></div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>{t('shop.empty')}</p>
          ) : (
            <div className="grid">
              {products.map((p) => (
                <ProductCard
                  key={p.id}
                  p={p}
                  categoryName={pick(
                    lang,
                    cats.find((c) => c.id === p.category_id)?.name_fr,
                    cats.find((c) => c.id === p.category_id)?.name_ar,
                  )}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section" style={{ background: 'var(--parch-2)', borderTop: '1px solid var(--line)' }}>
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="eyebrow">{t('home.how')}</div>
              <h2>{t('home.howSub')}</h2>
            </div>
          </div>
          <div className="cat-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
            <Step icon={<IconCheck />} n="1" title={t('home.s1t')} text={t('home.s1d')} />
            <Step icon={<IconPhone />} n="2" title={t('home.s2t')} text={t('home.s2d')} />
            <Step icon={<IconCoins />} n="3" title={t('home.s3t')} text={t('home.s3d')} />
          </div>
          <p style={{ marginTop: 22, display: 'flex', gap: 9, alignItems: 'center', color: 'var(--muted)', fontSize: 14 }}>
            <IconTruck /> {t('delivery.intro')}
          </p>
        </div>
      </section>
    </>
  )
}

function Step({ icon, n, title, text }: { icon: React.ReactNode; n: string; title: string; text: string }) {
  return (
    <div style={{ border: '1px solid var(--line)', background: '#FFFDF8', padding: 20, textAlign: 'start' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--brass)', marginBottom: 10 }}>
        {icon}
        <span className="eyebrow">{n}</span>
      </div>
      <h3 style={{ fontSize: 19, fontWeight: 500, marginBottom: 7 }}>{title}</h3>
      <p style={{ margin: 0, fontSize: 14.5, color: 'var(--muted)' }}>{text}</p>
    </div>
  )
}
