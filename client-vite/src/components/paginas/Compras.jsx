import React, { useState } from "react";
import Cotizaciones from "../compras/cotizaciones/Cotizaciones";
import OrdenesCompra from "../compras/ordenes_compra/OrdenesCompra";
import CostosAdicionales from "../compras/costos_adicionales/CostosAdicionales";
import RecepcionMateriales from "../compras/ordenes_compra/RecepcionMateriales";

const Compras = () => {
  const [seccionActiva, setSeccionActiva] = useState("cotizaciones");

  const breadcrumbMap = {
    cotizaciones: "Cotizaciones",
    ordenes_compra: "Órdenes de Compra",
    recepcion: "Recepción Materiales",
    costos_adicionales: "Costos Adicionales",
  };

  return (
    <div className="container mt-3">
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb ms-3">
          <li className="breadcrumb-item fw-semibold">
            Compras
          </li>
          <li className="breadcrumb-item active" aria-current="page">
            <div className="d-flex gap-3 flex-wrap">
              {Object.keys(breadcrumbMap).map((clave) => (
                <button
                  key={clave}
                  className={`btn btn-link p-0 m-0 ${
                    seccionActiva === clave ? "fw-bold text-decoration-underline" : ""
                  }`}
                  onClick={() => setSeccionActiva(clave)}
                >
                  {breadcrumbMap[clave]}
                </button>
              ))}
            </div>
          </li>
        </ol>
      </nav>

      <div className="mt-4">
        {seccionActiva === "cotizaciones" && <div><Cotizaciones/></div>}
        {seccionActiva === "ordenes_compra" && <div><OrdenesCompra/></div>}
        {seccionActiva === "recepcion" && <div><RecepcionMateriales/></div>}
        {seccionActiva === "costos_adicionales" && <div><CostosAdicionales/></div>}
      </div>
    </div>
  );
};

export default Compras;
