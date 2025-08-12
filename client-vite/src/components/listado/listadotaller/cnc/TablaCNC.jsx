import React, {useState} from "react";
import axios from "axios";

const TablaCNC = ({pmtData, actualizarLista, setRefreshVersion}) => {

	const [ordenDescendente, setOrdenDescendente] = useState(false);

	const actualizarCortado = async (pmt, nuevoCortado) => {
		const requerido = pmt.requerido ?? 0;
		const cortado = Math.min(Math.max(nuevoCortado, 0),requerido);
		const listo = cortado >= requerido;

		try{
			await axios.put(`http://localhost:3001/listado/pmt/update/${pmt.id_pmt}`, {
				...pmt,
				cortado,
				listo
			});
			if(actualizarLista) actualizarLista();
			if(setRefreshVersion) setRefreshVersion(prev => prev + 1);
		} catch (error) {
			console.error("Error actualizando cortado:", error);
			alert("Error actualizando cortado");
		}
	};


  const handleOrdenar = () => {
    setOrdenDescendente(prev => !prev);
  };

  const pmtDataOrdenado = [...pmtData].sort((a, b) => {
    const carA = a.caracteristicas?.toLowerCase() || "";
    const carB = b.caracteristicas?.toLowerCase() || "";

    return ordenDescendente
      ? carB.localeCompare(carA)
      : carA.localeCompare(carB);
  });

	return(
    <div className="table-responsive-lg">
      <table className="table table-bordered table-sm table-wide-sm">
        <thead>
          <tr>
            <th>OT</th>
            <th>Marca</th>
            <th onClick={handleOrdenar} style={{cursor : "pointer"}}>
              Características {ordenDescendente ? "↓" : "↑"}
            </th>
            <th>Largo</th>
            <th>Requerido</th>
            <th>Conjunto</th>
            <th>Cortado</th>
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
                      onClick={() =>
                        actualizarCortado(pmt, Math.max(0, pmt.cortado - 1))
                      }
                    ></button>
                    <span>{pmt.cortado}</span>
                    <button
                      className="btn btn-outline-secondary btn-sm bi bi-arrow-up"
                      onClick={() => actualizarCortado(pmt, pmt.cortado + 1)}
                    ></button>
                  </div>
                </td>
                <td
                  className={pmt.listo ? "text-success fw-bold" : "text-danger"}
                >
                  {pmt.listo ? "Listo" : "Pendiente"}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="8" className="text-center">
                No hay datos
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
	)
};

export default TablaCNC;