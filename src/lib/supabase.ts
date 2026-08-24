import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!url || !key) {
  // Fail loudly at boot rather than silently rendering an empty shop.
  console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY')
}

export const supabase = createClient(url ?? '', key ?? '', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: 'rizq-auth',
  },
})

export type Category = {
  id: string
  slug: string
  name_fr: string
  name_ar: string
  position: number
  is_active: boolean
}

export type Variant = {
  id: string
  product_id: string
  size: string | null
  color_fr: string | null
  color_ar: string | null
  color_hex: string | null
  stock: number | null
  is_active: boolean
}

export type ProductImage = { id: string; product_id: string; url: string; position: number }

export type Product = {
  id: string
  slug: string
  category_id: string | null
  name_fr: string
  name_ar: string
  description_fr: string
  description_ar: string
  price: number
  compare_at: number | null
  weight_kg: number
  min_quantity: number
  is_active: boolean
  position: number
  created_at: string
  product_images: ProductImage[]
  product_variants: Variant[]
}

export type Wilaya = {
  code: number
  name_fr: string
  name_ar: string
  home_enabled: boolean
  home_fee: number
  bureau_enabled: boolean
  bureau_fee: number
}

export type OrderItem = {
  id: string
  product_name: string
  size: string | null
  color: string | null
  unit_price: number
  quantity: number
  line_total: number
  weight_kg: number
}

export type Order = {
  id: string
  reference: string
  full_name: string
  phone: string
  phone2: string | null
  wilaya_code: number
  wilaya_name: string
  commune: string
  delivery_method: 'home' | 'bureau'
  address: string
  notes: string
  products_total: number
  delivery_fee: number
  total: number
  status: 'new' | 'serious' | 'cancelled'
  confirmed_at: string | null
  exported_at: string | null
  export_batch: string | null
  created_at: string
  order_items: OrderItem[]
}
