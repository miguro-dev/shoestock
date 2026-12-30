import InventoryToolbar from '../components/InventoryToolbar.jsx'

function Inventory() {
  return (
    <main>
      <section>
        <h1>Productos en Inventario</h1>
        <p>Gestioná el stock y los precios de todos los productos</p>

        <InventoryToolbar />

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
