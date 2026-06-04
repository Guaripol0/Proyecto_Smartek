import React, { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext';
import RegistroListado from '../listado/RegistroListado';
import ListadoTaller from '../listado/ListadoTaller';
import TrabajosCompletados from '../listado/TrabajosCompletados';


const ListadoMaterial = () => {

  const { hasRole } = useAuth();
  const esTaller = hasRole && hasRole("taller");
  const esIngenieria = hasRole && hasRole("ingenieria");

  const [seccionActiva, setSeccionActiva] = useState(esTaller ? 'listado_taller_pmt' : 'registro');
  const [subSeccionTaller, setSubSeccionTaller] = useState('pmt');

  useEffect(() => {
    if (esTaller) {
      setSeccionActiva('listado_taller');
      setSubSeccionTaller('pmt');
    }
  }, [esTaller]);

  const crearSierraBase = () => ({
    combinaciones: [{ ot: null, equipo: null, conjuntos: null }],
    equiposPorOt: {},
    pmtData: [],
    trabajoDefinido: false,
    reverseCaracteristicas: false,
    campoOrdenSecundario: null,
    reverseSecundario: false,
    filtroConjunto: "",
    conjuntosDisponibles: []
  });


  const breadcrumbMap =
    esTaller ? {
      listado_taller_pmt: 'Listado Taller - PMT',
      listado_taller_mh: 'Control Avance PMT - M&H',
    } :
      esIngenieria ? { registro: 'Registro de Material', } :
        {
          registro: 'Registro de Material',
          listado_taller_pmt: 'Listado Taller - PMT',
          listado_taller_mh: 'Control Avance PMT - M&H',
          historial_trabajos: 'Historial Trabajos'
        };

  const [estadoRegistro, setEstadoRegistro] = useState({
    otSeleccionada: null,
    equipoSeleccionado: null
  });

  const [estadoTallerPMT, setEstadoTallerPMT] = useState(
    esTaller
      ? { sierra1: crearSierraBase(), sierra2: crearSierraBase(), CNC: crearSierraBase() }
      : { sierra1: crearSierraBase(), sierra2: crearSierraBase(), CNC: crearSierraBase() }
  );


  const cambiarSeccion = (clave) => {
    if (esIngenieria && clave !== 'registro') return;
    if (clave === 'registro') {
      setSeccionActiva('registro');
    } else if (clave === 'listado_taller_pmt') {
      setSeccionActiva('listado_taller');
      setSubSeccionTaller('pmt');
    } else if (clave === 'listado_taller_mh') {
      setSeccionActiva('listado_taller');
      setSubSeccionTaller('mh');
    } else if (clave === 'historial_trabajos') {
      setSeccionActiva('historial_trabajos');
      setSubSeccionTaller('historial');
    }
  }

  return (
    <div className="container-fluid py-3">
      <nav aria-label="breadcrumb">
        <ol className="breadcrumb ms-3">
          <li className="breadcrumb-item fw-semibold">Listados Material</li>
          <li className="breadcrumb-item active" aria-current="page">
            <div className="d-flex gap-3 flex-wrap">
              {Object.entries(breadcrumbMap).map(([clave, label]) => (
                <button
                  key={clave}
                  className={`btn btn-link p-0 m-0 ${(seccionActiva === 'registro' && clave === 'registro') ||
                      (seccionActiva === 'listado_taller' && `listado_taller_${subSeccionTaller}` === clave) ||
                      (seccionActiva === 'historial_trabajos' && clave === 'historial_trabajos') 
                      ? "fw-bold text-decoration-underline"
                      : ""
                    }`}
                  onClick={() => cambiarSeccion(clave)}
                >
                  {label}
                </button>
              ))}
            </div>
          </li>
        </ol>
      </nav>

      <div className="mt-4">
        {seccionActiva === 'registro' && !esTaller && (
          <RegistroListado
            estadoRegistro={estadoRegistro}
            setEstadoRegistro={setEstadoRegistro}
          />
        )}

        {seccionActiva === 'listado_taller' && (
          <ListadoTaller
            subSeccionTaller={subSeccionTaller}
            estadoTallerPMT={estadoTallerPMT}
            setEstadoTallerPMT={setEstadoTallerPMT}
          />
        )}

        {seccionActiva === 'historial_trabajos' && (
          <TrabajosCompletados />
        )}

      </div>
    </div>
  );
};

export default ListadoMaterial;