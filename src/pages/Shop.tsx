import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { pick, useI18n } from '../lib/i18n'
import { supabase, type Category, type Product } from '../lib/supabase'
import { ProductCard } from '../components/ui'

type Sort = 'new' | 'priceAsc' | 'priceDesc'

export default function Shop() {
  const { t, lang } = useI18n()
  const [params, setParams] = useSearchParams()
  const active = params.get('c') ?? ''
  const [sort, setSort] = useState<Sort>('new')
  const [cats, setCats] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true)
      const [c, p] = await Promise.all([
        supabase.from('categories').select('*').order('position'),
        supabase
          .from('products')
          .select('*, product_images(*), product_variants(*)')
          .order('position')
          .order('created_at', { ascending: false }),
      ])
      if (!alive) return
      setCats((c.data as Category[]) ?? [])
      setProducts((p.data as Product[]) ?? [])
      setLoading(false)
    })()
    return () => { alive = false }
  }, [])

  const catBySlug = useMemo(() => new Map(cats.map((c) => [c.slug, c])), [cats])
  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats])

  const shown = useMemo(() => {
    const cat = active ? catBySlug.get(active) : null
    let list = cat ? products.filter((p) => p.category_id === cat.id) : products
    list = [...list]
    if (sort === 'priceAsc') list.sort((a, b) => a.price - b.price)
    if (sort === 'priceDesc') list.sort((a, b) => b.price - a.price)
    if (sort === 'new') list.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    return list
  }, [products, active, catBySlug, sort])

  return (
    <div className="wrap section" style={{ paddingTop: 30 }}>
      <div className="section-head">
        <div>
          <div className="eyebrow">Rizqalaallah</div>
          <h2>{active ? pick(lang, catBySlug.get(active)?.name_fr, catBySlug.get(active)?.name_ar) : t('shop.title')}</h2>
          <p>{shown.length} {t('shop.count')}</p>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <span className="eyebrow">{t('shop.sort')}</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ width: 'auto' }}>
            <option value="new">{t('sort.new')}</option>
            <option value="priceAsc">{t('sort.priceAsc')}</option>
            <option value="priceDesc">{t('sort.priceDesc')}</option>
          </select>
        </label>
      </div>

      {cats.length > 0 && (
        <div className="opt-row" style={{ marginBottom: 30 }}>
          <button className={`chip ${!active ? 'on' : ''}`} onClick={() => setParams({})}>{t('shop.all')}</button>
          {cats.map((c) => (
            <button
              key={c.id}
              className={`chip ${active === c.slug ? 'on' : ''}`}
              onClick={() => setParams({ c: c.slug })}
            >
              {pick(lang, c.name_fr, c.name_ar)}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i}><div className="card-media skel" /><div style={{ height: 46 }} /></div>
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="empty"><h4>{t('shop.empty')}</h4></div>
      ) : (
        <div className="grid">
          {shown.map((p) => (
            <ProductCard
              key={p.id}
              p={p}
              categoryName={pick(lang, catById.get(p.category_id ?? '')?.name_fr, catById.get(p.category_id ?? '')?.name_ar)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
