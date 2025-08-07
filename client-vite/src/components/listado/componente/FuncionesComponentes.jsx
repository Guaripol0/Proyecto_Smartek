import axios from "axios";
import Swal from "sweetalert2";

export const registroVacio = {
  pieza: "", categoria: "", uso: "", cantidad: "", unidad: "", material: "", conjunto:""
};

export const editarDatos = (componente, setMasivo, setRegistroEditando, setRegistros) => {
	setMasivo(false);
	setRegistroEditando(componente.id_componente);
	setRegistros([{
		pieza: componente.pieza,
		categoria: componente.categoria,
		uso: componente.uso,
		cantidad: componente.cantidad,
		unidad: componente.unidad,
		material: componente.material,
    conjunto: componente.conjunto
	}]);
};

export const actualizarDatos = (registros, setRegistros, setRegistroEditando, registroEditando, onRegistroExitoso) => {
	const r = registros[0];
	axios.put(`http://localhost:3001/listado/componente/update/${registroEditando}`, {
		...r,
	}).then(() => {
		Swal.fire({ icon: 'success', title: 'Componente actualizado correctamente' });
		setRegistroEditando(null);
		setRegistros([registroVacio]);
		if (onRegistroExitoso) onRegistroExitoso();
	}).catch((error) => {
		Swal.fire({
			icon: 'error',
			title: 'Oops....',
			text: JSON.parse(JSON.stringify(error)).message === "Network Error"
				? "Error de conexión, intente más tarde"
				: JSON.parse(JSON.stringify(error)).message,
		});
	});
};

export const handlePasteEnCampo = (e, startIndex = 0, setMasivo, setRegistros, registroVacio) => {
  e.preventDefault();
  const texto = e.clipboardData.getData("Text");
  const filas = texto.trim().split("\n");

  const nuevos = filas.map((fila) => {
    let cols = fila.split("\t").map(c => c.trim());

    // Si hay 5 columnas, probablemente la primera está vacía (pieza)
    if (cols.length === 5) cols.unshift("");
    while (cols.length < 6) cols.push("");

    return {
      pieza: cols[0] || "",
      categoria: cols[1] || "",
      uso: cols[2] || "",
      cantidad: cols[3] || "",
      unidad: cols[4] || "",
      material: cols[5] || "",
      conjunto: cols[6] || ""
    };
  });

  if (filas.length > 1) setMasivo(true);

  setRegistros((prev) => {
    const actualizados = [...prev];
    while (actualizados.length < startIndex + nuevos.length) {
      actualizados.push({ ...registroVacio });
    }
    for (let i = 0; i < nuevos.length; i++) {
      actualizados[startIndex + i] = nuevos[i];
    }
    return actualizados;
  });
};


export const registrar = async ({ registros, equipoSeleccionado, setRegistros, setMasivo, onRegistroExitoso}) => {

  try {
    const res = await axios.post('http://localhost:3001/listado/create/componente', {
      registros,
      id_equipo: equipoSeleccionado.id_equipo
    });

    Swal.fire({ icon: 'success', title: 'Componentes registrados', text: res.data });
		setRegistros([registroVacio]);
		setMasivo(false);

		if (onRegistroExitoso) onRegistroExitoso(); // refrescar tabla
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al registrar componentes', text: err.response?.data || 'Error interno' });
  }
};

export const eliminarComponente = (id_componente, onDeleteSuccess) => {
  Swal.fire({
    title: '¿Estás seguro?',
    text: "Esta acción eliminará el componente",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#d33',
    cancelButtonColor: '#3085d6',
    confirmButtonText: 'Sí, eliminar'
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        await axios.delete(`http://localhost:3001/listado/componente/delete/${id_componente}`);
        Swal.fire('Eliminado', 'Componente eliminado correctamente.', 'success');
        if (onDeleteSuccess) onDeleteSuccess();
      } catch (error) {
        Swal.fire('Error', 'No se pudo eliminar el componente.', 'error');
      }
    }
  });
};

export const actualizarCampo = (index, campo, value, setRegistros) => {
  setRegistros((prev) => {
    const copia = prev.map((registro, i) =>
      i === index
        ? { ...(registro || { ...registroVacio }), [campo]: value }
        : registro
    );
    return copia;
  });
};