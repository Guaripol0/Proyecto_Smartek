import React from "react";

const AccionesListado = ({
  masivo, 
  registrar,
  registros,
  setMasivo,
  setRegistros,
  registroVacio,
  otSeleccionada,
  equipoSeleccionado,
  registrando = false,
}) => {

  const tieneData = (reg) => {
    if(!reg) return false;
    return Object.entries(reg).some(([key, val]) => {
      if (key ===  'id' || key === 'key') return false;
      if (val === null || val === undefined || val === '') return false;
      return true;
    });
  };

  const cambiarAMasivo = () => {
    const primerRegistro = registros [0];
    if (tieneData(primerRegistro)){
      setMasivo (true);
    } else {
      setRegistros([registroVacio]);
      setMasivo(true);
    }
  };
  return (
    <div className="card-footer text-muted">
      {masivo ? (
        <>
          <button 
            className="btn btn-success mt-2" 
            onClick={registrar} 
            disabled={!otSeleccionada || !equipoSeleccionado || registrando}
          >
            {registrando ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                Registrando...
              </>
            ): (
              `Registrar ${registros.length} registro${registros.length > 1 ? 's' : ''}`
            )}
          </button>
          <button
            className="btn btn-secondary mt-2 ms-2"
            onClick={() => {
              setRegistros([registroVacio]);
              setMasivo(false);
            }}
            disabled={registrando}
          >
            Cancelar
          </button>
          <button
            className="btn btn-outline-primary mt-2 ms-2"
            onClick={() => setRegistros(prev => [...prev, registroVacio])}
            disabled={!otSeleccionada || !equipoSeleccionado || registrando}
          >
            + Agregar fila
          </button>
        </>
      ) : (
        <>
          <button 
            className="btn btn-success m-2" 
            onClick={registrar} 
            disabled={!otSeleccionada || !equipoSeleccionado || registrando}
          >
            {registrando ?(
              <></>
            ):(
              'Registrar'
            )}
          </button>
          <button
            className="btn btn-secondary m-2"
            onClick={cambiarAMasivo}
            disabled={!otSeleccionada || !equipoSeleccionado || registrando}
          >
            Registrar Varios
          </button>
        </>
      )}
    </div>
  );
};
export default AccionesListado;