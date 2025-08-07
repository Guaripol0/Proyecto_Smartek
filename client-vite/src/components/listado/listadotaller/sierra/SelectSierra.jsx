import Select from "react-select";

const SelectSierra = ({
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
  onChangeConjunto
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
  };

  return (
    <div
      className="d-flex gap-2 align-items-center mb-2 flex-nowrap"
      style={{ width: '100%' }}
    >
      <div style={{ flex: '0 0 25%', marginLeft: '8px' }}>
        <Select
          placeholder="Seleccionar OT"
          options={opcionesOt}
          value={ot}
          onChange={(selected) => onChangeOt(index, selected)}
          styles={customStyles}
        />
      </div>

      <div style={{ flex: '0 0 33%' }}>
        <Select
          placeholder="Seleccionar Equipo"
          isDisabled={!ot}
          options={opcionesEquipo}
          value={equipo}
          onChange={(selected) => onChangeEquipo(index, selected)}
          styles={customStyles}
        />
      </div>

      <div style={{ flex: '0 0 30%' }}>
        <Select
          placeholder="Seleccionar Conjunto"
          isDisabled={!equipo}
          options={opcionesConjunto} 
          value={conjuntos}
          onChange={(selected) => onChangeConjunto(index, selected)}
          styles={customStyles}
        />
      </div>

      <div style={{ marginRight: '8px' }}>
        {mostrarAgregar ? (
          <button
            className="btn btn-outline-primary btn-sm"
            onClick={onAgregar}
          >
            + Agregar
          </button>
        ) : (
          <button
            className="btn btn-outline-danger btn-sm"
            onClick={() => onEliminar(index)}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
};

export default SelectSierra;
