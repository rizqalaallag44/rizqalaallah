// TikTok Pixel. Loaded from /tiktok-pixel.js (a same-origin file, because the
// CSP forbids inline scripts) and only on the storefront, never the admin panel.
type TTQ = { page: () => void; track: (event: string, data?: Record<string, unknown>) => void }
declare global { interface Window { ttq?: TTQ } }

let loaded = false

export function initTikTok() {
  if (loaded || typeof document === 'undefined') return
  loaded = true
  const s = document.createElement('script')
  s.src = '/tiktok-pixel.js'
  s.async = true
  document.head.appendChild(s)
}

// The loader queues calls made before TikTok's script arrives, so these are safe at any time.
export function trackPage() {
  try { window.ttq?.page() } catch { /* tracking must never break the shop */ }
}

export function trackPurchase(ref: string, value: number, items: { name: string; quantity: number; line_total: number }[]) {
  try {
    // One event per order: refreshing the confirmation page must not count it twice.
    const key = 'rizq-tt-' + ref
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
    window.ttq?.track('Purchase', {
      contents: items.map((i) => ({
        content_id: i.name,
        content_type: 'product',
        content_name: i.name,
        quantity: i.quantity,
        price: i.quantity ? i.line_total / i.quantity : i.line_total,
      })),
      value,
      currency: 'DZD',
    })
  } catch { /* ignore */ }
}
