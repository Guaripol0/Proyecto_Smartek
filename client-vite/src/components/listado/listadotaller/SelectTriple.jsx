import Select from "react-select";

const SelectTriple = ({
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
  conjuntos,
  opcionesConjunto,
  onChangeConjunto,
  area,
  opcionesArea,
  onChangeArea,
  ocultarEliminar = false
}) => {
  const customStyles = {
    control: (base) => ({
      ...base,
      minHeight: '32px',
      height: '32px',
      fontSize: '0.9rem',
    }),
    valueContainer: (base) => ({
      ...base,
      height: '32px',
      padding: '0 6px',
    }),
    indicatorsContainer: (base) => ({
      ...base,
      height: '32px',
    }),
    input: (base) => ({
      ...base,
      margin: 0,
      padding: 0,
    }),
    container: (base) => ({
      ...base,
      width: '100%',
    }),
    menuPortal: (base) => ({
      ...base,
      zIndex: 9999,
    })
  };

  return (
    <div className="row g-2 align-items-center mb-2 ms-1 me-1">
      <div className="col-12 col-sm-6 col-md-4 col-lg-3">
        <Select
          placeholder="Seleccionar OT"
          options={opcionesOt}
          value={ot}
          onChange={(sel) => onChangeOt(index, sel)}
          styles={customStyles}
          menuPortalTarget={document.body}
        />
      </div>

      <div className="col-12 col-sm-6 col-md-4 col-lg-4">
        <Select
          placeholder="Seleccionar Equipo"
          isDisabled={!ot}
          options={opcionesEquipo}
          value={equipo}
          onChange={(sel) => onChangeEquipo(index, sel)}
          styles={customStyles}
          menuPortalTarget={document.body}
        />
      </div>

      <div className="col-12 col-sm-6 col-md-4 col-lg-3">
        <Select
          placeholder="Seleccionar Conjunto"
          isDisabled={!equipo}
          options={opcionesConjunto}
          value={conjuntos}
          onChange={(sel) => onChangeConjunto(index, sel)}
          styles={customStyles}
          menuPortalTarget={document.body}
        />
      </div>

      {Array.isArray(opcionesArea) && opcionesArea.length > 0 && (
        <div className="col-12 col-sm-6 col-md-4 col-lg-2">
          <Select
            placeholder="Seleccionar Área"
            options={opcionesArea}
            isDisabled={!equipo}
            value={area}
            onChange={(sel) => onChangeArea?.(index, sel)}
            styles={customStyles}
            menuPortalTarget={document.body}
          />
        </div>
      )}

      {!ocultarEliminar && (
        <div className="col-12 col-sm-6 col-md-auto d-flex justify-content-sm-end">
          {mostrarAgregar ? (
            <button
              className="btn btn-outline-primary btn-sm w-100 w-md-auto"
              onClick={onAgregar}
              style={{ height: 32, whiteSpace: 'nowrap' }}   // ⬅️ misma altura que los selects
            >
              + Agregar
            </button>
          ) : (
            <button
              className="btn btn-outline-danger btn-sm w-100 w-md-auto"
              onClick={() => onEliminar(index)}
              style={{ height: 32, whiteSpace: 'nowrap' }}
            >
              ×
            </button>
          )}
        </div>)}
    </div>
  );
};


export default SelectTriple;
