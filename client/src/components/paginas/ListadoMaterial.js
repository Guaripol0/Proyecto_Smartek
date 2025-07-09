import React, { useState } from 'react'
import RegistroListado from '../listado/RegistroListado';
import ListadoTaller from '../listado/ListadoTaller';

const ListadoMaterial = () => {
  const [seccionActiva, setSeccionActiva] = useState('registro');

  const breadcrumbMap = {
    registro: 'Registro de Material',
    listado_taller: 'Listado de Taller',
  };

  return (
    <div className="container mt-3">
            <nav aria-label="breadcrumb">
        <ol className="breadcrumb">
          <li className="breadcrumb-item fw-semibold">
            Listados Material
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
        {seccionActiva === 'registro' && <RegistroListado />}
        {seccionActiva === 'listado_taller' && <ListadoTaller />}
      </div>
    </div>
  );
};

export default ListadoMaterial