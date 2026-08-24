import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Shop from './pages/Shop'
import ProductPage from './pages/ProductPage'
import Checkout from './pages/Checkout'
import Confirmation from './pages/Confirmation'
import { About, Contact, DeliveryInfo, NotFound } from './pages/Static'
import { CartProvider } from './lib/cart'
import { I18nProvider } from './lib/i18n'

// The admin panel is a separate bundle: customers never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'))

export default function App() {
  return (
    <I18nProvider>
      <CartProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="boutique" element={<Shop />} />
              <Route path="produit/:slug" element={<ProductPage />} />
              <Route path="commande" element={<Checkout />} />
              <Route path="commande/confirmee" element={<Confirmation />} />
              <Route path="livraison" element={<DeliveryInfo />} />
              <Route path="atelier" element={<About />} />
              <Route path="contact" element={<Contact />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route
              path="/admin/*"
              element={
                <Suspense fallback={<div className="login-wrap"><span className="spin" style={{ color: '#F6EFE3' }} /></div>}>
                  <AdminApp />
                </Suspense>
              }
            />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </I18nProvider>
  )
}
