import axios from "axios";
import Swal from "sweetalert2";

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

export const registrar = async ({ registros, equipoSeleccionado, setRegistros, setMasivo }) => {

  try {
    const res = await axios.post('http://localhost:3001/listado/create/pmt', {
      registros,
      id_equipo: equipoSeleccionado.id_equipo
    });

    Swal.fire({ icon: 'success', title: 'PMT registrados', text: res.data });
		setRegistros([registroVacio]);
		setMasivo(false);
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al registrar PMT', text: err.response?.data || 'Error interno' });
  }
};