import { useState } from "react";
import React from "react";
import axios from "axios";

const TablaSierra = ({ pmtData, actualizarLista, setRefreshVersion }) => {

  const [ordenDescendentePrincipal, setOrdenDescendentePrincipal] = useState(false);
  const [columnaSecundaria, setColumnaSecundaria] = useState(null);
  const [ordenDescendenteSecundario, setOrdenDescendenteSecundario] = useState(false);

  const actualizarCortado = async (pmt, nuevoCortado) => {
    const requerido = pmt.requerido ?? 0;
    const cortado = Math.min(Math.max(nuevoCortado, 0), requerido);
    const listo = cortado >= requerido;

    try {
      await axios.put(`http://localhost:3001/listado/pmt/update/${pmt.id_pmt}`, {
        ...pmt,
        cortado,
        listo
      });
      if (actualizarLista) actualizarLista();
      if (setRefreshVersion) setRefreshVersion(prev => prev + 1);
    } catch (error) {
      console.error("Error actualizando cortado:", error);
      alert("Error actualizando cortado");
    }
  };

  const handleOrdenarColumna = (columna) => {
    if (columna === 'caracteristicas') {
      setColumnaSecundaria(null);
      setOrdenDescendentePrincipal(prev => !prev);
    } else {
      if (columnaSecundaria === columna) {
        setOrdenDescendenteSecundario(prev => !prev);
      } else {
        setColumnaSecundaria(columna);
        setOrdenDescendenteSecundario(false); // nuevo campo empieza ascendente
      }
    }
  };


  const pmtDataOrdenado = [...pmtData].sort((a, b) => {
    const carA = a.caracteristicas?.toLowerCase() || "";
    const carB = b.caracteristicas?.toLowerCase() || "";

    const compCar = ordenDescendentePrincipal
      ? carB.localeCompare(carA)
      : carA.localeCompare(carB);

    if (compCar !== 0) return compCar;

    // Si hay columna secundaria (ej: largo, requerido)
    if (columnaSecundaria) {
      let valA = a[columnaSecundaria];
      let valB = b[columnaSecundaria];
    
      // Intentar convertir a número si corresponde
      const numA = Number(valA);
      const numB = Number(valB);
    
      if (!isNaN(numA) && !isNaN(numB)) {
        return ordenDescendenteSecundario ? numB - numA : numA - numB;
      } else {
        const strA = (valA ?? "").toString().toLowerCase();
        const strB = (valB ?? "").toString().toLowerCase();
        return ordenDescendenteSecundario
          ? strB.localeCompare(strA)
          : strA.localeCompare(strB);
      }
    }
    

    return 0;
  });






  return (
    <div className="table-wrap">
    <table className="table table-bordered table-sm table-wide">
      <thead>
        <tr>
          <th>OT</th>
          <th>Marca</th>
          <th onClick={() => handleOrdenarColumna('caracteristicas')} style={{ cursor: 'pointer' }}>
            Característica {ordenDescendentePrincipal ? '↓' : '↑'}
          </th>
          <th onClick={() => handleOrdenarColumna('largo')} style={{ cursor: 'pointer' }}>
            Largo {columnaSecundaria === 'largo' && (ordenDescendenteSecundario ? '↓' : '↑')}
          </th>
          <th onClick={() => handleOrdenarColumna('requerido')} style={{ cursor: 'pointer' }}>
            Requerido {columnaSecundaria === 'requerido' && (ordenDescendenteSecundario ? '↓' : '↑')}
          </th>
          <th>Conjunto</th>
          <th>Cortado</th>
          <th>Material</th>
          <th>Estado</th>
        </tr>
      </thead>
      <tbody>
        {pmtData.length > 0 ? (
          pmtDataOrdenado.map((pmt, idx) => (
            <tr key={idx}>
              <td>{pmt.otNombre}</td>
              <td>{pmt.marca}</td>
              <td>{pmt.caracteristicas}</td>
              <td>{pmt.largo}</td>
              <td>{pmt.requerido}</td>
              <td>{pmt.conjunto}</td>
              <td>
                <div className="d-flex align-items-center gap-1 justify-content-center">
                  <button
                    className="btn btn-outline-secondary btn-sm bi bi-arrow-down"
                    onClick={() => actualizarCortado(pmt, Math.max(0, pmt.cortado - 1))}
                  >
                  </button>
                  <span>{pmt.cortado}</span>
                  <button
                    className="btn btn-outline-secondary btn-sm bi bi-arrow-up"
                    onClick={() => actualizarCortado(pmt, pmt.cortado + 1)}
                  >
                  </button>
                </div>
              </td>
              <td>{pmt.material}</td>
              <td className={pmt.listo ? "text-success fw-bold" : "text-danger"}>
                {pmt.listo ? "Listo" : "Pendiente"}
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan="9" className="text-center">No hay datos</td>
          </tr>
        )}
      </tbody>
    </table>
    </div>
  );
};

export default TablaSierra;
