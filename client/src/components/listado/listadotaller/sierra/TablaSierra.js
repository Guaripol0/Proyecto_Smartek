import React from "react";
import axios from "axios";

const TablaSierra = ({ pmtData, actualizarLista }) => {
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
		} catch (error) {
			console.error("Error actualizando cortado:", error);
			alert("Error actualizando cortado");
		}
	};
	

  return (
    <table className="table table-bordered table-sm">
      <thead>
        <tr>
          <th>OT</th>
          <th>Marca</th>
          <th>Característica</th>
          <th>Largo</th>
          <th>Requerido</th>
          <th>Cortado</th>
          <th>Material</th>
          <th>Estado</th>
        </tr>
      </thead>
      <tbody>
        {pmtData.length > 0 ? (
          pmtData.map((pmt, idx) => (
            <tr key={idx}>
              <td>{pmt.otNombre}</td>
              <td>{pmt.marca}</td>
              <td>{pmt.caracteristicas}</td>
              <td>{pmt.largo}</td>
              <td>{pmt.requerido}</td>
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
            <td colSpan="8" className="text-center">No hay datos</td>
          </tr>
        )}
      </tbody>
    </table>
  );
};

export default TablaSierra;
