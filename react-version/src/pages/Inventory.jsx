import { InventoryToolbar } from '../components/InventoryToolbar.jsx'
import { Pagination } from '../components/Pagination.jsx'
import { ProductTable } from '../components/ProductTable.jsx'

export function Inventory() {
  return (
    <main>
      <section>
        <h1>Productos en Inventario</h1>
        <p>Gestioná el stock y los precios de todos los productos</p>

        <InventoryToolbar />

        <ProductTable />

        <Pagination currentPage={1} totalPages={1} />
      </section>
    </main>
  )
}
