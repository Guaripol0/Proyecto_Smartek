import React from "react";

const PaginacionCuentas = ({ paginaActual, totalPaginas, setPaginaActual }) => {

	const cambiarPagina = (nueva) => {
		if (nueva >= 1 && nueva <= totalPaginas) {
			setPaginaActual(nueva);
		}
	};

	return(<>
	
	</>
	
	)
};


export default PaginacionCuentas;