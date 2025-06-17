export const registroVacio = {
  marca: "", plano: "", material: "", proceso: "", caracteristicas: "", largo: "", requerido: "", conjunto: "",
};

export const actualizarDatos ={};

export const handlePasteEnCampo = (e, startIndex = 0, setMasivo, setRegistros) => {
	e.preventDefault();
	const texto = e.clipboardData.getData("Text");
	const filas = texto.trim().split("\n");

	const nuevos = filas.map((fila) => {
		const cols = fila.split("\t");
		return {
			marca: cols[0]?.trim() || "",
			plano: cols[1]?.trim() || "",
			material: cols[2]?.trim() || "",
			proceso: cols[3]?.trim() || "",
			caracteristicas: cols[4]?.trim() || "",
			largo: cols[5]?.trim() || "",
			requerido: cols[6]?.trim() || "",
			conjunto: cols[7]?.trim() || ""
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