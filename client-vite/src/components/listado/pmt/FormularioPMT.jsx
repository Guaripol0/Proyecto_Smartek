import React, { useRef, useEffect } from "react";
import { handlePasteEnCampo } from './FuncionesPMT';

const placeholders = {
  marca: "Marca",
  conjunto: "Conjunto",
  plano: "Plano",
  material: "Material",
  proceso: "Proceso",
  caracteristicas: "Características",
  largo: "Largo",
  requerido: "Requerido",
  comentario: "Comentario",   
  peso: "Peso",       
};
const FormularioPMT = ({
  registros,
  masivo,
  actualizarCampo,
  setRegistros,
  registroVacio,
  setMasivo
}) => {
  const inputRefs = useRef([]);
  const campos = Object.keys(placeholders);
  const lastFocused = useRef({ index: 0, campo: "marca" });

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
      ref.focus();
      lastFocused.current = { index: targetIndex, campo: campos[targetCampoIndex] };
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      setRegistros((prev) => [...prev, registroVacio]);
    }
  };

  if (!Array.isArray(registros) || registros.length === 0 || typeof registros[0] !== 'object') {
    return null;
  }

  return (
    <>
      {masivo ? (
        <div>
          {registros.map((registro, index) => (
            <div className="row g-2 align-items-center mt-1" key={index}>
              {campos.map((campo) => (
                <div key={`${campo}-${index}`} className="col-12 col-sm-6 col-md-4 col-lg-2">
                  <input
                    name={`${campo}-${index}`}
                    id={`input-${campo}-${index}`}
                    className="form-control form-control-sm"
                    placeholder={placeholders[campo]}
                    value={registro[campo] ?? ""}
                    onChange={(e) => actualizarCampo(index, campo, e.target.value, setRegistros)}
                    onPaste={campo === "marca" ? (e) => handlePasteEnCampo(e, index, setMasivo, setRegistros, registroVacio) : undefined}
                    onKeyDown={(e) => {
                      lastFocused.current = { index, campo };
                      handleArrowNavigation(e, index, campo);
                      handleKeyDown(e);
                    }}
                    ref={(el) => {
                      if (el) {
                        el.dataset.index = index;
                        el.dataset.campo = campo;
                        inputRefs.current = inputRefs.current.filter(
                          (r) =>
                            r &&
                            !(
                              r.dataset.index === String(index) &&
                              r.dataset.campo === campo
                            )
                        );
                        inputRefs.current.push(el);
                      }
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
        <div className="row g-2 mt-1">
          {campos.map((campo, i) => (
            <div key={campo} className="col-12 col-sm-4 col-md-4 col-lg-2">
              <input
                ref={(el) => {
                  if (el) inputRefs.current[campo] = el;
                }}
                name={campo}
                id={`input-${campo}`}
                type="text"
                className="form-control form-control-sm"
                placeholder={placeholders[campo]}
                value={registros[0][campo] ?? ""}
                onChange={(e) => actualizarCampo(0, campo, e.target.value, setRegistros)}
                onPaste={campo === "marca" ? (e) => handlePasteEnCampo(e, 0, setMasivo, setRegistros, registroVacio) : undefined}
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

export default FormularioPMT;
