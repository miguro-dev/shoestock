function Header() {
  const { pathname } = window.location

  return (
    <header>
      <h1>ShoeStock</h1>

      <nav>
        <a href="/" className={pathname === '/' ? 'active' : ''}>Ventas</a>
        <a href="/inventario" className={pathname === '/inventario' ? 'active' : ''}>Inventario</a>
        <a href="/historial" className={pathname === '/historial' ? 'active' : ''}>Historial</a>
        <a href="/configuracion" className={pathname === '/configuracion' ? 'active' : ''}>Configuración</a>
      </nav>

      <span>Admin</span>
    </header>
  )
}

export default Header
