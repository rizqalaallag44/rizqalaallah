import { useEffect, useState, type FormEvent } from 'react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { adminPath } from '../lib/host'
import { DEV } from '../lib/dev'
import Orders from './Orders'
import Products from './Products'
import Delivery from './Delivery'
import Settings from './Settings'

type Gate = 'checking' | 'anon' | 'not-admin' | 'admin'

export default function AdminApp() {
  const [gate, setGate] = useState<Gate>('checking')
  const [email, setEmail] = useState('')

  useEffect(() => {
    document.documentElement.dir = 'ltr'
    document.documentElement.lang = 'fr'
  }, [])

  useEffect(() => {
    let alive = true

    async function check() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!alive) return
      if (!session) { setGate('anon'); return }
      setEmail(session.user.email ?? '')
      // The allow-list is enforced by RLS; this call just tells the UI which screen to show.
      const { data, error } = await supabase.from('admin_users').select('user_id').maybeSingle()
      if (!alive) return
      setGate(!error && data ? 'admin' : 'not-admin')
    }

    check()
    const { data: sub } = supabase.auth.onAuthStateChange(() => check())
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [])

  if (gate === 'checking') {
    return <div className="login-wrap"><span className="spin" style={{ color: '#F6EFE3' }} /></div>
  }

  if (gate === 'anon') return <Login />

  if (gate === 'not-admin') {
    return (
      <div className="login-wrap">
        <div className="login-box" style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: 20, marginBottom: 10 }}>Accès refusé</h2>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            Le compte <b>{email}</b> n’est pas sur la liste des administrateurs.
          </p>
          <button className="btn btn-quiet" style={{ marginTop: 14 }} onClick={() => supabase.auth.signOut()}>
            Se déconnecter
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="admin">
      <nav className="admin-bar">
        <span className="a-brand">Rizqalaallah</span>
        <NavLink to={adminPath('commandes')} className={({ isActive }) => (isActive ? 'on' : '')}>Commandes</NavLink>
        <NavLink to={adminPath('produits')} className={({ isActive }) => (isActive ? 'on' : '')}>Produits</NavLink>
        <NavLink to={adminPath('livraison')} className={({ isActive }) => (isActive ? 'on' : '')}>Livraison</NavLink>
        <NavLink to={adminPath('reglages')} className={({ isActive }) => (isActive ? 'on' : '')}>Réglages</NavLink>
        <span className="sp" />
        <span style={{ fontSize: 12.5, color: 'var(--brass-lite)', whiteSpace: 'nowrap' }}>{email}</span>
        <button className="btn btn-quiet btn-sm" style={{ marginInlineStart: 10 }} onClick={() => supabase.auth.signOut()}>
          Quitter
        </button>
      </nav>

      <div className="admin-main">
        <Routes>
          <Route index element={<Navigate to={adminPath('commandes')} replace />} />
          <Route path="commandes" element={<Orders />} />
          <Route path="produits" element={<Products />} />
          <Route path="livraison" element={<Delivery />} />
          <Route path="reglages" element={<Settings />} />
          <Route path="*" element={<Navigate to={adminPath('commandes')} replace />} />
        </Routes>
      </div>
    </div>
  )
}

function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [forgot, setForgot] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) {
      // Deliberately vague: never reveal whether the address exists.
      setErr('Identifiants incorrects.')
      return
    }
    nav(adminPath('commandes'), { replace: true })
  }

  return (
    <div className="login-wrap">
      <form className="login-box" onSubmit={submit}>
        <img src="/logo-512.png" alt="" />
        <div className="eyebrow" style={{ textAlign: 'center' }}>Espace atelier</div>
        <h2 style={{ fontSize: 24, fontWeight: 500, textAlign: 'center', margin: '6px 0 22px' }}>Connexion</h2>

        <label className="field">
          <span>Adresse e-mail</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>Mot de passe</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>

        {err && <p className="notice notice-bad" style={{ marginBottom: 12 }}>{err}</p>}

        <button className="btn btn-block" disabled={busy}>
          {busy ? <><span className="spin" /> Connexion…</> : 'Se connecter'}
        </button>
        <p className="hint" style={{ textAlign: 'center', marginTop: 14 }}>
          Réservé à l’équipe de l’atelier.
        </p>

        <hr className="seam" style={{ margin: '18px 0 14px' }} />

        {!forgot ? (
          <button
            type="button"
            className="link-x"
            style={{ display: 'block', margin: '0 auto', fontSize: 13.5 }}
            onClick={() => setForgot(true)}
          >
            Mot de passe oublié ?
          </button>
        ) : (
          <div className="notice" style={{ textAlign: 'start' }}>
            <b>Mot de passe oublié</b>
            <p style={{ margin: '6px 0 10px' }}>
              La réinitialisation se fait manuellement. Contactez le développeur du site
              sur WhatsApp et il vous en générera un nouveau.
            </p>
            <a className="btn btn-sm btn-block" href={DEV.whatsappUrl} target="_blank" rel="noreferrer noopener">
              WhatsApp <span dir="ltr">{DEV.whatsapp}</span>
            </a>
          </div>
        )}
      </form>
    </div>
  )
}
