import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Product, Variant } from './supabase'

export type CartLine = {
  key: string
  product_id: string
  variant_id: string | null
  slug: string
  name_fr: string
  name_ar: string
  size: string | null
  color_fr: string | null
  color_ar: string | null
  price: number
  image: string | null
  quantity: number
  min: number
}

type Ctx = {
  lines: CartLine[]
  count: number
  subtotal: number
  open: boolean
  setOpen: (v: boolean) => void
  add: (p: Product, v: Variant | null, qty: number) => void
  setQty: (key: string, qty: number) => void
  remove: (key: string) => void
  clear: () => void
}

const CartCtx = createContext<Ctx>(null as unknown as Ctx)
const STORAGE = 'rizq-cart-v1'
// High enough for wholesale lots. The database enforces the same ceiling,
// so raising it here alone would only produce rejected orders.
export const MAX_PER_LINE = 500

function load(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // Prices here are display-only; the server re-prices every order.
    // Carts saved before min_quantity existed have no `min`, so default it.
    return parsed
      .filter((l) => l && typeof l.product_id === 'string')
      .map((l) => ({ ...l, min: Math.max(1, Number(l.min) || 1) }))
      .slice(0, 20)
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify(lines))
  }, [lines])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const add = useCallback((p: Product, v: Variant | null, qty: number) => {
    const key = `${p.id}::${v?.id ?? '-'}`
    setLines((prev) => {
      const min = Math.max(1, p.min_quantity || 1)
      const found = prev.find((l) => l.key === key)
      if (found) {
        return prev.map((l) =>
          l.key === key ? { ...l, min, quantity: Math.min(MAX_PER_LINE, l.quantity + qty) } : l,
        )
      }
      if (prev.length >= 20) return prev
      const img = [...(p.product_images ?? [])].sort((a, b) => a.position - b.position)[0]?.url ?? null
      return [
        ...prev,
        {
          key,
          product_id: p.id,
          variant_id: v?.id ?? null,
          slug: p.slug,
          name_fr: p.name_fr,
          name_ar: p.name_ar,
          size: v?.size ?? null,
          color_fr: v?.color_fr ?? null,
          color_ar: v?.color_ar ?? null,
          price: p.price,
          image: img,
          min,
          quantity: Math.min(MAX_PER_LINE, Math.max(min, qty)),
        },
      ]
    })
  }, [])

  const setQty = useCallback((key: string, qty: number) => {
    setLines((prev) =>
      prev.flatMap((l) => {
        if (l.key !== key) return [l]
        const min = Math.max(1, l.min || 1)
        // Stepping below the bulk minimum removes the line rather than
        // silently parking it at a quantity the server would reject.
        if (qty < min) return []
        return [{ ...l, quantity: Math.min(MAX_PER_LINE, qty) }]
      }),
    )
  }, [])

  const remove = useCallback((key: string) => setLines((prev) => prev.filter((l) => l.key !== key)), [])
  const clear = useCallback(() => setLines([]), [])

  const value = useMemo<Ctx>(() => {
    const count = lines.reduce((n, l) => n + l.quantity, 0)
    const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0)
    return { lines, count, subtotal, open, setOpen, add, setQty, remove, clear }
  }, [lines, open, add, setQty, remove, clear])

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>
}

export const useCart = () => useContext(CartCtx)
