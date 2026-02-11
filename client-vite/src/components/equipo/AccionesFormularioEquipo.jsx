import React from "react";

const AccionesFormularioEquipo = ({
  masivo,
  registrar,
  registros,
  setMasivo,
  setRegistros,
  registroVacio
}) => (
  <div className="card-footer text-muted">
    {masivo ? (
      <>
        <button className="btn btn-success mt-2" onClick={registrar}>
          Registrar {registros.length} equipo{registros.length > 1 ? 's' : ''}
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
        >
          + Agregar fila
        </button>
      </>
    ) : (
      <>
        <button className="btn btn-success m-2" onClick={registrar}>
          Registrar
        </button>
        <button
          className="btn btn-secondary m-2"
          onClick={() => {
            setRegistros([registroVacio]);
            setMasivo(true);
          }}
        >
          Registrar Varios
        </button>
      </>
    )}
  </div>
);

export default AccionesFormularioEquipo;