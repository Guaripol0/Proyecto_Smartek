import React from "react";

const PaginacionCuentas = ({ paginaActual, totalPaginas, setPaginaActual }) => {
  const cambiarPagina = (nueva) => {
    if (nueva >= 1 && nueva <= totalPaginas) setPaginaActual(nueva);
  };

  if (!totalPaginas || totalPaginas < 2) return null;

  return (
    <nav className="mt-3">
      <ul className="pagination pagination-sm justify-content-center mb-0">
        <li className={`page-item ${paginaActual === 1 ? "disabled" : ""}`}>
          <button className="page-link" onClick={() => cambiarPagina(paginaActual - 1)}>
            «
          </button>
        </li>
        {[...Array(totalPaginas).keys()].map((i) => (
          <li key={i} className={`page-item ${paginaActual === i + 1 ? "active" : ""}`}>
            <button className="page-link" onClick={() => cambiarPagina(i + 1)}>
              {i + 1}
            </button>
          </li>
        ))}
        <li className={`page-item ${paginaActual === totalPaginas ? "disabled" : ""}`}>
          <button className="page-link" onClick={() => cambiarPagina(paginaActual + 1)}>
            »
          </button>
        </li>
      </ul>
    </nav>
  );
};

export default PaginacionCuentas;