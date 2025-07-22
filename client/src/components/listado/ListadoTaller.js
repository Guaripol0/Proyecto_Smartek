import React, { useState } from 'react';
import Sierra from './listadotaller/sierra/Sierra';

const ListadoTaller = ({ subSeccionTaller }) => {
  const [pestanaActiva, setPestanaActiva] = useState('sierra1');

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

              {pestanaActiva === 'sierra1' && <Sierra />}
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

