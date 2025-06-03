import React from "react";

const placeholders = {
    ot: "Nro OT",
    nombre: "Nombre",
    cliente: "Cliente",
    fecha_inicio: "Fecha inicio",
    fecha_fin: "Fecha fin",
    presupuesto: "Presupuesto"
  };

const FormularioOT = ({
  registros,
  masivo,
  actualizarCampo,
  handlePasteEnCampo,
  setRegistros,
  registroVacio
}) => (
  <>
    {masivo ? (
      <div>
        {registros.map((registro, index) => (
          <div className="input-group mb-2" key={index}>
            <span className="input-group-text">Crear OT</span>
            <input
              className="form-control"
              placeholder="Nro OT"
              value={registro.ot}
              onChange={(e) => actualizarCampo(index, "ot", e.target.value)}
              onPaste={(e) => handlePasteEnCampo(e, index)}
            />
            <input
              className="form-control"
              placeholder="Nombre"
              value={registro.nombre}
              onChange={(e) => actualizarCampo(index, "nombre", e.target.value)}
            />
            <input
              className="form-control"
              placeholder="Cliente"
              value={registro.cliente}
              onChange={(e) => actualizarCampo(index, "cliente", e.target.value)}
            />
            <input
              className="form-control"
              placeholder="Fecha inicio"
              value={registro.fecha_inicio}
              onChange={(e) => actualizarCampo(index, "fecha_inicio", e.target.value)}
            />
            <input
              className="form-control"
              placeholder="Fecha fin"
              value={registro.fecha_fin}
              onChange={(e) => actualizarCampo(index, "fecha_fin", e.target.value)}
            />
            <input
              className="form-control"
              placeholder="Presupuesto"
              value={registro.presupuesto}
              onChange={(e) => actualizarCampo(index, "presupuesto", e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && index === registros.length - 1) {
                  e.preventDefault();
                  setRegistros((prev) => [...prev, registroVacio]);
                }
              }}
            />
            <button
              className="btn btn-outline-danger"
              onClick={() => setRegistros((prev) => prev.filter((_, i) => i !== index))}
              disabled={registros.length === 1}
            >
              X
            </button>
          </div>
        ))}
      </div>
    ) : (
      <div className="input-group">
        <span className="input-group-text">Crear OT</span>
        {["ot", "nombre", "cliente", "fecha_inicio", "fecha_fin", "presupuesto"].map((campo) => (
          <input
            key={campo}
            type="text"
            className="form-control"
            placeholder={placeholders[campo]}
            value={registros[0][campo]}
            onChange={(e) => actualizarCampo(0, campo, e.target.value)}
            onPaste={campo === "ot" ? (e) => handlePasteEnCampo(e, 0) : undefined}
            onKeyDown={
              campo === "presupuesto"
                ? (e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setRegistros((prev) => [prev[0], registroVacio]);
                    }
                  }
                : undefined
            }
          />
        ))}
      </div>
    )}
  </>
);

export default FormularioOT;
