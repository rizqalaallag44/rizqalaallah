import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { dt, isPhone, digits } from '../lib/utils'
import { EMPTY_STORE, facebookUrl, instagramUrl, tiktokUrl, whatsappUrl, type Store } from '../lib/store'
import { useToast } from '../components/ui'
import { DEV } from '../lib/dev'

type Blocked = { phone: string; reason: string; created_at: string }

const EMPTY = EMPTY_STORE

export default function Settings() {
  const toast = useToast()
  const [store, setStore] = useState<Store>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [blocked, setBlocked] = useState<Blocked[]>([])
  const [newPhone, setNewPhone] = useState('')
  const [reason, setReason] = useState('')

  useEffect(() => {
    supabase.from('settings').select('value').eq('key', 'store').maybeSingle().then(({ data }) => {
      if (data?.value) setStore({ ...EMPTY, ...(data.value as Partial<Store>) })
    })
    loadBlocked()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function loadBlocked() {
    const { data } = await supabase.from('blocked_phones').select('*').order('created_at', { ascending: false })
    setBlocked((data as Blocked[]) ?? [])
  }

  async function saveStore() {
    setSaving(true)
    const { error } = await supabase.from('settings').upsert({ key: 'store', value: store })
    setSaving(false)
    if (error) toast.fail(error.message)
    else toast.show('Réglages enregistrés')
  }

  async function block() {
    const p = digits(newPhone)
    if (!isPhone(p)) return toast.fail('Numéro invalide (05/06/07 + 8 chiffres).')
    const { error } = await supabase.from('blocked_phones').insert({ phone: p, reason: reason.trim() })
    if (error) return toast.fail(error.message)
    setNewPhone(''); setReason('')
    toast.show(`${p} bloqué`)
    loadBlocked()
  }

  async function unblock(phone: string) {
    const { error } = await supabase.from('blocked_phones').delete().eq('phone', phone)
    if (error) return toast.fail(error.message)
    toast.show(`${phone} débloqué`)
    loadBlocked()
  }

  const set = (k: keyof Store, v: string) => setStore((p) => ({ ...p, [k]: v }))

  return (
    <>
      <div className="admin-head">
        <h1>Réglages</h1>
        <button className="btn" disabled={saving} onClick={saveStore}>
          {saving ? <><span className="spin" /> Enregistrement…</> : 'Enregistrer'}
        </button>
      </div>

      <div className="card-box card-box-pad">
        <h2 style={{ fontSize: 19, fontWeight: 500, marginBottom: 4 }}>Boutique</h2>
        <p className="hint" style={{ marginTop: 0, marginBottom: 18 }}>Affiché dans l’en-tête, le pied de page et la page Contact.</p>

        <div className="two">
          <label className="field"><span>Téléphone principal</span>
            <input value={store.phone} placeholder="0555 00 00 00" onChange={(e) => set('phone', e.target.value)} />
          </label>
          <label className="field"><span>Second téléphone</span>
            <input value={store.phone2} placeholder="0770 00 00 00" onChange={(e) => set('phone2', e.target.value)} />
          </label>
        </div>

        <label className="field"><span>WhatsApp</span>
          <input value={store.whatsapp} placeholder="0555 00 00 00" onChange={(e) => set('whatsapp', e.target.value)} />
          <Preview value={store.whatsapp} url={whatsappUrl(store.whatsapp)} hint="Numéro local : le lien wa.me est construit tout seul." />
        </label>

        <div className="two">
          <label className="field"><span>Facebook</span>
            <input value={store.facebook} placeholder="rizqalaallah" onChange={(e) => set('facebook', e.target.value)} />
            <Preview value={store.facebook} url={facebookUrl(store.facebook)} hint="Nom de page ou lien complet." />
          </label>
          <label className="field"><span>Instagram</span>
            <input value={store.instagram} placeholder="@rizqalaallah" onChange={(e) => set('instagram', e.target.value)} />
            <Preview value={store.instagram} url={instagramUrl(store.instagram)} hint="Pseudo ou lien complet." />
          </label>
        </div>

        <label className="field"><span>TikTok</span>
          <input value={store.tiktok} placeholder="@rizqalaallah" onChange={(e) => set('tiktok', e.target.value)} />
          <Preview value={store.tiktok} url={tiktokUrl(store.tiktok)} hint="Pseudo ou lien complet." />
        </label>

        <p className="hint" style={{ marginTop: -4 }}>
          Laissez vide ce que vous n’avez pas : seuls les réseaux remplis apparaissent sur le site.
        </p>

        <div className="two">
          <label className="field"><span>Bandeau d’annonce (français)</span>
            <input value={store.announcement_fr} maxLength={120} onChange={(e) => set('announcement_fr', e.target.value)} />
          </label>
          <label className="field"><span>شريط الإعلان (عربي)</span>
            <input dir="rtl" value={store.announcement_ar} maxLength={120} onChange={(e) => set('announcement_ar', e.target.value)} />
          </label>
        </div>
      </div>

      <div className="card-box card-box-pad">
        <h2 style={{ fontSize: 19, fontWeight: 500, marginBottom: 4 }}>Numéros bloqués</h2>
        <p className="hint" style={{ marginTop: 0, marginBottom: 16 }}>
          Un numéro bloqué ne peut plus passer commande. Le refus est appliqué côté base de données,
          pas seulement dans le navigateur.
        </p>

        <div className="var-row" style={{ gridTemplateColumns: '170px 1fr 110px' }}>
          <input placeholder="06 12 34 56 78" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
          <input placeholder="Motif (colis refusés, faux numéro…)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className="btn btn-sm" onClick={block}>Bloquer</button>
        </div>

        <div className="tablewrap" style={{ marginTop: 14 }}>
          <table className="t">
            <thead><tr><th>Numéro</th><th>Motif</th><th>Depuis</th><th /></tr></thead>
            <tbody>
              {blocked.length === 0 ? (
                <tr><td colSpan={4} style={{ padding: 22, textAlign: 'center', color: 'var(--muted)' }}>Aucun numéro bloqué.</td></tr>
              ) : (
                blocked.map((b) => (
                  <tr key={b.phone}>
                    <td style={{ fontWeight: 700 }} dir="ltr">{b.phone}</td>
                    <td style={{ color: 'var(--muted)' }}>{b.reason || '—'}</td>
                    <td style={{ color: 'var(--muted)' }}>{dt(b.created_at)}</td>
                    <td style={{ textAlign: 'end' }}>
                      <button className="btn btn-quiet btn-sm" onClick={() => unblock(b.phone)}>Débloquer</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card-box card-box-pad">
        <h2 style={{ fontSize: 19, fontWeight: 500, marginBottom: 4 }}>Protections actives</h2>
        <ul style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.8, paddingInlineStart: 20, margin: '10px 0 0' }}>
          <li>Format de téléphone algérien exigé (05, 06 ou 07 + 8 chiffres).</li>
          <li>Champ piège invisible : un robot qui le remplit voit sa commande rejetée.</li>
          <li>Formulaire envoyé en moins de 2,5 s : rejeté.</li>
          <li>Maximum 3 commandes par numéro toutes les 10 minutes.</li>
          <li>Prix, frais de livraison et total recalculés par la base de données à chaque commande.</li>
          <li>Aucune commande n’est lisible sans être connecté et inscrit sur la liste des administrateurs.</li>
        </ul>
      </div>

      <div className="card-box card-box-pad">
        <h2 style={{ fontSize: 19, fontWeight: 500, marginBottom: 4 }}>Support technique</h2>
        <p className="hint" style={{ marginTop: 0, marginBottom: 14 }}>
          Pour une modification du site, un bug, un mot de passe perdu ou une nouvelle
          fonctionnalité, contactez le développeur.
        </p>
        <a className="btn" href={DEV.whatsappUrl} target="_blank" rel="noreferrer noopener">
          WhatsApp <span dir="ltr">{DEV.whatsapp}</span>
        </a>
        <p className="hint" style={{ marginTop: 12 }}>
          Ou par téléphone : <a href={DEV.tel} dir="ltr" style={{ textDecoration: 'underline' }}>{DEV.whatsapp}</a>
        </p>
      </div>

      {toast.node}
    </>
  )
}

/** Shows the owner exactly where a handle will send their customers. */
function Preview({ value, url, hint }: { value: string; url: string; hint: string }) {
  if (!value.trim()) return <span className="hint">{hint}</span>
  if (!url) return <span className="err">Lien invalide.</span>
  return (
    <span className="hint">
      → <a href={url} target="_blank" rel="noreferrer noopener" style={{ textDecoration: 'underline' }} dir="ltr">{url}</a>
    </span>
  )
}
