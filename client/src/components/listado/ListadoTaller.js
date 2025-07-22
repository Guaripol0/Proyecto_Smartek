import React, { useState } from 'react';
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
  const [pmtData1, setPmtData1] = useState([]);
  const [pmtData2, setPmtData2] = useState([]);
  const [reverseSort1, setReverseSort1] = useState(false);  
  const [reverseSort2, setReverseSort2] = useState(false);  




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
                  pmtData={pmtData1} 
                  setPmtData={setPmtData1}
                  reverseSort={reverseSort1}
                  setReverseSort={setReverseSort1}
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
                  pmtData={pmtData2} 
                  setPmtData={setPmtData2}
                  reverseSort={reverseSort2}
                  setReverseSort={setReverseSort2}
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

