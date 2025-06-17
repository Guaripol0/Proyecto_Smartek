import React from "react";


const FormularioPMT = ({
	otSeleccionada,
	equipoSeleccionado
}) => {

	const placeholders = {
		marca: "Marca",
		plano: "Plano",
		material: "Material",
		proceso: "Proceso",
		caracteristicas: "Características",
		largo: "Largo",
		requerido: "Requerido",
		conjunto: "Conjunto",
	};

	const campos = Object.keys(placeholders);
	
	return(
		<div className="input-group">
			{campos.map((campo, i) => (
				<input
					key={campo}
					type="text"
					className="form-control"
					placeholder={placeholders[campo]}
				/>
			))}
		</div>
	);
};

export default FormularioPMT;