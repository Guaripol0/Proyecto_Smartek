import React, { useState } from 'react';
import axios from 'axios';
import Sierra from "./listadotaller/sierra/Sierra";

const ListadoTaller = ({ subSeccionTaller }) => {
  const [pestanaActiva, setPestanaActiva] = useState('sierra1');
  //estados independientes para cada sección de la sierra
  const [combinacionesSierra1, setCombinacionesSierra1] = useState([{ ot: null, equipo: null }]);
  const [equiposSierra1, setEquiposSierra1] = useState({});
  const [trabajoDefinido1, setTrabajoDefinido1] = useState(false);
  const [combinacionesSierra2, setCombinacionesSierra2] = useState([{ ot: null, equipo: null }]);
  const [equiposSierra2, setEquiposSierra2] = useState({});
  const [trabajoDefinido2, setTrabajoDefinido2] = useState(false);
  const combinaciones = pestanaActiva === 'sierra1' ? combinacionesSierra1 : combinacionesSierra2;


  const [pmtDataGlobal, setPmtDataGlobal] = useState([]);

  const obtenerPMTData = async () => {
    try {
      const todasLasPeticiones = combinaciones
        .filter(combo => combo.ot && combo.equipo)
        .map(combo =>
          axios.get(`http://localhost:3001/listado/pmt/${combo.equipo.value}/paged?page=1&limit=100`)
            .then(res => ({
              datos: res.data.data,
              otNombre: combo.ot.label
            }))
        );

      const respuestas = await Promise.all(todasLasPeticiones);
      const datosConsolidados = respuestas.flatMap(({ datos, otNombre }) =>
        datos
          .filter(pmt => pmt.material === 'F' || pmt.material === 'M')
          .map(pmt => ({ ...pmt, otNombre }))
      );
      setPmtDataGlobal(datosConsolidados);
    } catch (error) {
      console.error("Error al obtener datos PMT:", error);
    }
  };
  const actualizarLista = async (combinaciones) => {
    await obtenerPMTData(combinaciones);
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
                <li className="nav-item">
                  <button
                    className={`nav-link ${pestanaActiva === 'sierra1' ? 'active' : ""}`}
                    onClick={() => setPestanaActiva('sierra1')}
                  >
                    Sierra 1
                  </button>
                </li>
                <li className="nav-item">
                  <button
                    className={`nav-link ${pestanaActiva === 'sierra2' ? 'active' : ""}`}
                    onClick={() => setPestanaActiva('sierra2')}
                  >
                    Sierra 2
                  </button>
                </li>
                <li className="nav-item">
                  <button
                    className={`nav-link ${pestanaActiva === 'cnc' ? 'active' : ""}`}
                    onClick={() => setPestanaActiva('cnc')}
                  >
                    CNC
                  </button>
                </li>
              </ul>

              {pestanaActiva === 'sierra1' && (
                <Sierra
                  combinaciones={combinacionesSierra1}
                  setCombinaciones={setCombinacionesSierra1}
                  equiposPorOt={equiposSierra1}
                  setEquiposPorOt={setEquiposSierra1}
                  titulo="Sierra 1"
                  trabajoDefinido={trabajoDefinido1}
                  setTrabajoDefinido={setTrabajoDefinido1}
                  pmtData={pmtDataGlobal} 
                  setPmtData={setPmtDataGlobal}
                  actualizarLista={() => actualizarLista(combinacionesSierra1)}
                />
              )}
              {pestanaActiva === 'sierra2' && (
                <Sierra
                  combinaciones={combinacionesSierra2}
                  setCombinaciones={setCombinacionesSierra2}
                  equiposPorOt={equiposSierra2}
                  setEquiposPorOt={setEquiposSierra2}
                  titulo="Sierra 2"
                  trabajoDefinido={trabajoDefinido2}
                  setTrabajoDefinido={setTrabajoDefinido2}
                  pmtData={pmtDataGlobal} 
                  setPmtData={setPmtDataGlobal}
                  actualizarLista={() => actualizarLista(combinacionesSierra2)}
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

