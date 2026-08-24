import type { Store } from '../lib/store'
import { facebookUrl, instagramUrl, tiktokUrl, whatsappUrl } from '../lib/store'
import { IconFacebook, IconInstagram, IconTiktok, IconWhatsapp } from './ui'

/** Only renders the platforms the owner actually filled in. */
export default function Socials({ store, light }: { store: Store; light?: boolean }) {
  const items = [
    { key: 'facebook', href: facebookUrl(store.facebook), label: 'Facebook', icon: <IconFacebook /> },
    { key: 'instagram', href: instagramUrl(store.instagram), label: 'Instagram', icon: <IconInstagram /> },
    { key: 'tiktok', href: tiktokUrl(store.tiktok), label: 'TikTok', icon: <IconTiktok /> },
    { key: 'whatsapp', href: whatsappUrl(store.whatsapp), label: 'WhatsApp', icon: <IconWhatsapp /> },
  ].filter((i) => i.href)

  if (items.length === 0) return null

  return (
    <div className={`socials ${light ? 'socials-light' : ''}`}>
      {items.map((i) => (
        <a key={i.key} href={i.href} target="_blank" rel="noreferrer noopener" aria-label={i.label} title={i.label}>
          {i.icon}
        </a>
      ))}
    </div>
  )
}
