import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase, type Order } from '../lib/supabase'
import { dt, money } from '../lib/utils'
import { IconClose, useToast } from '../components/ui'
import { buildEcotrackFile, download, exportFilename } from './ecotrack'

type Tab = 'new' | 'serious' | 'sent' | 'cancelled'

const TABS: { id: Tab; label: string }[] = [
  { id: 'new', label: 'Nouvelles' },
  { id: 'serious', label: 'À envoyer' },
  { id: 'sent', label: 'Envoyées' },
  { id: 'cancelled', label: 'Annulées' },
]

const SELECT = '*, order_items(*)'

export default function Orders() {
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('new')
  const [rows, setRows] = useState<Order[]>([])
  const [counts, setCounts] = useState<Record<Tab, number>>({ new: 0, serious: 0, sent: 0, cancelled: 0 })
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState<Order | null>(null)
  const [exportOpen, setExportOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    let query = supabase.from('orders').select(SELECT).order('created_at', { ascending: false }).limit(500)

    if (tab === 'new') query = query.eq('status', 'new')
    if (tab === 'serious') query = query.eq('status', 'serious').is('exported_at', null)
    if (tab === 'sent') query = query.eq('status', 'serious').not('exported_at', 'is', null)
    if (tab === 'cancelled') query = query.eq('status', 'cancelled')

    const { data, error } = await query
    if (error) toast.fail(error.message)
    setRows((data as Order[]) ?? [])
    setLoading(false)

    const [a, b, c, d] = await Promise.all([
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'new'),
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'serious').is('exported_at', null),
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'serious').not('exported_at', 'is', null),
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'cancelled'),
    ])
    setCounts({ new: a.count ?? 0, serious: b.count ?? 0, sent: c.count ?? 0, cancelled: d.count ?? 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  useEffect(() => { load() }, [load])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((o) =>
      [o.reference, o.full_name, o.phone, o.commune, o.wilaya_name]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    )
  }, [rows, q])

  async function setStatus(o: Order, status: Order['status']) {
    setBusy(true)
    const patch: Record<string, unknown> = { status }
    if (status === 'serious') patch.confirmed_at = new Date().toISOString()
    const { error } = await supabase.from('orders').update(patch).eq('id', o.id)
    setBusy(false)
    if (error) { toast.fail(error.message); return }
    toast.show(
      status === 'serious' ? `${o.reference} confirmée` :
      status === 'cancelled' ? `${o.reference} annulée` : `${o.reference} remise en attente`,
    )
    setOpen(null)
    load()
  }

  /**
   * Some parcels go to the agency by hand, by phone or through their own
   * dashboard. This stamps the order as gone without producing a file, so it
   * leaves "À envoyer" and can never turn up in a later export.
   */
  async function markSentManually(o: Order) {
    if (!confirm(`Marquer ${o.reference} comme remise au livreur, sans fichier Ecotrack ?`)) return
    setBusy(true)
    const { data, error } = await supabase.rpc('mark_exported', { order_ids: [o.id] })
    setBusy(false)
    if (error) { toast.fail(error.message); return }
    if (!((data as unknown[]) ?? []).length) { toast.fail('Cette commande a déjà été transmise.'); return }
    toast.show(`${o.reference} marquée comme envoyée`)
    setOpen(null)
    load()
  }

  async function blockPhone(phone: string) {
    if (!confirm(`Bloquer le numéro ${phone} ? Il ne pourra plus passer commande.`)) return
    const { error } = await supabase.from('blocked_phones').insert({ phone, reason: 'Bloqué depuis les commandes' })
    if (error) toast.fail(error.message)
    else toast.show(`${phone} bloqué`)
  }

  return (
    <>
      <div className="admin-head">
        <h1>Commandes</h1>
        <button className="btn" onClick={() => setExportOpen(true)} disabled={counts.serious === 0}>
          Exporter vers Ecotrack ({counts.serious})
        </button>
      </div>

      <div className="stat-row">
        {TABS.map((tb) => (
          <button
            key={tb.id}
            className="stat"
            style={{ textAlign: 'start', cursor: 'pointer', borderColor: tab === tb.id ? 'var(--ink)' : 'var(--line)' }}
            onClick={() => setTab(tb.id)}
          >
            <b>{counts[tb.id]}</b>
            <span>{tb.label}</span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <input
          type="text" placeholder="Rechercher : référence, nom, téléphone…"
          value={q} onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn btn-quiet" onClick={load}>Actualiser</button>
        {tab === 'serious' && (
          <span className="hint" style={{ marginTop: 0 }}>
            Commandes confirmées par téléphone, pas encore transmises au livreur.
          </span>
        )}
      </div>

      <div className="card-box tablewrap">
        <table className="t">
          <thead>
            <tr>
              <th>Référence</th>
              <th>Date</th>
              <th>Client</th>
              <th>Téléphone</th>
              <th>Destination</th>
              <th>Mode</th>
              <th style={{ textAlign: 'end' }}>Total</th>
              <th>État</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} style={{ padding: 30, textAlign: 'center' }}><span className="spin" /></td></tr>
            ) : shown.length === 0 ? (
              <tr><td colSpan={9} style={{ padding: 30, textAlign: 'center', color: 'var(--muted)' }}>Aucune commande ici.</td></tr>
            ) : (
              shown.map((o) => (
                <tr key={o.id}>
                  <td style={{ fontWeight: 700 }}>{o.reference}</td>
                  <td style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>{dt(o.created_at)}</td>
                  <td>{o.full_name}</td>
                  <td><a href={`tel:${o.phone}`} dir="ltr">{o.phone}</a></td>
                  <td>{o.commune}, {o.wilaya_name} <span style={{ color: 'var(--muted)' }}>({String(o.wilaya_code).padStart(2, '0')})</span></td>
                  <td>{o.delivery_method === 'home' ? 'Domicile' : 'Bureau'}</td>
                  <td style={{ textAlign: 'end', fontWeight: 700, whiteSpace: 'nowrap' }}>{money(o.total)}</td>
                  <td><StatusPill o={o} /></td>
                  <td style={{ whiteSpace: 'nowrap', textAlign: 'end' }}>
                    <button className="btn btn-quiet btn-sm" onClick={() => setOpen(o)}>Ouvrir</button>
                    {o.status === 'new' && (
                      <button className="btn btn-sm" style={{ marginInlineStart: 6 }} disabled={busy} onClick={() => setStatus(o, 'serious')}>
                        Confirmer
                      </button>
                    )}
                    {o.status === 'serious' && !o.exported_at && (
                      <button className="btn btn-quiet btn-sm" style={{ marginInlineStart: 6 }} disabled={busy} onClick={() => markSentManually(o)}>
                        Envoyée
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <OrderModal
          o={open}
          busy={busy}
          onClose={() => setOpen(null)}
          onStatus={(s) => setStatus(open, s)}
          onBlock={() => blockPhone(open.phone)}
          onSentManually={() => markSentManually(open)}
        />
      )}

      {exportOpen && (
        <ExportModal
          onClose={() => setExportOpen(false)}
          onDone={(msg) => { setExportOpen(false); toast.show(msg); load() }}
          onFail={(msg) => toast.fail(msg)}
        />
      )}

      {toast.node}
    </>
  )
}

function StatusPill({ o }: { o: Order }) {
  if (o.status === 'cancelled') return <span className="pill pill-cancelled">Annulée</span>
  if (o.status === 'new') return <span className="pill pill-new">Nouvelle</span>
  if (o.exported_at) return <span className="pill pill-sent">Envoyée</span>
  return <span className="pill pill-serious">Confirmée</span>
}

function OrderModal({
  o, busy, onClose, onStatus, onBlock, onSentManually,
}: {
  o: Order; busy: boolean; onClose: () => void
  onStatus: (s: Order['status']) => void; onBlock: () => void; onSentManually: () => void
}) {
  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div style={{ fontSize: 11, letterSpacing: '.14em', color: 'var(--brass-lite)' }}>COMMANDE</div>
            <strong style={{ fontSize: 19 }}>{o.reference}</strong>
          </div>
          <button className="icon-btn" onClick={onClose}><IconClose /></button>
        </div>

        <div className="modal-body">
          <div className="two">
            <div>
              <span className="opt-label">Client</span>
              <p style={{ margin: '0 0 14px' }}>
                {o.full_name}<br />
                <a href={`tel:${o.phone}`} dir="ltr">{o.phone}</a>
                {o.phone2 && <><br /><a href={`tel:${o.phone2}`} dir="ltr">{o.phone2}</a></>}
              </p>
            </div>
            <div>
              <span className="opt-label">Livraison</span>
              <p style={{ margin: '0 0 14px' }}>
                {o.delivery_method === 'home' ? 'À domicile' : 'Au bureau (stop desk)'}<br />
                {o.commune}, {o.wilaya_name} ({String(o.wilaya_code).padStart(2, '0')})<br />
                {o.address && <span style={{ color: 'var(--muted)' }}>{o.address}</span>}
              </p>
            </div>
          </div>

          {o.notes && (
            <>
              <span className="opt-label">Remarque du client</span>
              <p className="notice" style={{ marginBottom: 16 }}>{o.notes}</p>
            </>
          )}

          <span className="opt-label">Articles</span>
          <div className="tablewrap" style={{ marginBottom: 16 }}>
            <table className="t">
              <thead>
                <tr><th>Pièce</th><th>Options</th><th>PU</th><th>Qté</th><th style={{ textAlign: 'end' }}>Total</th></tr>
              </thead>
              <tbody>
                {o.order_items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.product_name}</td>
                    <td style={{ color: 'var(--muted)' }}>{[it.size, it.color].filter(Boolean).join(' · ') || '—'}</td>
                    <td>{money(it.unit_price)}</td>
                    <td>{it.quantity}</td>
                    <td style={{ textAlign: 'end', fontWeight: 700 }}>{money(it.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="totals" style={{ maxWidth: 340, marginInlineStart: 'auto' }}>
            <div>
              <span>Poids du colis</span>
              <b>{(Math.round(o.order_items.reduce((n, it) => n + Number(it.weight_kg || 0) * it.quantity, 0) * 100) / 100)} kg</b>
            </div>
            <div><span>Articles</span><b>{money(o.products_total)}</b></div>
            <div><span>Livraison</span><b>{money(o.delivery_fee)}</b></div>
            <div className="grand"><span>À encaisser</span><span>{money(o.total)}</span></div>
          </div>

          <hr className="seam" style={{ margin: '18px 0' }} />
          <div style={{ fontSize: 13, color: 'var(--muted)', display: 'grid', gap: 4 }}>
            <span>Reçue le {dt(o.created_at)}</span>
            {o.confirmed_at && <span>Confirmée par téléphone le {dt(o.confirmed_at)}</span>}
            {o.exported_at && <span>Transmise au livreur le {dt(o.exported_at)}</span>}
          </div>
        </div>

        <div className="modal-foot">
          <button className="btn btn-quiet" onClick={onBlock}>Bloquer ce numéro</button>
          <span style={{ flex: 1 }} />
          {o.status !== 'cancelled' && (
            <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => onStatus('cancelled')}>Annuler</button>
          )}
          {o.status === 'new' && (
            <button className="btn btn-sm" disabled={busy} onClick={() => onStatus('serious')}>Marquer confirmée</button>
          )}
          {o.status === 'serious' && !o.exported_at && (
            <button className="btn btn-sm" disabled={busy} onClick={onSentManually}>Remise au livreur</button>
          )}
          {o.status !== 'new' && !o.exported_at && (
            <button className="btn btn-quiet btn-sm" disabled={busy} onClick={() => onStatus('new')}>Remettre en attente</button>
          )}
        </div>
      </div>
    </div>
  )
}

function ExportModal({
  onClose, onDone, onFail,
}: { onClose: () => void; onDone: (m: string) => void; onFail: (m: string) => void }) {
  const [includeDelivery, setIncludeDelivery] = useState(true)
  const [pending, setPending] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase
      .from('orders')
      .select(SELECT)
      .eq('status', 'serious')
      .is('exported_at', null)
      .order('created_at')
      .then(({ data }) => { setPending((data as Order[]) ?? []); setLoading(false) })
  }, [])

  async function run() {
    setBusy(true)
    try {
      // Stamp first. mark_exported() returns only the rows this call claimed,
      // so a second person clicking Export cannot ship the same order twice.
      const { data, error } = await supabase.rpc('mark_exported', { order_ids: pending.map((o) => o.id) })
      if (error) throw error
      const claimed = new Set(((data as { id: string }[]) ?? []).map((r) => r.id))
      const rows = pending.filter((o) => claimed.has(o.id))
      if (rows.length === 0) {
        onFail('Ces commandes ont déjà été exportées.')
        setBusy(false)
        return
      }
      const blob = await buildEcotrackFile(rows, { amountIncludesDelivery: includeDelivery })
      download(blob, exportFilename())
      onDone(`${rows.length} commande(s) exportée(s)`)
    } catch (e) {
      onFail((e as Error).message || 'Export impossible')
    }
    setBusy(false)
  }

  const total = pending.reduce((n, o) => n + (includeDelivery ? o.total : o.products_total), 0)

  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <strong style={{ fontSize: 18 }}>Exporter vers Ecotrack</strong>
          <button className="icon-btn" onClick={onClose}><IconClose /></button>
        </div>

        <div className="modal-body">
          {loading ? (
            <p><span className="spin" /></p>
          ) : (
            <>
              <p style={{ marginTop: 0 }}>
                <b>{pending.length}</b> commande(s) confirmée(s) et jamais transmises.
                Le fichier reprend votre modèle <code>upload_ecotrack_v31.xlsx</code>.
              </p>

              <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', margin: '16px 0', cursor: 'pointer' }}>
                <input
                  type="checkbox" checked={includeDelivery} style={{ width: 'auto', marginTop: 4 }}
                  onChange={(e) => setIncludeDelivery(e.target.checked)}
                />
                <span>
                  <b>« Montant du colis » inclut les frais de livraison</b>
                  <span style={{ display: 'block', color: 'var(--muted)', fontSize: 13.5 }}>
                    Décochez si votre contrat prévoit que l’agence ajoute elle-même ses frais.
                    Total encaissé annoncé : <b>{money(total)}</b>.
                  </span>
                </span>
              </label>

              <p className="notice">
                Après téléchargement, ces commandes passent dans « Envoyées » et ne reviendront
                jamais dans un export suivant.
              </p>
            </>
          )}
        </div>

        <div className="modal-foot">
          <button className="btn btn-quiet" onClick={onClose}>Annuler</button>
          <button className="btn" disabled={busy || loading || pending.length === 0} onClick={run}>
            {busy ? <><span className="spin" /> Préparation…</> : 'Télécharger le fichier'}
          </button>
        </div>
      </div>
    </div>
  )
}
