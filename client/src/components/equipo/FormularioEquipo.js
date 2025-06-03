import React from "react";

const placeholders = {
		nro_equipo: "Nro equipo",
		nombre_equipo: "Nombre"
};

const FormularioEquipo = ({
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
            <div className="input-group m-2" key={index}>
							<span className="input-group-text">Crear equipo</span>
							<input
								className="form-control"
								placeholder="Nro equipo"
								value={registro.nro_equipo}
								onChange={(e) => actualizarCampo(index, "nro_equipo", e.target.value)}
								onPaste={(e) => handlePasteEnCampo(e, index)}
							/>
							<input
								className="form-control"
								placeholder="Nombre"
								value={registro.nombre_equipo}
								onChange={(e) => actualizarCampo(index, "nombre_equipo", e.target.value)}
								onPaste={(e) => handlePasteEnCampo(e, index)}
								onKeyDown={(e) => {
									if (e.key === "Enter" && index === registros.length - 1){
										e.preventDefault();
										setRegistros((prev) => [...prev, registroVacio]);
									}
								}}
							/>
							<button
								className="btn btn-outline-danger"
								onClick={() => setRegistros((prev) => prev.filter((_, i) => i !== index))}
								disabled = {registros.length === 1}
							>
								X
							</button>
            </div>
		      ))}
        </div>
      ):(
				<div className="input-group">
					<span className="input-group-text">Crear equipo</span>
					{["nro_equipo", "nombre_equipo"].map((campo) => (
						<input
							key={campo}
							type="text"
							className="form-control"
							placeholder={placeholders[campo]}
							value={registros[0][campo]}
							onChange={(e)=> actualizarCampo(0, campo, e.target.value)}	
							onPaste={campo === "nro_equipo" ? (e) => handlePasteEnCampo(e, 0) : undefined}
							onKeyDown={
								campo=== "nro_equipo"? (e) => {
										if (e.key === "Enter") {
											e.preventDefault();
											setRegistros((prev) => [...prev, registroVacio]);
										}
									}
								:undefined
							}
						/>
					))}
				</div>
			)}
    </>
);

export default FormularioEquipo;