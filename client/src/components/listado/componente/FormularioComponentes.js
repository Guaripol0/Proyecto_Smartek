import React from "react";

const FormularioComponentes = ({ 
	otSeleccionada,
	equipoSeleccionado
 }) => {

	const placeholders = {
		pieza: "Pieza",
		categoria: "Categoría",
		uso: "Uso",
		cantidad: "Cantidad",
		unidad: "Unidad",
		material: "Material/Características"
	};
	
	const campos = Object.keys(placeholders);
	
	return (
		<div className="input-group">
			{campos.map((campo, i)=>(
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

export default FormularioComponentes;