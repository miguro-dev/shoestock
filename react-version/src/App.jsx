import { useState } from 'react'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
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

      <main className="two-columns">
        <section>
          <h1>Realizar Venta</h1>
          <p>Selecciona un producto para agregarlo a la venta</p>

          <form role="search">
              <div className="search-wrapper">
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="10" cy="10" r="7" />
                      <path d="M21 21l-6-6" />
                  </svg>

                  <input type="text" placeholder="Buscar producto" />

                  <button className="btn-standard" disabled type="submit">Buscar</button>
              </div>
          </form>

          <div className="table-section">
              <table>
                  <thead>
                      <tr>
                          <th>ID</th>
                          <th>Producto</th>
                          <th>Categoría</th>
                          <th>Cantidad</th>
                          <th>Precio Unitario</th>
                          <th>Acción</th>
                      </tr>
                  </thead>
                  <tbody>
                      {/* Aqui se cargan los produtos dinamicamente */}
                  </tbody>
              </table>
          </div>
        </section>

        <section>
          <h3>Detalles de venta</h3>
          <div className="table-section">
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Precio</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {/* Aqui se cargan los productos seleccionados para la venta */}
              </tbody>
            </table>
          </div>
          <div className="sub-total-card">
            <span>Total: $0</span>
          </div>

          <div>
            <button id="btn-registrar-venta" className="btn-standard" disabled>Registrar Venta</button>
          </div>
        </section>
      </main>
    </>
  )
}

export default App
