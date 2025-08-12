import React, { useState } from 'react';
import Sierra from "./listadotaller/sierra/Sierra";
import CNC from './listadotaller/cnc/CNC';
import '../../css/Tables.css';


const ListadoTaller = ({ subSeccionTaller, estadoTallerPMT, setEstadoTallerPMT }) => {

  const [pestanaActiva, setPestanaActiva] = useState('sierra1');


  const sierraState = estadoTallerPMT;

  const setEquiposPorOtCNC = (updater) => {
    setEstadoTallerPMT(prev => {
      const anterior = typeof updater === "function"
        ? updater(prev.CNC.equiposPorOt)
        : updater;
  
      return {
        ...prev,
        CNC: {
          ...prev.CNC,
          equiposPorOt: anterior
        }
      };
    });
  };
  
  const updateCampoCNC = (campo, valor) => {
    setEstadoTallerPMT(prev => ({
      ...prev,
      CNC: {
        ...prev.CNC,
        [campo]: valor
      }
    }));
  };


  const updateCampoSierra = (key, campo, valor) => {
    setEstadoTallerPMT(prev => ({
      ...prev,
      [key]: {
        ...prev[key],
        [campo]: valor
      }
    }));
  };


  const obtenerNombreLegible = (key) => {
    const numero = key.replace("sierra", "");
    return `Sierra ${numero}`;
  };

  return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header">
          <h5 className="card-title">Listado de Taller</h5>
        </div>
        <div className="card-body">
          {subSeccionTaller === 'pmt' && (
            <>
              <ul className="nav nav-tabs">
                {Object.keys(sierraState)
                  .filter(key => key.startsWith('sierra'))
                  .map(key => (
                    <li className="nav-item" key={key}>
                      <button
                        className={`nav-link ${pestanaActiva === key ? 'active' : ""}`}
                        onClick={() => setPestanaActiva(key)}
                      >
                        {obtenerNombreLegible(key)}
                      </button>
                    </li>
                  ))}
                <li className="nav-item">
                  <button
                    className={`nav-link ${pestanaActiva === 'CNC' ? 'active' : ""}`}
                    onClick={() => setPestanaActiva('CNC')}
                  >
                    CNC
                  </button>
                </li>
              </ul>

              {pestanaActiva !== "CNC" && (
                <Sierra
                  combinaciones={sierraState[pestanaActiva].combinaciones}
                  setCombinaciones={val => updateCampoSierra(pestanaActiva, "combinaciones", val)}
                  equiposPorOt={sierraState[pestanaActiva].equiposPorOt}
                  setEquiposPorOt={(updater) =>
                    setEstadoTallerPMT((prev) => {
                      const anterior = typeof updater === "function" ? updater(prev[pestanaActiva].equiposPorOt) : updater;
                      return {
                        ...prev,
                        [pestanaActiva]: {
                          ...prev[pestanaActiva],
                          equiposPorOt: anterior,
                        },
                      };
                    })
                  }
                  titulo={obtenerNombreLegible(pestanaActiva)}
                  trabajoDefinido={sierraState[pestanaActiva].trabajoDefinido}
                  setTrabajoDefinido={val => updateCampoSierra(pestanaActiva, "trabajoDefinido", val)}
                  pmtData={sierraState[pestanaActiva].pmtData}
                  setPmtData={val => updateCampoSierra(pestanaActiva, "pmtData", val)}
                  reverseCaracteristicas={sierraState[pestanaActiva].reverseCaracteristicas}
                  setReverseCaracteristicas={val => updateCampoSierra(pestanaActiva, "reverseCaracteristicas", val)}
                  campoOrdenSecundario={sierraState[pestanaActiva].campoOrdenSecundario}
                  setCampoOrdenSecundario={val => updateCampoSierra(pestanaActiva, "campoOrdenSecundario", val)}
                  reverseSecundario={sierraState[pestanaActiva].reverseSecundario}
                  setReverseSecundario={val => updateCampoSierra(pestanaActiva, "reverseSecundario", val)}
                  filtroConjunto={sierraState[pestanaActiva].filtroConjunto}
                  setFiltroConjunto={(val) => updateCampoSierra(pestanaActiva, "filtroConjunto", val)}
                  conjuntosDisponibles={sierraState[pestanaActiva].conjuntosDisponibles}
                  setConjuntosDisponibles={(val) => updateCampoSierra(pestanaActiva, "conjuntosDisponibles", val)}
                />
              )}
              {pestanaActiva === 'CNC' && (
                <CNC
                  combinaciones={sierraState.CNC.combinaciones}
                  setCombinaciones={val => updateCampoCNC("combinaciones", val)}
                  equiposPorOt={sierraState.CNC.equiposPorOt}
                  setEquiposPorOt={setEquiposPorOtCNC}
                  titulo="CNC"
                  trabajoDefinido={sierraState.CNC.trabajoDefinido}
                  setTrabajoDefinido={val => updateCampoCNC("trabajoDefinido", val)}
                  pmtData={sierraState.CNC.pmtData}
                  setPmtData={val => updateCampoCNC("pmtData", val)}
                  reverseCaracteristicas={sierraState.CNC.reverseCaracteristicas}
                  setReverseCaracteristicas={val => updateCampoCNC("reverseCaracteristicas", val)}
                  campoOrdenSecundario={sierraState.CNC.campoOrdenSecundario}
                  setCampoOrdenSecundario={val => updateCampoCNC("campoOrdenSecundario", val)}
                  reverseSecundario={sierraState.CNC.reverseSecundario}
                  setReverseSecundario={val => updateCampoCNC("reverseSecundario", val)}
                  filtroConjunto={sierraState.CNC.filtroConjunto}
                  setFiltroConjunto={(val) => updateCampoCNC("filtroConjunto", val)}
                  conjuntosDisponibles={sierraState.CNC.conjuntosDisponibles}
                  setConjuntosDisponibles={(val) => updateCampoCNC("conjuntosDisponibles", val)}
                />
              )}


            </>
          )}

          {subSeccionTaller === 'mh' && (
            <div>
              <h6 className="mb-3">Listado M&H</h6>
              <p>Contenido M&H...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ListadoTaller;
