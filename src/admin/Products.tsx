import { useCallback, useEffect, useState } from 'react'
import { supabase, type Category, type Product, type Variant } from '../lib/supabase'
import { money, slugify } from '../lib/utils'
import { compressImage, kb } from '../lib/image'
import { IconClose, useToast } from '../components/ui'

// Generous, because everything is shrunk in the browser before it is sent.
const MAX_IMAGE_BYTES = 25 * 1024 * 1024
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

export default function Products() {
  const toast = useToast()
  const [cats, setCats] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [showCats, setShowCats] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [c, p] = await Promise.all([
      supabase.from('categories').select('*').order('position'),
      supabase
        .from('products')
        .select('*, product_images(*), product_variants(*)')
        .order('position')
        .order('created_at', { ascending: false }),
    ])
    setCats((c.data as Category[]) ?? [])
    setProducts((p.data as Product[]) ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function toggle(p: Product) {
    const { error } = await supabase.from('products').update({ is_active: !p.is_active }).eq('id', p.id)
    if (error) toast.fail(error.message)
    else { toast.show(p.is_active ? 'Pièce masquée' : 'Pièce affichée'); load() }
  }

  async function remove(p: Product) {
    if (!confirm(`Supprimer « ${p.name_fr} » ? Les commandes déjà passées gardent leur historique.`)) return
    const { error } = await supabase.from('products').delete().eq('id', p.id)
    if (error) toast.fail(error.message)
    else { toast.show('Pièce supprimée'); load() }
  }

  return (
    <>
      <div className="admin-head">
        <h1>Produits</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-quiet" onClick={() => setShowCats(true)}>Catégories</button>
          <button className="btn" onClick={() => setEditing('new')}>Ajouter une pièce</button>
        </div>
      </div>

      <div className="card-box tablewrap">
        <table className="t">
          <thead>
            <tr>
              <th style={{ width: 56 }} />
              <th>Nom</th>
              <th>Catégorie</th>
              <th style={{ textAlign: 'end' }}>Prix</th>
              <th>Min.</th>
              <th>Options</th>
              <th>Visible</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} style={{ padding: 30, textAlign: 'center' }}><span className="spin" /></td></tr>
            ) : products.length === 0 ? (
              <tr><td colSpan={8} style={{ padding: 30, textAlign: 'center', color: 'var(--muted)' }}>
                Aucune pièce. Commencez par « Ajouter une pièce ».
              </td></tr>
            ) : (
              products.map((p) => {
                const img = [...(p.product_images ?? [])].sort((a, b) => a.position - b.position)[0]
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ width: 40, aspectRatio: '4/5', background: 'var(--parch-2)', overflow: 'hidden' }}>
                        {img && <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                      </div>
                    </td>
                    <td style={{ fontWeight: 600 }}>
                      {p.name_fr}
                      <div style={{ color: 'var(--muted)', fontSize: 12 }}>/{p.slug}</div>
                    </td>
                    <td>{cats.find((c) => c.id === p.category_id)?.name_fr ?? '—'}</td>
                    <td style={{ textAlign: 'end', fontWeight: 700 }}>{money(p.price)}</td>
                    <td style={{ color: 'var(--muted)' }}>{(p.min_quantity ?? 1) > 1 ? `× ${p.min_quantity}` : '—'}</td>
                    <td style={{ color: 'var(--muted)' }}>{(p.product_variants ?? []).length || '—'}</td>
                    <td>
                      <button className="btn btn-quiet btn-sm" onClick={() => toggle(p)}>
                        {p.is_active ? 'Oui' : 'Non'}
                      </button>
                    </td>
                    <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                      <button className="btn btn-quiet btn-sm" onClick={() => setEditing(p)}>Modifier</button>
                      <button className="btn btn-quiet btn-sm" style={{ marginInlineStart: 6 }} onClick={() => remove(p)}>Supprimer</button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <ProductEditor
          product={editing === 'new' ? null : editing}
          cats={cats}
          onClose={() => setEditing(null)}
          onSaved={(m) => { setEditing(null); toast.show(m); load() }}
          onFail={toast.fail}
        />
      )}

      {showCats && (
        <CategoryManager cats={cats} onClose={() => { setShowCats(false); load() }} onFail={toast.fail} />
      )}

      {toast.node}
    </>
  )
}

