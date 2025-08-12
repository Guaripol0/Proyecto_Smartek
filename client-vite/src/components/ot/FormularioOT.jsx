import React, { useEffect, useRef } from "react";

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
  registroVacio,
  setMasivo
}) => {

  const inputRefs = useRef([]);
  const campos = ["ot", "nombre", "cliente", "fecha_inicio", "fecha_fin"];
  const lastFocused = useRef({ index: 0, campo: "ot" });

  useEffect(() => {
    if (masivo) {
      setTimeout(() => {
        const { campo } = lastFocused.current;
        const ref = inputRefs.current.find(
          (r) =>
            r?.dataset?.campo === campo &&
            parseInt(r?.dataset?.index) === registros.length - 1
        );
        if (ref) ref.focus();
      }, 0);
    }
  }, [masivo, registros.length]);

  const handleArrowNavigation = (e, index, campo) => {
    const campos = ["ot", "nombre", "cliente", "fecha_inicio", "fecha_fin"];
    const campoIndex = campos.indexOf(campo);

    let targetIndex = index;
    let targetCampoIndex = campoIndex;

    switch (e.key) {
      case "ArrowUp":
        targetIndex = Math.max(0, index - 1);
        break;
      case "ArrowDown":
        targetIndex = Math.min(registros.length - 1, index + 1);
        break;
      case "ArrowLeft":
        targetCampoIndex = Math.max(0, campoIndex - 1);
        break;
      case "ArrowRight":
        targetCampoIndex = Math.min(campos.length - 1, campoIndex + 1);
        break;
      default:
        return;
    }

    const ref = inputRefs.current.find(
      (r) =>
        parseInt(r.dataset.index) === targetIndex &&
        r.dataset.campo === campos[targetCampoIndex]
    );

    if (ref) {
      e.preventDefault();
      ref.focus();
    }
  };


  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!masivo) {
        setMasivo(true);
        setRegistros((prev) => [...prev, registroVacio]);
      } else {
        setRegistros((prev) => [...prev, registroVacio]);
      }
    }
  };


  return (
    <>
      {masivo ? (
        <div>
          <div className="col-12">
            <span className="input-group-text w-100 text-start">Crear OT</span>
          </div>
          {registros.map((registro, index) => (
            <div className="row g-2 align-items-center mt-1" key={index}>
              {["ot", "nombre", "cliente", "fecha_inicio", "fecha_fin"].map((campo) => (
                <div key={campo} className="col-12 col-sm-6 col-md-4 col-lg-2">
                  <input
                    type={campo.startsWith("fecha") ? "date" : "text"}
                    className="form-control form-control-sm"
                    placeholder={placeholders[campo]}
                    value={registro[campo] ?? ""}
                    onChange={(e) => actualizarCampo(index, campo, e.target.value)}
                    onPaste={campo === "ot" ? (e) => handlePasteEnCampo(e, index) : undefined}
                    onKeyDown={(e) => {
                      lastFocused.current = { index, campo };
                      handleArrowNavigation(e, index, campo);
                      handleKeyDown(e, index, campo);
                    }}
                    ref={(el) => {
                      if (el) {
                        el.dataset.index = index;
                        el.dataset.campo = campo;
                      }
                      inputRefs.current = inputRefs.current.filter((r) => r !== null); // limpia anteriores
                      inputRefs.current.push(el);
                    }}
                  />
                </div>
              ))}
              <div className="col-12 col-sm-auto d-flex justify-content-start justify-content-lg-end align-items-center">
                <button
                  className="btn btn-outline-danger btn-sm btn-full-xs"
                  onClick={() => setRegistros((prev) => prev.filter((_, i) => i !== index))}
                  disabled={registros.length === 1}
                >
                  X
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="row g-2">
          <div className="col-12">
            <span className="input-group-text">Crear OT</span>
          </div>
          {campos.map((campo, i) => (
            <div key={campo} className="col-12 col-sm-6 col-md-4 col-lg-2">
              <input
                name={campo}
                id={`input-${campo}`}
                ref={(el) => {
                  if (el) {
                    inputRefs.current[campo] = el;
                  }
                }}
                type={campo.startsWith("fecha") ? "date" : "text"}
                className="form-control form-control-sm"
                placeholder={placeholders[campo]}
                value={registros[0][campo]}
                onChange={(e) => actualizarCampo(0, campo, e.target.value)}
                onPaste={campo === "ot" ? (e) => handlePasteEnCampo(e, 0) : undefined}
                onKeyDown={(e) => {
                  lastFocused.current = { index: 0, campo };
                  if (e.key === "ArrowRight") {
                    e.preventDefault();
                    const next = campos[i + 1];
                    if (next && inputRefs.current[next]) inputRefs.current[next].focus();
                  } else if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    const prev = campos[i - 1];
                    if (prev && inputRefs.current[prev]) inputRefs.current[prev].focus();
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    lastFocused.current = { index: 0, campo };
                    setMasivo(true);
                    setTimeout(() => {
                      setRegistros((prev) => [...prev, registroVacio]);
                    }, 0);
                  }
                }}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
};

export default FormularioOT;
