import React, { useRef, useEffect } from "react";
import { handlePasteEnCampo } from './FuncionesElectrico';

const camposConfig = [
  { key: 'pieza', label: 'Pieza', flex: 1.2 },
  { key: 'categoria', label: 'Categoría', flex: 1 },
  { key: 'uso', label: 'Uso', flex: 0.7 },
  { key: 'cantidad', label: 'Cant.', flex: 0.5, type: 'number' },
  { key: 'unidad', label: 'Unidad', flex: 0.6 },
  { key: 'material', label: 'Material/Caract.', flex: 1.3 },
  { key: 'marca', label: 'Marca', flex: 0.8 },
  { key: 'conjunto', label: 'Conjunto', flex: 0.8 }
];

const FormularioElectrico = ({ 
  registros,
  masivo,
  actualizarCampo,
  setRegistros,
  registroVacio,
  setMasivo	
}) => {
  const inputRefs = useRef([]);
  const campos = camposConfig.map(c => c.key);
  const lastFocused = useRef({ index: 0, campo: "pieza" });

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
        if (e.target.selectionStart === 0) {
          targetCampoIndex = Math.max(0, campoIndex - 1);
        } else return;
        break;
      case "ArrowRight":
        if (e.target.selectionStart === e.target.value.length) {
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

  if (!Array.isArray(registros) || registros.length === 0 || typeof registros[0] !== 'object') {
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
          {camposConfig.map(({ key, flex, type }) => (
            <div key={`${key}-${index}`} style={{ flex: flex, minWidth: 0 }}>
              <input
                name={`${key}-${index}`}
                type={type || 'text'}
                id={`input-electrico-${key}-${index}`}
                className="form-control form-control-sm"
                style={{ padding: '4px 6px', fontSize: '0.85rem', height: '30px' }}
                value={registro[key] ?? ""}
                onChange={(e) => actualizarCampo(index, key, e.target.value, setRegistros)}
                onPaste={key === "pieza" ? (e) => handlePasteEnCampo(e, index, setMasivo, setRegistros, registroVacio) : undefined}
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

export default FormularioElectrico;