import type { Store } from '../lib/store'
import { facebookUrl, instagramUrl, tiktokUrl, whatsappUrl } from '../lib/store'
import { useI18n } from '../lib/i18n'
import { IconFacebook, IconInstagram, IconTiktok, IconWhatsapp } from './ui'

function channels(store: Store) {
  return [
    { key: 'facebook', href: facebookUrl(store.facebook), label: 'Facebook', icon: <IconFacebook /> },
    { key: 'instagram', href: instagramUrl(store.instagram), label: 'Instagram', icon: <IconInstagram /> },
    { key: 'tiktok', href: tiktokUrl(store.tiktok), label: 'TikTok', icon: <IconTiktok /> },
    { key: 'whatsapp', href: whatsappUrl(store.whatsapp), label: 'WhatsApp', icon: <IconWhatsapp /> },
  ].filter((c) => c.href)
}

/** Only renders the platforms the owner actually filled in. */
export default function Socials({
  store, light, size = 'md',
}: { store: Store; light?: boolean; size?: 'md' | 'lg' | 'inline' }) {
  const items = channels(store)
  if (items.length === 0) return null

  const cls = [
    'socials',
    light ? 'socials-light' : '',
    size === 'lg' ? 'socials-lg' : '',
    size === 'inline' ? 'socials-inline' : '',
  ].filter(Boolean).join(' ')

  return (
    <div className={cls}>
      {items.map((i) => (
        <a key={i.key} href={i.href} target="_blank" rel="noreferrer noopener" aria-label={i.label} title={i.label}>
          {i.icon}
        </a>
      ))}
    </div>
  )
}

/** Full-width stitched strip between the page content and the footer. */
export function FollowBand({ store }: { store: Store }) {
  const { t } = useI18n()
  if (channels(store).length === 0) return null

  return (
    <section className="follow-band">
      <div className="wrap follow-band-in">
        <div>
          <div className="eyebrow">{t('f.follow')}</div>
          <h3>{t('f.followTitle')}</h3>
          <p>{t('f.followText')}</p>
        </div>
        <Socials store={store} size="lg" />
      </div>
    </section>
  )
}

/** Fixed round button — the quickest route to a real conversation. */
export function WhatsappFloat({ store }: { store: Store }) {
  const { t } = useI18n()
  const href = whatsappUrl(store.whatsapp)
  if (!href) return null
  return (
    <a
      className="wa-float"
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={t('f.whatsapp')}
      title={t('f.whatsapp')}
    >
      <IconWhatsapp />
    </a>
  )
}
