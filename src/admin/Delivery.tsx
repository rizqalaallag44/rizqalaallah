import { useEffect, useMemo, useState } from 'react'
import { supabase, type Wilaya } from '../lib/supabase'
import { useToast } from '../components/ui'

export default function Delivery() {
  const toast = useToast()
  const [rows, setRows] = useState<Wilaya[]>([])
  const [dirty, setDirty] = useState<Record<number, Partial<Wilaya>>>({})
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [bulkHome, setBulkHome] = useState('')
  const [bulkBureau, setBulkBureau] = useState('')

  useEffect(() => {
    supabase.from('wilayas').select('*').order('code').then(({ data, error }) => {
      if (error) toast.fail(error.message)
      setRows((data as Wilaya[]) ?? [])
      setLoading(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase()
    if (!n) return rows
    return rows.filter((w) => `${w.code} ${w.name_fr} ${w.name_ar}`.toLowerCase().includes(n))
  }, [rows, q])

  const changed = Object.keys(dirty).length

  function edit(code: number, patch: Partial<Wilaya>) {
    setRows((p) => p.map((w) => (w.code === code ? { ...w, ...patch } : w)))
    setDirty((p) => ({ ...p, [code]: { ...p[code], ...patch } }))
  }

  function applyBulk() {
    const h = bulkHome === '' ? null : Math.max(0, Math.round(Number(bulkHome)))
    const b = bulkBureau === '' ? null : Math.max(0, Math.round(Number(bulkBureau)))
    if (h === null && b === null) return
    const patch: Partial<Wilaya> = {}
    if (h !== null) patch.home_fee = h
    if (b !== null) patch.bureau_fee = b
    for (const w of shown) edit(w.code, patch)
    toast.show(`${shown.length} wilaya(s) modifiée(s) — pensez à enregistrer`)
  }

  async function save() {
    setSaving(true)
    const entries = Object.entries(dirty)
    for (const [code, patch] of entries) {
      const { error } = await supabase.from('wilayas').update(patch).eq('code', Number(code))
      if (error) { toast.fail(error.message); setSaving(false); return }
    }
    setDirty({})
    setSaving(false)
    toast.show(`${entries.length} tarif(s) enregistré(s)`)
  }

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Livraison</h1>
          <p className="hint" style={{ marginTop: 4 }}>
            Ces tarifs sont ceux affichés au client. Rien n’est codé en dur : modifiez, puis enregistrez.
          </p>
        </div>
        <button className="btn" disabled={!changed || saving} onClick={save}>
          {saving ? <><span className="spin" /> Enregistrement…</> : `Enregistrer${changed ? ` (${changed})` : ''}`}
        </button>
      </div>

      <div className="card-box card-box-pad" style={{ marginBottom: 16 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <input type="text" placeholder="Filtrer une wilaya…" value={q} onChange={(e) => setQ(e.target.value)} />
          <span style={{ color: 'var(--muted)', fontSize: 13 }}>Appliquer à la sélection affichée :</span>
          <input type="number" min={0} step={50} placeholder="Domicile" value={bulkHome} onChange={(e) => setBulkHome(e.target.value)} style={{ width: 120, minWidth: 0 }} />
          <input type="number" min={0} step={50} placeholder="Bureau" value={bulkBureau} onChange={(e) => setBulkBureau(e.target.value)} style={{ width: 120, minWidth: 0 }} />
          <button className="btn btn-quiet" onClick={applyBulk}>Appliquer</button>
        </div>
      </div>

      <div className="card-box tablewrap">
        <table className="t">
          <thead>
            <tr>
              <th style={{ width: 52 }}>#</th>
              <th>Wilaya</th>
              <th style={{ width: 130 }}>Domicile</th>
              <th style={{ width: 110 }}>Activé</th>
              <th style={{ width: 130 }}>Bureau</th>
              <th style={{ width: 110 }}>Activé</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ padding: 30, textAlign: 'center' }}><span className="spin" /></td></tr>
            ) : (
              shown.map((w) => (
                <tr key={w.code} style={dirty[w.code] ? { background: 'rgba(138,111,69,.08)' } : undefined}>
                  <td style={{ color: 'var(--muted)' }}>{String(w.code).padStart(2, '0')}</td>
                  <td style={{ fontWeight: 600 }}>
                    {w.name_fr}
                    <span style={{ color: 'var(--muted)', marginInlineStart: 8 }} dir="rtl">{w.name_ar}</span>
                  </td>
                  <td>
                    <input
                      type="number" min={0} step={50} value={w.home_fee}
                      disabled={!w.home_enabled}
                      onChange={(e) => edit(w.code, { home_fee: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                    />
                  </td>
                  <td>
                    <button className="btn btn-quiet btn-sm" onClick={() => edit(w.code, { home_enabled: !w.home_enabled })}>
                      {w.home_enabled ? 'Oui' : 'Non'}
                    </button>
                  </td>
                  <td>
                    <input
                      type="number" min={0} step={50} value={w.bureau_fee}
                      disabled={!w.bureau_enabled}
                      onChange={(e) => edit(w.code, { bureau_fee: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                    />
                  </td>
                  <td>
                    <button className="btn btn-quiet btn-sm" onClick={() => edit(w.code, { bureau_enabled: !w.bureau_enabled })}>
                      {w.bureau_enabled ? 'Oui' : 'Non'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {toast.node}
    </>
  )
}
