import React from "react";

const AccionesFormularioEquipo = ({
    registroEditando,
    actualizarDatos,
    limpiarCampos,
    masivo,
    registrar,
    registros,
    setMasivo,
    setRegistros,
    registroVacio
}) => (
  <div className="card-footer text-muted">
      {registroEditando ? (
          <>
						<button className="btn btn-warning m-2" onClick={actualizarDatos}>Actualizar</button>
						<button className="btn btn-info m-2" onClick={limpiarCampos}>Cancelar</button>
          </>
      ) : masivo ?(
				<>
					<button className="btn btn-success mt-2" onClick={registrar}>
						Registrar {registros.length} equipos
					</button>
					<button
						className="btn btn-secondary mt-2 ms-2"
						onClick={()=>{
							setRegistros([registroVacio]);
							setMasivo(false);
						}}
					>
						Cancelar
					</button>
				</>
			) : (
				<>
					<button className="btn btn-success m-2" onClick={registrar}>Registrar</button>
					<button
						className="btn btn-secondary m-2"
						onClick={()=>{
							setRegistros([registroVacio]);
							setMasivo(true);
						}}
					>
						Registrar Varios
					</button>
				</>
			)}

  </div>
);

export default AccionesFormularioEquipo;