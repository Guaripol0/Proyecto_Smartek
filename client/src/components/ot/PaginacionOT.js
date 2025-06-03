// src/components/ot/PaginacionOT.js
import React from "react";

const PaginacionOT = ({ paginaActual, totalPaginas, setPaginaActual }) => {
  const getVisiblePages = (current, total, maxButtons = 5) => {
    let start = Math.max(current - Math.floor(maxButtons / 2), 1);
    let end = start + maxButtons - 1;

    if (end > total) {
      end = total;
      start = Math.max(end - maxButtons + 1, 1);
    }

    const pages = [];
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  if (totalPaginas <= 1) return null;

  return (
    <div className="d-flex justify-content-center my-3 flex-wrap">
      {paginaActual > 1 && (
        <button className="btn btn-outline-primary mx-1" onClick={() => setPaginaActual(1)}>
          {"<<"}
        </button>
      )}
      {getVisiblePages(paginaActual, totalPaginas).map((page) => (
        <button
          key={page}
          className={`btn mx-1 ${paginaActual === page ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={() => setPaginaActual(page)}
        >
          {page}
        </button>
      ))}
      {paginaActual < totalPaginas && (
        <button className="btn btn-outline-primary mx-1" onClick={() => setPaginaActual(totalPaginas)}>
          {">>"}
        </button>
      )}
    </div>
  );
};

export default PaginacionOT;
