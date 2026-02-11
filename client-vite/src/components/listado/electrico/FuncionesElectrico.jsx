import { api } from '../../../context/api';
import Swal from "sweetalert2";

export const registroVacio = {
  pieza: "", categoria: "", uso: "", cantidad: "", unidad: "", material: "", marca: "", conjunto: ""
};

export const handlePasteEnCampo = (e, startIndex = 0, setMasivo, setRegistros, registroVacio) => {
  e.preventDefault();
  const texto = e.clipboardData.getData("Text");
  const filas = texto.trim().split("\n");

  const nuevos = filas.map((fila) => {
    let cols = fila.split("\t").map(c => c.trim());

    while (cols.length < 8) cols.push("");

    return {
      pieza: cols[0] || "",
      categoria: cols[1] || "",
      uso: cols[2] || "",
      cantidad: cols[3] || "",
      unidad: cols[4] || "",
      material: cols[5] || "",
      marca: cols[6] || "",
      conjunto: cols[7] || ""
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

export const registrar = async ({ registros, equipoSeleccionado, setRegistros, setMasivo, onRegistroExitoso }) => {
  try {
    const res = await api.post('/listado/electrico/create', {
      registros,
      id_equipo: equipoSeleccionado.id_equipo,
      tipo_componente: 'electrico'
    });

    Swal.fire({ icon: 'success', title: 'Componentes eléctricos registrados', text: res.data });
    setRegistros([registroVacio]);
    setMasivo(false);

    if (onRegistroExitoso) onRegistroExitoso(); 
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al registrar', text: err.response?.data || 'Error interno' });
  }
};

export const eliminarElectrico = (id_componente, onDeleteSuccess) => {
  Swal.fire({
    title: '¿Estás seguro?',
    text: "Esta acción eliminará el componente eléctrico",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#d33',
    cancelButtonColor: '#3085d6',
    confirmButtonText: 'Sí, eliminar'
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        await api.delete(`/listado/electrico/delete/${id_componente}`);
        Swal.fire('Eliminado', 'Componente eléctrico eliminado correctamente.', 'success');
        if (onDeleteSuccess) onDeleteSuccess();
      } catch (error) {
        Swal.fire('Error', 'No se pudo eliminar el componente eléctrico.', 'error');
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