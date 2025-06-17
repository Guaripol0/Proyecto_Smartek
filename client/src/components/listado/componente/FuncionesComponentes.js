export const registroVacio = {
  pieza: "", categoria: "", uso: "", cantidad: "", unidad: "", material: ""
};

export const actualizarDatos ={};

export const handlePasteEnCampo = (e, startIndex = 0, setMasivo, setRegistros) => {
	e.preventDefault();
	const texto = e.clipboardData.getData("Text");
	const filas = texto.trim().split("\n");

	const nuevos = filas.map((fila) => {
		const cols = fila.split("\t");
		return {
			pieza: cols[0]?.trim() || "",
			categoria: cols[1]?.trim() || "",
			uso: cols[2]?.trim() || "",
			cantidad: cols[3]?.trim() || "",
			unidad: cols[4]?.trim() || "",
			material: cols[5]?.trim() || ""
		};
	});
	if (filas.length > 1) setMasivo(true);

	setRegistros(prev => {
		const actualizados = [...prev];
		while (actualizados.length < startIndex + nuevos.length) {
			actualizados.push(registroVacio);
		}
		for (let i = 0; i < nuevos.length; i++) {
			actualizados[startIndex + i] = nuevos[i];
		}
		return actualizados;
	});
};

export const registrar = ({registros, otSeleccionada, equipoSeleccionado})=>{};