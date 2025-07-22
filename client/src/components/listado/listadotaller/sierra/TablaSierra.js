import React from "react";

const TablaSierra = ({ pmtData }) => {
  return (
    <table className="table table-bordered table-sm">
      <thead>
        <tr>
          <th>OT</th>
          <th>Marca</th>
          <th>Caracteristica</th>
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
              <td>{pmt.cortado}</td>
              <td>{pmt.material}</td>
              <td>{pmt.listo ? 'Listo' : 'Pendiente'}</td>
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