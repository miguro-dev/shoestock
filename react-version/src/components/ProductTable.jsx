import { CATEGORIES } from '../data/categories.js'
import { ProductRow } from './ProductRow.jsx'

function getCategoryName(categoryId) {
  return CATEGORIES.find((category) => category.id === categoryId)?.name
}

export function ProductTable({ products }) {
  return (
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
          {products.map((product) => (
            <ProductRow
              key={product.id}
              name={product.name}
              category={getCategoryName(product.category_id)}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
