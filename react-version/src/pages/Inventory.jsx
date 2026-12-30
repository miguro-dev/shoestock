import { InventoryToolbar } from '../components/InventoryToolbar.jsx'
import { Pagination } from '../components/Pagination.jsx'

export function Inventory() {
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

        <Pagination currentPage={1} totalPages={1} />
      </section>
    </main>
  )
}
