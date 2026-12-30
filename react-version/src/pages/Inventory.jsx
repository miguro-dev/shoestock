function Inventory() {
  return (
    <main>
      <section>
        <h1>Productos en Inventario</h1>
        <p>Gestioná el stock y los precios de todos los productos</p>

        <div className="config-toolbar">
          <form role="search">
            <div className="search-wrapper">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="10" cy="10" r="7" />
                <path d="M21 21l-6-6" />
              </svg>
              <input
                type="search"
                id="productSearch"
                placeholder="Buscar producto por nombre"
                aria-label="Buscar producto por nombre" />
            </div>
          </form>

          <div className="form-group">
            <select id="categoryFilter" aria-label="Filtrar por categoría">
              <option value="">Todas las categorías</option>
            </select>
          </div>

          <button className="btn-icon-text" id="btnAddProduct">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16.5 9.4 7.55 4.24" />
              <path
                d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <path d="M3.29 7 12 12l8.71-5" />
              <path d="M12 22V12" />
            </svg>
            Añadir Producto
          </button>
        </div>

        <div className="table-section">
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {/* Aqui se cargan el inventario dinamicamente */}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <button className="btn-standard" id="btnPrevPage">Anterior</button>
          <span id="pageInfo" aria-live="polite"></span>
          <button className="btn-standard" id="btnNextPage">Siguiente</button>
        </div>
      </section>
    </main>
  )
}

export default Inventory
