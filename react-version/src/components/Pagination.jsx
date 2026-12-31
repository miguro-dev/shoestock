export function Pagination({ currentPage = 1, totalPages = 1, onPageChange = () => {} }) {
  return (
    <div className="pagination">
      <button className="btn-standard" id="btnPrevPage" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)}>Anterior</button>
      <span id="pageInfo" aria-live="polite">Página {currentPage} de {totalPages}</span>
      <button className="btn-standard" id="btnNextPage" disabled={currentPage === totalPages} onClick={() => onPageChange(currentPage + 1)}>Siguiente</button>
    </div>
  )
}
