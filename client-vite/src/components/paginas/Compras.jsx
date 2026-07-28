import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Cotizaciones from "../compras/cotizaciones/Cotizaciones";
import OrdenesCompra from "../compras/ordenes_compra/OrdenesCompra";
import RegistroHH from "../compras/costos_adicionales/RegistroHH";

const Compras = () => {
  const location = useLocation();
  const [seccionActiva, setSeccionActiva] = useState("cotizaciones");

  const [combinaciones, setCombinaciones] = useState([{ ot: null, equipo: null }]);
  const [equiposPorOt, setEquiposPorOt] = useState({});

  useEffect(() => {
    if (location.state?.seccion) {
      setSeccionActiva(location.state.seccion);
    }
  }, [location.state?.seccion]);

  const breadcrumbMap = {
    cotizaciones: "Cotizaciones",
    ordenes_compra: "Órdenes de Compra",
    costos_adicionales: "Costos Adicionales",
  };

  return (
    <div className="container-fluid py-3">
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
        {seccionActiva === "cotizaciones" && <div><Cotizaciones
          combinaciones={combinaciones}
          setCombinaciones={setCombinaciones}
          equiposPorOt={equiposPorOt}
          setEquiposPorOt={setEquiposPorOt}
        /></div>}
        {seccionActiva === "ordenes_compra" && <div><OrdenesCompra
          combinaciones={combinaciones}
          setCombinaciones={setCombinaciones}
          equiposPorOt={equiposPorOt}
          setEquiposPorOt={setEquiposPorOt}
        /></div>}
        {seccionActiva === "costos_adicionales" && <div><RegistroHH/></div>}
      </div>
    </div>
  );
};

export default Compras;