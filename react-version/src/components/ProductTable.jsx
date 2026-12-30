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
          {/* Aqui se cargan el inventario dinamicamente */}
        </tbody>
      </table>
    </div>
  )
}
