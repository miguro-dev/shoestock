import { Header } from './components/Header.jsx'
import { Inventory } from './pages/Inventory.jsx'
import { NotFound } from './pages/NotFound.jsx'
import { Sales } from './pages/Sales.jsx'

export function App() {
  const { pathname } = window.location

  let page = <NotFound />
  if (pathname === '/') page = <Sales />
  if (pathname === '/inventario') page = <Inventory />

  return (
    <>
      <Header />
      {page}
    </>
  )
}
