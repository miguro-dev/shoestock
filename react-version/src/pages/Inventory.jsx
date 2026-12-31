import { InventoryToolbar } from '../components/InventoryToolbar.jsx'
import { Pagination } from '../components/Pagination.jsx'
import { ProductTable } from '../components/ProductTable.jsx'
import products from '../data/inventory.json'

export function Inventory() {
  return (
    <main>
      <section>
        <h1>Productos en Inventario</h1>
        <p>Gestioná el stock y los precios de todos los productos</p>

        <InventoryToolbar />

        <ProductTable products={products} />

        <Pagination currentPage={1} totalPages={1} />
      </section>
    </main>
  )
}
