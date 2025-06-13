import React from "react";
import FormularioListadoComponentes from '../listado/FormularioListadoComponentes'


const TabComponente=(
	otSeleccionada,
	equipoSeleccionado
)=>{
	return(
		<div>
			<FormularioListadoComponentes
				otSeleccionada={otSeleccionada}
				equipoSeleccionado={equipoSeleccionado}
			/>
		</div>
	);
};

export default TabComponente;