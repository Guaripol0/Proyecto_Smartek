import Select from "react-select";

const SelectCNC = ({
  index, ot, equipo, opcionesOt, opcionesEquipo,
  onChangeOt, onChangeEquipo, onEliminar,
  mostrarAgregar = false, onAgregar,
  conjuntos, opcionesConjunto, onChangeConjunto
}) => {
  const customStyles = {
    control: (b) => ({ ...b, minHeight: 32, height: 32, fontSize: '0.9rem' }),
    valueContainer: (b) => ({ ...b, height: 32, padding: '0 6px' }),
    indicatorsContainer: (b) => ({ ...b, height: 32 }),
    input: (b) => ({ ...b, margin: 0, padding: 0 }),
    container: (b) => ({ ...b, width: '100%' }),
    menuPortal: (b) => ({ ...b, zIndex: 9999 }),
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

      <div className="col-12 col-sm-6 col-md-auto d-flex justify-content-sm-end">
        {mostrarAgregar ? (
          <button
            className="btn btn-outline-primary btn-sm w-100 w-md-auto"
            onClick={onAgregar}
            style={{ height: 32, whiteSpace: 'nowrap' }}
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
      </div>
    </div>
  );
};

export default SelectCNC;
