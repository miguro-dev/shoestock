import { ProductRow } from './ProductRow.jsx'

export function ProductTable() {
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
          <ProductRow name="Air Runner 2000" category="Deportivo" />
          <ProductRow name="Botín de Cuero Classic" category="Casual" />
          <ProductRow name="Sandalia Verano" category="Sandalia" />
        </tbody>
      </table>
    </div>
  )
}
