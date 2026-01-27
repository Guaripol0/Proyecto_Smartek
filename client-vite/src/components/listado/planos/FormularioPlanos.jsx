import React, { useRef, useEffect } from "react";
import { handlePasteEnCampo } from './FuncionesPlanos';

const AREAS_VALIDAS = ["PMT", "M&H", "EST", "INT", "ISO", "MONTAJE"];

const camposConfig = [
  { key: 'plano', label: 'Plano', flex: 1.5 },
  { key: 'area', label: 'Área', flex: 1, isSelect: true },
  { key: 'componente', label: 'Componente', flex: 1.5 },
  { key: 'conjunto', label: 'Conjunto', flex: 1 },
  { key: 'descripcion', label: 'Descripción', flex: 2 }
];

const FormularioPlanos = ({
  registros,
  masivo,
  actualizarCampo,
  setRegistros,
  registroVacio,
  setMasivo
}) => {
  const campos = camposConfig.map(c => c.key);
  const inputRefs = useRef([]);
  const lastFocused = useRef({ index: 0, campo: "plano" });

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
        if (e.target.selectionStart === 0 || e.target.tagName === 'SELECT') {
          targetCampoIndex = Math.max(0, campoIndex - 1);
        } else return;
        break;
      case "ArrowRight":
        if (e.target.selectionStart === e.target.value?.length || e.target.tagName === 'SELECT') {
          targetCampoIndex = Math.min(campos.length - 1, campoIndex + 1);
        } else return;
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
      lastFocused.current = { index: targetIndex, campo: campos[targetCampoIndex] };
    }
  };

  const handleKeyDown = (e, index, campo) => {
    lastFocused.current = { index, campo };
    handleArrowNavigation(e, index, campo);
    
    if (e.key === "Enter") {
      e.preventDefault();
      if (!masivo) setMasivo(true);
      setRegistros((prev) => [...prev, registroVacio]);
    }
  };

  if (!Array.isArray(registros) || registros.length === 0 || typeof registros[0] !== "object") {
    return null;
  }

  return (
    <div className="formulario-compacto mt-2">
      {/* Header con labels */}
      <div className="d-flex gap-1 mb-1 align-items-end" style={{ paddingRight: masivo ? '32px' : '0' }}>
        {camposConfig.map(({ key, label, flex }) => (
          <div key={`header-${key}`} style={{ flex: flex, minWidth: 0 }}>
            <small className="text-muted fw-semibold" style={{ fontSize: '0.7rem', whiteSpace: 'nowrap' }}>
              {label}
            </small>
          </div>
        ))}
      </div>

      {/* Filas de inputs */}
      {registros.map((registro, index) => (
        <div className="d-flex gap-1 align-items-center mb-1" key={index}>
          {camposConfig.map(({ key, flex, isSelect }) => (
            <div key={`${key}-${index}`} style={{ flex: flex, minWidth: 0 }}>
              {isSelect ? (
                <select
                  name={`${key}-${index}`}
                  id={`input-${key}-${index}`}
                  className="form-select form-select-sm"
                  style={{ padding: '4px 6px', fontSize: '0.85rem', height: '30px' }}
                  value={registro[key]?.toUpperCase() ?? ""}
                  onChange={(e) => actualizarCampo(index, key, e.target.value, setRegistros)}
                  onKeyDown={(e) => handleKeyDown(e, index, key)}
                  ref={(el) => {
                    if (el) {
                      el.dataset.index = index;
                      el.dataset.campo = key;
                      inputRefs.current = inputRefs.current.filter(
                        (r) => r && !(r.dataset.index === String(index) && r.dataset.campo === key)
                      );
                      inputRefs.current.push(el);
                    }
                  }}
                >
                  <option value="">Área</option>
                  {AREAS_VALIDAS.map(a => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              ) : (
                <input
                  name={`${key}-${index}`}
                  id={`input-${key}-${index}`}
                  type="text"
                  className="form-control form-control-sm"
                  style={{ padding: '4px 6px', fontSize: '0.85rem', height: '30px' }}
                  value={registro[key] ?? ""}
                  onChange={(e) => actualizarCampo(index, key, e.target.value, setRegistros)}
                  onPaste={key === "plano" ? (e) => handlePasteEnCampo(e, index, setMasivo, setRegistros, registroVacio) : undefined}
                  onKeyDown={(e) => handleKeyDown(e, index, key)}
                  ref={(el) => {
                    if (el) {
                      el.dataset.index = index;
                      el.dataset.campo = key;
                      inputRefs.current = inputRefs.current.filter(
                        (r) => r && !(r.dataset.index === String(index) && r.dataset.campo === key)
                      );
                      inputRefs.current.push(el);
                    }
                  }}
                />
              )}
            </div>
          ))}
          {masivo && (
            <button
              className="btn btn-outline-danger btn-sm"
              style={{ padding: '2px 8px', height: '30px', flexShrink: 0 }}
              onClick={() => setRegistros((prev) => prev.filter((_, i) => i !== index))}
              disabled={registros.length === 1}
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

export default FormularioPlanos;