import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import Ot from './Ot';
import Equipo from './Equipo';

const Proyectos = () => {
  const location = useLocation();

  const [tabActiva, setTabActiva] = useState('ot');
  const [otParaEquipos, setOtParaEquipos] = useState(null);

  useEffect(() => {
    if (location.state?.tab) {
      setTabActiva(location.state.tab);
    }
    if (location.state?.otSeleccionada) {
      setOtParaEquipos(location.state.otSeleccionada);
      setTabActiva('equipos');
    }

    if (location.state) {
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const cambiarTab = (tab) => {
    setTabActiva(tab);
    if (tab === 'ot') {
      setOtParaEquipos(null);
    }
  };

  const breadcrumbMap = {
    ot: "Órdenes de Trabajo",
    equipos: "Equipos",
  };

  return (
    <div className="container mt-3">
      {/* Breadcrumb igual que Compras */}
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb ms-3">
          <li className="breadcrumb-item fw-semibold">
            Proyectos
          </li>
          <li className="breadcrumb-item active" aria-current="page">
            <div className="d-flex gap-3 flex-wrap">
              {Object.keys(breadcrumbMap).map((clave) => (
                <button
                  key={clave}
                  className={`btn btn-link p-0 m-0 ${
                    tabActiva === clave ? "fw-bold text-decoration-underline" : ""
                  }`}
                  onClick={() => cambiarTab(clave)}
                >
                  {breadcrumbMap[clave]}
                </button>
              ))}
            </div>
          </li>
        </ol>
      </nav>

      {/* Contenido */}
      <div className="mt-4">
        {tabActiva === 'ot' && (
          <Ot
            onVerEquipos={(ot) => {
              setOtParaEquipos(ot);
              setTabActiva('equipos');
            }}
          />
        )}
        {tabActiva === 'equipos' && (
          <Equipo otInicial={otParaEquipos} />
        )}
      </div>
    </div>
  );
};

export default Proyectos;