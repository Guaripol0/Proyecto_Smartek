import React from "react";

const PaginacionListado = ({ paginaActual, totalPaginas, setPaginaActual }) => {
  const cambiarPagina = (nuevaPagina) => {
    if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
      setPaginaActual(nuevaPagina);
    }
  };

  return (
    <nav className="d-flex justify-content-center mt-3">
      <ul className="pagination">
        <li className={`page-item ${paginaActual === 1 ? "disabled" : ""}`}>
          <button className="page-link" onClick={() => cambiarPagina(paginaActual - 1)}>Anterior</button>
        </li>

        {[...Array(totalPaginas)].map((_, i) => (
          <li key={i} className={`page-item ${paginaActual === i + 1 ? "active" : ""}`}>
            <button className="page-link" onClick={() => cambiarPagina(i + 1)}>{i + 1}</button>
          </li>
        ))}

        <li className={`page-item ${paginaActual === totalPaginas ? "disabled" : ""}`}>
          <button className="page-link" onClick={() => cambiarPagina(paginaActual + 1)}>Siguiente</button>
        </li>
      </ul>
    </nav>
  );
};

export default PaginacionListado;