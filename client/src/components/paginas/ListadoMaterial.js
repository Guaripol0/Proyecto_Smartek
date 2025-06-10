import React, { useState, useEffect } from 'react'
import axios from 'axios'
import 'bootstrap/dist/css/bootstrap.min.css'
import Swal from 'sweetalert2'
import { useParams } from 'react-router-dom'
import FormularioListadoComponentes from '../listado/FormularioListadoComponentes'

const ListadoMaterial = () => {
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [otSeleccionada, setOtSeleccionada] = useState(null);
  const [equiposDisponibles, setEquiposDisponibles] = useState([]);
  const [equipoSeleccionado, setEquipoSeleccionado] = useState(null);
  const [equipoInicialAsignado, setEquipoInicialAsignado] = useState(false);
  const [pestanaActiva, setPestanaActiva] = useState("componentes");


  const { id_ot, id_equipo } = useParams();

  useEffect(() => {
    axios.get("http://localhost:3001/ot/activas")
      .then(res => {
        setOtsDisponibles(res.data);
        const ot = res.data.find(o => o.id_ot === parseInt(id_ot));
        if (ot) setOtSeleccionada(ot);
      })
      .catch(err => console.error("Error al cargar OTs", err));
  }, [id_ot]);

  useEffect(() => {
    if (otSeleccionada) {
      axios.get(`http://localhost:3001/equipo/ot/${otSeleccionada.id_ot}`)
        .then(res => {
          setEquiposDisponibles(res.data);
          if (!equipoInicialAsignado && id_equipo) {
            const equipo = res.data.find(e => e.id_equipo === parseInt(id_equipo));
            if (equipo) {
              setEquipoSeleccionado(equipo);
              setEquipoInicialAsignado(true);
            }
          }
        })
        .catch(err => console.error("Error al cargar equipos", err));
    } else {
      setEquiposDisponibles([]);
      setEquipoSeleccionado(null);
    }
  }, [otSeleccionada, id_equipo, equipoInicialAsignado]);




  return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header">
          <h5 className="card-title">Listado de Materiales</h5>
        </div>
        <div className="card-body">
          <div className="text-start border-bottom pb-2 mb-3">
            <h5 className="text-center">Registro de Listado de Materiales</h5>
          </div>
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap">
            <div className="d-flex gap-2">
              <div className="dropdown">
                <button
                  className="btn btn-secondary dropdown-toggle"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                >
                  {otSeleccionada ? `OT: ${otSeleccionada.ot}` : 'OTs'}
                </button>
                <ul className="dropdown-menu">
                  {otsDisponibles.map((ot) => (
                    <li key={ot.id_ot}>
                      <button className="dropdown-item" onClick={() => { setOtSeleccionada(ot); setEquipoSeleccionado(null) }}>
                        OT {ot.ot}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="dropdown">
                <button
                  className="btn btn-secondary dropdown-toggle"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                  disabled={!otSeleccionada}
                >
                  {equipoSeleccionado
                    ? `Equipo: ${equipoSeleccionado.nro_equipo}`
                    : 'Equipos'}
                </button>
                <ul className="dropdown-menu">
                  {equiposDisponibles.map((equipo) => (
                    <li key={equipo.id_equipo}>
                      <button
                        className="dropdown-item"
                        onClick={() => setEquipoSeleccionado(equipo)}
                      >
                        {equipo.nro_equipo} - {equipo.nombre_equipo}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <ul className="nav nav-tabs">
            <li className="nav-item">
              <button
                className={`nav-link ${pestanaActiva === "componentes" ? "active" : ""}`}
                onClick={() => setPestanaActiva("componentes")}
              >
                Componentes
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${pestanaActiva === "pmt" ? "active" : ""}`}
                onClick={() => setPestanaActiva("pmt")}
              >
                PMT
              </button>
            </li>
          </ul>
          {pestanaActiva === "componentes" && (
            <FormularioListadoComponentes
              otSeleccionada={otSeleccionada}
              equipoSeleccionado={equipoSeleccionado}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default ListadoMaterial