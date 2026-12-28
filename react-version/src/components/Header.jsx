function Header() {
  return (
    <header>
      <h1>ShoeStock</h1>

      <nav>
        <a href="index.html" className="active">Ventas</a>
        <a href="inventario.html">Inventario</a>
        <a href="historial.html">Historial</a>
        <a href="configuracion.html">Configuración</a>
      </nav>

      <span>Admin</span>
    </header>
  )
}

export default Header
