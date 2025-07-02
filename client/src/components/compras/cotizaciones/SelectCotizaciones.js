// src/components/FilaCotizacion.jsx
import Select from "react-select";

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
    <div className="d-flex gap-2 align-items-center mb-2">
      <Select
        placeholder="Seleccionar OT"
        options={opcionesOt}
        value={ot}
        onChange={(selected) => onChangeOt(index, selected)}
        styles={customStyles}
        className="w-25"
      />

      <Select
        placeholder="Seleccionar Equipo"
        isDisabled={!ot}
        options={opcionesEquipo}
        value={equipo}
        onChange={(selected) => onChangeEquipo(index, selected)}
        styles={customStyles}
        className="w-50"
      />

      {mostrarAgregar ? (
        <button className="btn btn-outline-primary btn-sm" onClick={onAgregar}>
          + Agregar
        </button>
      ) : (
        <button className="btn btn-outline-danger btn-sm" onClick={() => onEliminar(index)}>
          ×
        </button>
      )}
    </div>
  );
};

export default SelectCotizaciones;
