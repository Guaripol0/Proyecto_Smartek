import React from "react";

const AccionesListado = ({
  masivo, 
  registrar,
  registros,
  setMasivo,
  setRegistros,
  registroVacio,
  otSeleccionada,
  equipoSeleccionado
}) => (
  <div className="card-footer text-muted">
    {masivo ? (
      <>
        <button 
          className="btn btn-success mt-2" 
          onClick={registrar} 
          disabled={!otSeleccionada || !equipoSeleccionado}
        >
          Registrar {registros.length} registro{registros.length > 1 ? 's' : ''}
        </button>
        <button
          className="btn btn-secondary mt-2 ms-2"
          onClick={() => {
            setRegistros([registroVacio]);
            setMasivo(false);
          }}
        >
          Cancelar
        </button>
        <button
          className="btn btn-outline-primary mt-2 ms-2"
          onClick={() => setRegistros(prev => [...prev, registroVacio])}
          disabled={!otSeleccionada || !equipoSeleccionado}
        >
          + Agregar fila
        </button>
      </>
    ) : (
      <>
        <button 
          className="btn btn-success m-2" 
          onClick={registrar} 
          disabled={!otSeleccionada || !equipoSeleccionado}
        >
          Registrar
        </button>
        <button
          className="btn btn-secondary m-2"
          onClick={() => {
            setRegistros([registroVacio]);
            setMasivo(true);
          }}
          disabled={!otSeleccionada || !equipoSeleccionado}
        >
          Registrar Varios
        </button>
      </>
    )}
  </div>
);

export default AccionesListado;