/* ============================================================ */

type Draft = {
  name_fr: string; name_ar: string; slug: string; category_id: string
  description_fr: string; description_ar: string
  price: string; compare_at: string; weight_kg: string; min_quantity: string; is_active: boolean
}

type VariantDraft = Omit<Variant, 'id' | 'product_id'> & { id?: string; _delete?: boolean }

function ProductEditor({
  product, cats, onClose, onSaved, onFail,
}: {
  product: Product | null; cats: Category[]
  onClose: () => void; onSaved: (m: string) => void; onFail: (m: string) => void
}) {
  const [d, setD] = useState<Draft>({
    name_fr: product?.name_fr ?? '',
    name_ar: product?.name_ar ?? '',
    slug: product?.slug ?? '',
    category_id: product?.category_id ?? '',
    description_fr: product?.description_fr ?? '',
    description_ar: product?.description_ar ?? '',
    price: product ? String(product.price) : '',
    compare_at: product?.compare_at != null ? String(product.compare_at) : '',
    weight_kg: product ? String(product.weight_kg) : '1',
    min_quantity: product ? String(product.min_quantity ?? 1) : '1',
    is_active: product?.is_active ?? true,
  })
  const [images, setImages] = useState(
    [...(product?.product_images ?? [])].sort((a, b) => a.position - b.position),
  )
  const [variants, setVariants] = useState<VariantDraft[]>(
    (product?.product_variants ?? []).map((v) => ({ ...v })),
  )
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number; saved: number } | null>(null)

  const set = (k: keyof Draft, v: string | boolean) => setD((prev) => ({ ...prev, [k]: v }))

  async function upload(files: FileList | null) {
    if (!files?.length) return
    const list = Array.from(files).slice(0, 8)
    setUploading(true)
    setProgress({ done: 0, total: list.length, saved: 0 })

    let saved = 0
    try {
      for (let i = 0; i < list.length; i++) {
        const file = list[i]
        setProgress({ done: i, total: list.length, saved })

        if (!OK_TYPES.includes(file.type)) {
          onFail(`${file.name} : format non accepté (JPG, PNG, WEBP, AVIF)`)
          continue
        }
        if (file.size > MAX_IMAGE_BYTES) {
          onFail(`${file.name} : dépasse 25 Mo`)
          continue
        }

        // Shrink first. A 4 Mo phone photo leaves here around 150 Ko, which is
        // what keeps the monthly bandwidth quota from being eaten by pixels
        // nobody can see on screen.
        let toSend = file
        try {
          const r = await compressImage(file)
          toSend = r.file
          saved += r.original - r.compressed
        } catch {
          // If the browser cannot decode it, send the original rather than
          // losing the photo entirely.
          onFail(`${file.name} : compression impossible, envoi de l’original`)
        }

        const ext = toSend.type === 'image/webp' ? 'webp' : toSend.type === 'image/png' ? 'png' : 'jpg'
        const path = `${crypto.randomUUID()}.${ext}`
        const { error } = await supabase.storage.from('product-images').upload(path, toSend, {
          cacheControl: '31536000',
          contentType: toSend.type,
        })
        if (error) { onFail(error.message); continue }

        const { data } = supabase.storage.from('product-images').getPublicUrl(path)
        setImages((prev) => [
          ...prev,
          { id: `tmp-${path}`, product_id: product?.id ?? '', url: data.publicUrl, position: prev.length },
        ])
      }
      setProgress({ done: list.length, total: list.length, saved })
    } finally {
      setUploading(false)
    }
  }

  function removeImage(id: string) {
    setImages((prev) => prev.filter((i) => i.id !== id).map((i, n) => ({ ...i, position: n })))
  }

  function addVariant() {
    setVariants((prev) => [
      ...prev,
      { size: '', color_fr: '', color_ar: '', color_hex: '', stock: null, is_active: true },
    ])
  }

  async function save() {
    const price = Number(d.price)
    if (d.name_fr.trim().length < 2) return onFail('Le nom en français est obligatoire.')
    if (!Number.isFinite(price) || price < 0) return onFail('Prix invalide.')

    setBusy(true)
    try {
      const slug = slugify(d.slug || d.name_fr) || `piece-${Date.now()}`
      const payload = {
        name_fr: d.name_fr.trim(),
        name_ar: d.name_ar.trim(),
        slug,
        category_id: d.category_id || null,
        description_fr: d.description_fr,
        description_ar: d.description_ar,
        price: Math.round(price),
        compare_at: d.compare_at ? Math.round(Number(d.compare_at)) : null,
        weight_kg: Number(d.weight_kg) || 1,
        min_quantity: Math.min(500, Math.max(1, Math.round(Number(d.min_quantity) || 1))),
        is_active: d.is_active,
      }

      let id = product?.id
      if (id) {
        const { error } = await supabase.from('products').update(payload).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('products').insert(payload).select('id').single()
        if (error) throw error
        id = (data as { id: string }).id
      }

      // Images: replace the whole set — the list in the editor is the truth.
      await supabase.from('product_images').delete().eq('product_id', id)
      if (images.length) {
        const { error } = await supabase
          .from('product_images')
          .insert(images.map((im, n) => ({ product_id: id, url: im.url, position: n })))
        if (error) throw error
      }

      // Variants: update existing, insert new, delete removed.
      const keep = variants.filter((v) => !v._delete)
      const existingIds = (product?.product_variants ?? []).map((v) => v.id)
      const keptIds = keep.map((v) => v.id).filter(Boolean) as string[]
      const gone = existingIds.filter((x) => !keptIds.includes(x))
      if (gone.length) await supabase.from('product_variants').delete().in('id', gone)

      for (const v of keep) {
        const row = {
          product_id: id,
          size: v.size?.trim() || null,
          color_fr: v.color_fr?.trim() || null,
          color_ar: v.color_ar?.trim() || null,
          color_hex: v.color_hex?.trim() || null,
          stock: v.stock === null || String(v.stock) === '' ? null : Number(v.stock),
          is_active: v.is_active,
        }
        if (v.id) await supabase.from('product_variants').update(row).eq('id', v.id)
        else await supabase.from('product_variants').insert(row)
      }

      onSaved(product ? 'Pièce mise à jour' : 'Pièce ajoutée')
    } catch (e) {
      onFail((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <strong style={{ fontSize: 18 }}>{product ? 'Modifier la pièce' : 'Nouvelle pièce'}</strong>
          <button className="icon-btn" onClick={onClose}><IconClose /></button>
        </div>

        <div className="modal-body">
          <div className="two">
            <label className="field"><span>Nom (français) *</span>
              <input value={d.name_fr} maxLength={80} onChange={(e) => set('name_fr', e.target.value)} />
            </label>
            <label className="field"><span>الاسم (عربي)</span>
              <input dir="rtl" value={d.name_ar} maxLength={80} onChange={(e) => set('name_ar', e.target.value)} />
            </label>
          </div>

          <div className="two">
            <label className="field"><span>Adresse web (slug)</span>
              <input value={d.slug} placeholder={slugify(d.name_fr)} onChange={(e) => set('slug', e.target.value)} />
            </label>
            <label className="field"><span>Catégorie</span>
              <select value={d.category_id} onChange={(e) => set('category_id', e.target.value)}>
                <option value="">Sans catégorie</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name_fr}</option>)}
              </select>
            </label>
          </div>

          <div className="two">
            <label className="field"><span>Description (français)</span>
              <textarea value={d.description_fr} onChange={(e) => set('description_fr', e.target.value)} />
            </label>
            <label className="field"><span>الوصف (عربي)</span>
              <textarea dir="rtl" value={d.description_ar} onChange={(e) => set('description_ar', e.target.value)} />
            </label>
          </div>

          <div className="two">
            <label className="field"><span>Prix (DA) *</span>
              <input type="number" min={0} step={50} value={d.price} onChange={(e) => set('price', e.target.value)} />
            </label>
            <label className="field"><span>Prix barré (facultatif)</span>
              <input type="number" min={0} step={50} value={d.compare_at} onChange={(e) => set('compare_at', e.target.value)} />
            </label>
          </div>

          <div className="two">
            <label className="field"><span>Poids unitaire (kg)</span>
              <input type="number" min={0.1} step={0.1} value={d.weight_kg} onChange={(e) => set('weight_kg', e.target.value)} />
              <span className="hint">Repris dans la colonne « poids » du fichier Ecotrack.</span>
            </label>
            <label className="field"><span>Quantité minimale par commande</span>
              <input type="number" min={1} max={500} step={1} value={d.min_quantity} onChange={(e) => set('min_quantity', e.target.value)} />
              <span className="hint">
                1 = vente à l’unité. Au-dessus, la pièce se vend par lot : le client ne peut pas
                en commander moins.
              </span>
            </label>
          </div>

          <label className="field" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input type="checkbox" checked={d.is_active} style={{ width: 'auto' }} onChange={(e) => set('is_active', e.target.checked)} />
            <span style={{ margin: 0 }}>Visible sur la boutique</span>
          </label>

          <hr className="seam" style={{ margin: '6px 0 18px' }} />

          <span className="opt-label">Photos</span>
          <div className="img-strip" style={{ marginBottom: 10 }}>
            {images.map((im) => (
              <div className="it" key={im.id}>
                <img src={im.url} alt="" />
                <button onClick={() => removeImage(im.id)} aria-label="Retirer">×</button>
              </div>
            ))}
          </div>
          <input type="file" accept={OK_TYPES.join(',')} multiple onChange={(e) => upload(e.target.files)} />
          {uploading ? (
            <p className="hint">
              <span className="spin" /> Optimisation et envoi… {progress ? `${progress.done + 1}/${progress.total}` : ''}
            </p>
          ) : progress && progress.saved > 0 ? (
            <p className="hint" style={{ color: 'var(--ok)' }}>
              {progress.total} photo(s) envoyée(s) — {kb(progress.saved)} économisés à l’optimisation.
            </p>
          ) : (
            <p className="hint">
              Envoyez la photo telle qu’elle sort du téléphone : elle est redimensionnée et
              allégée automatiquement avant l’envoi. La première sert de vignette.
            </p>
          )}

          <hr className="seam" style={{ margin: '18px 0' }} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span className="opt-label" style={{ marginBottom: 0 }}>Tailles et couleurs</span>
            <button className="btn btn-quiet btn-sm" onClick={addVariant}>Ajouter une option</button>
          </div>
          {variants.length === 0 && (
            <p className="hint" style={{ marginTop: 0 }}>
              Aucune option : la pièce se vend telle quelle. Ajoutez une ligne par combinaison taille + couleur.
            </p>
          )}
          {variants.map((v, i) => (
            <div className="var-row" key={v.id ?? `n${i}`}>
              <input placeholder="Taille (S, M, 38…)" value={v.size ?? ''}
                onChange={(e) => setVariants((p) => p.map((x, n) => (n === i ? { ...x, size: e.target.value } : x)))} />
              <input placeholder="Couleur (FR)" value={v.color_fr ?? ''}
                onChange={(e) => setVariants((p) => p.map((x, n) => (n === i ? { ...x, color_fr: e.target.value } : x)))} />
              <input type="color" value={v.color_hex || '#8A6F45'} title="Pastille de couleur"
                onChange={(e) => setVariants((p) => p.map((x, n) => (n === i ? { ...x, color_hex: e.target.value } : x)))} />
              <input type="number" min={0} placeholder="Stock" value={v.stock ?? ''}
                onChange={(e) => setVariants((p) => p.map((x, n) => (n === i ? { ...x, stock: e.target.value === '' ? null : Number(e.target.value) } : x)))} />
              <button className="btn btn-quiet btn-sm" onClick={() => setVariants((p) => p.filter((_, n) => n !== i))} aria-label="Retirer">×</button>
            </div>
          ))}
          {variants.length > 0 && (
            <p className="hint">Stock vide = illimité (cousu à la commande). 0 = épuisé.</p>
          )}
        </div>

        <div className="modal-foot">
          <button className="btn btn-quiet" onClick={onClose}>Annuler</button>
          <button className="btn" disabled={busy || uploading} onClick={save}>
            {busy ? <><span className="spin" /> Enregistrement…</> : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ============================================================ */

function CategoryManager({
  cats, onClose, onFail,
}: { cats: Category[]; onClose: () => void; onFail: (m: string) => void }) {
  const [rows, setRows] = useState<Category[]>(cats)
  const [name, setName] = useState('')
  const [nameAr, setNameAr] = useState('')

  async function add() {
    if (name.trim().length < 2) return
    const { data, error } = await supabase
      .from('categories')
      .insert({ name_fr: name.trim(), name_ar: nameAr.trim(), slug: slugify(name), position: rows.length })
      .select('*')
      .single()
    if (error) return onFail(error.message)
    setRows((p) => [...p, data as Category])
    setName(''); setNameAr('')
  }

  async function patch(c: Category, changes: Partial<Category>) {
    const { error } = await supabase.from('categories').update(changes).eq('id', c.id)
    if (error) return onFail(error.message)
    setRows((p) => p.map((x) => (x.id === c.id ? { ...x, ...changes } : x)))
  }

  async function remove(c: Category) {
    if (!confirm(`Supprimer la catégorie « ${c.name_fr} » ? Les pièces resteront, sans catégorie.`)) return
    const { error } = await supabase.from('categories').delete().eq('id', c.id)
    if (error) return onFail(error.message)
    setRows((p) => p.filter((x) => x.id !== c.id))
  }

  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <strong style={{ fontSize: 18 }}>Catégories</strong>
          <button className="icon-btn" onClick={onClose}><IconClose /></button>
        </div>
        <div className="modal-body">
          {rows.map((c) => (
            <div className="var-row" key={c.id} style={{ gridTemplateColumns: '1fr 1fr 82px 30px' }}>
              <input value={c.name_fr} onChange={(e) => patch(c, { name_fr: e.target.value })} />
              <input dir="rtl" value={c.name_ar} placeholder="بالعربية" onChange={(e) => patch(c, { name_ar: e.target.value })} />
              <button className="btn btn-quiet btn-sm" onClick={() => patch(c, { is_active: !c.is_active })}>
                {c.is_active ? 'Visible' : 'Masquée'}
              </button>
              <button className="btn btn-quiet btn-sm" onClick={() => remove(c)}>×</button>
            </div>
          ))}
          <hr className="seam" style={{ margin: '16px 0' }} />
          <div className="var-row" style={{ gridTemplateColumns: '1fr 1fr 110px' }}>
            <input placeholder="Nouvelle catégorie (FR)" value={name} onChange={(e) => setName(e.target.value)} />
            <input dir="rtl" placeholder="بالعربية" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
            <button className="btn btn-sm" onClick={add}>Ajouter</button>
          </div>
        </div>
        <div className="modal-foot">
          <button className="btn" onClick={onClose}>Terminé</button>
        </div>
      </div>
    </div>
  )
}
