import { useState } from 'react'
import { InventoryToolbar } from '../components/InventoryToolbar.jsx'
import { Pagination } from '../components/Pagination.jsx'
import { ProductTable } from '../components/ProductTable.jsx'
import products from '../data/inventario.json'

const PAGE_SIZE = 5

export function Inventory() {
  const [currentPage, setCurrentPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE))
  const firstIndex = (currentPage - 1) * PAGE_SIZE
  const pageProducts = products.slice(firstIndex, firstIndex + PAGE_SIZE)

  const handlePageChange = (page) => {
    setCurrentPage(page)
  }

  return (
    <main>
      <section>
        <h1>Productos en Inventario</h1>
        <p>Gestioná el stock y los precios de todos los productos</p>

        <InventoryToolbar />

        <ProductTable products={pageProducts} />

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />
      </section>
    </main>
  )
}
