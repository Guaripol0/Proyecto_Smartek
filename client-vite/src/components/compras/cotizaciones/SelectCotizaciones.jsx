const SelectCotizaciones = ({
  index,
  ot,
  equipo,
  opcionesOt,
  opcionesEquipo,
  onChangeOt,
  onChangeEquipo,
  onEliminar,
  mostrarAgregar = false,
  onAgregar,
}) => {
  const getOtLabel = () => {
    if (!ot) return 'Seleccione una OT';
    return ot.label || `OT ${ot.value}`;
  };

  const getEquipoLabel = () => {
    if (!equipo) return 'Seleccione un Equipo';
    return equipo.label || `Equipo ${equipo.value}`;
  };

  return (
    <div className="row g-3 align-items-end mb-3 justify-content-center">
      <div className="col-auto" style={{ width: '280px' }}>
        <label className="form-label fw-semibold">Orden de Trabajo</label>
        <div className="dropdown">
          <button
            className="btn btn-outline-secondary dropdown-toggle w-100 text-start"
            type="button"
            data-bs-toggle="dropdown"
          >
            {getOtLabel()}
          </button>
          <ul className="dropdown-menu w-100" style={{ maxHeight: '250px', overflowY: 'auto' }}>
            {opcionesOt && opcionesOt.length > 0 ? (
              [...opcionesOt].sort((a, b) => {
                const numA = parseInt(String(a.label).replace(/\D/g, '')) || 0;
                const numB = parseInt(String(b.label).replace(/\D/g, '')) || 0;
                return numA - numB;
              }).map((opcion) => (
                <li key={opcion.value}>
                  <button
                    className={`dropdown-item ${ot?.value === opcion.value ? 'active' : ''}`}
                    onClick={() => onChangeOt(index, opcion)}
                  >
                    {opcion.label}
                  </button>
                </li>
              ))
            ) : (
              <li><span className="dropdown-item text-muted">Sin opciones</span></li>
            )}
          </ul>
        </div>
      </div>

      <div className="col-auto" style={{ width: '350px' }}>
        <label className="form-label fw-semibold">Equipo</label>
        <div className="dropdown">
          <button
            className="btn btn-outline-secondary dropdown-toggle w-100 text-start"
            type="button"
            data-bs-toggle="dropdown"
            disabled={!ot}
          >
            {getEquipoLabel()}
          </button>
          <ul className="dropdown-menu w-100" style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {opcionesEquipo && opcionesEquipo.length > 0 ? (
              [...opcionesEquipo].sort((a, b) => {
                const numA = parseInt(String(a.label).split(' ')[0].replace(/\D/g, '')) || 0;
                const numB = parseInt(String(b.label).split(' ')[0].replace(/\D/g, '')) || 0;
                return numA - numB;
              }).map((opcion) => (
                <li key={opcion.value}>
                  <button
                    className={`dropdown-item ${equipo?.value === opcion.value ? 'active' : ''}`}
                    onClick={() => onChangeEquipo(index, opcion)}
                  >
                    {opcion.label}
                  </button>
                </li>
              ))
            ) : (
              <li><span className="dropdown-item text-muted">Sin opciones</span></li>
            )}
          </ul>
        </div>
      </div>

      <div className="col-auto d-flex gap-2">
        {mostrarAgregar ? (
          <button
            className="btn btn-outline-secondary"
            onClick={onAgregar}
            title="Agregar otra OT"
          >
            <i className="bi bi-plus-lg"></i>
          </button>
        ) : (
          <button
            className="btn btn-outline-danger"
            onClick={() => onEliminar(index)}
            title="Eliminar fila"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
};

export default SelectCotizaciones;