import { useCallback, useState } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { Header } from './components/Header'
import { ColorPanel } from './theme/ColorPanel'
import { usePrefs } from './theme/theme'
import { Home } from './pages/Home'
import { Product } from './pages/Product'
import { Compare } from './pages/Compare'
import { Explore } from './pages/Explore'
import { Method } from './pages/Method'

export function Layout({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = usePrefs()
  const [colorsOpen, setColorsOpen] = useState(false)
  const close = useCallback(() => setColorsOpen(false), [])
  return (
    <>
      <a className="skip" href="#contenido">Saltar al contenido</a>
      <div className="wrap">
        <Header onOpenColors={() => setColorsOpen(true)} />
        <main id="contenido">{children}</main>
        <footer className="site-footer">
          <p>Radar Emprende MX usa datos públicos de INEGI, Google Trends, Mercado Libre y YouTube. Ninguna cifra es una venta exacta.</p>
          <p>Todos los montos están en pesos mexicanos (MXN).</p>
        </footer>
      </div>
      <ColorPanel open={colorsOpen} prefs={prefs} onChange={setPrefs} onClose={close} />
    </>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/p/:slug" element={<Product />} />
      <Route path="/comparar" element={<Compare />} />
      <Route path="/explorar" element={<Explore />} />
      <Route path="/explorar/:estado" element={<Explore />} />
      <Route path="/metodo" element={<Method />} />
      <Route path="*" element={<Home />} />
    </Routes>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Layout>
        <AppRoutes />
      </Layout>
    </HashRouter>
  )
}
