// src/components/ot/PaginacionOT.js
import React from "react";

const PaginacionOT = ({ paginaActual, totalPaginas, setPaginaActual }) => {
  const cambiarPagina = (nueva) => {
    if (nueva >= 1 && nueva <= totalPaginas) {
      setPaginaActual(nueva);
    }
  };
  
  return(
    <nav>
      <ul className="pagination justify-content-center">
        <li className={`page-item ${paginaActual === 1 ? "disabled" : ""}`}>
          <button className="page-link" onClick={() => cambiarPagina(paginaActual - 1)}>
            Anterior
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
            Siguiente
          </button>
        </li>
      </ul>
    </nav>
  );
};

export default PaginacionOT;
