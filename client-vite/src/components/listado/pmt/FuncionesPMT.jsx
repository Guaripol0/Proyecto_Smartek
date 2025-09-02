import { api } from "../../../context/api";
import Swal from "sweetalert2";

export const registroVacio = {
  marca: "", conjunto: "", plano: "",
  material: "", proceso: "", caracteristicas: "",
  largo: "", requerido: "",
  comentario: "",
  peso: "",
};

const toNullIfEmpty = (v) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
};

const normalizarRegistro = (r) => {
  const material = r.material?.trim().toUpperCase();
  const comentario = toNullIfEmpty(r.comentario);
  const pesoStr = toNullIfEmpty(r.peso);
  const peso = pesoStr === null ? null : Number(String(pesoStr).replace(",", "."));
  return { ...r, material, comentario, peso };
};

export const actualizarDatos = (
  registros,
  setRegistros,
  setRegistroEditando,
  registroEditando,
  onRegistroExitoso
) => {
  const r = normalizarRegistro(registros[0] || {});
  if (r.material !== "F" && r.material !== "M" && r.material !== "L") {
    Swal.fire({ icon: 'error', title: 'Material inválido',
      html: `El material "${registros[0]?.material}" no es válido. Solo se permiten F, M o L.` });
    return;
  }
  api.put(`/listado/pmt/update/${registroEditando}`, r)
    .then(() => {
      Swal.fire({ icon: 'success', title: 'PMT actualizado correctamente' });
      setRegistroEditando(null);
      setRegistros([registroVacio]);
      onRegistroExitoso?.();
    })
    .catch((error) => {
      Swal.fire({
        icon: 'error', title: 'Oops....',
        text: JSON.parse(JSON.stringify(error)).message === "Network Error"
          ? "Error de conexión, intente más tarde"
          : JSON.parse(JSON.stringify(error)).message,
      });
    });
};


export const editarDatos = (pmt, setMasivo, setRegistroEditando, setRegistros) => {
  setMasivo(false);
  setRegistroEditando(pmt.id_pmt);
  setRegistros([{
    marca: pmt.marca,
    conjunto: pmt.conjunto,
    plano: pmt.plano,
    material: pmt.material,
    proceso: pmt.proceso,
    caracteristicas: pmt.caracteristicas,
    largo: pmt.largo,
    requerido: pmt.requerido,
    comentario: pmt.comentario ?? "", 
    peso: pmt.peso ?? ""
  }]);
};

export const handlePasteEnCampo = (e, startIndex = 0, setMasivo, setRegistros) => {
	e.preventDefault();
	const texto = e.clipboardData.getData("Text");
	const filas = texto.trim().split("\n");

	const nuevos = filas.map((fila) => {
		const cols = fila.split("\t");
		return {
      marca:           cols[0]?.trim() || "",
      conjunto:        cols[1]?.trim() || "",
      plano:           cols[2]?.trim() || "",
      material:        cols[3]?.trim() || "",
      proceso:         cols[4]?.trim() || "",
      caracteristicas: cols[5]?.trim() || "",
      largo:           cols[6]?.trim() || "",
      requerido:       cols[7]?.trim() || "",
      comentario:      cols[8]?.trim() || "",
      peso:            cols[9]?.trim() || ""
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

export const registrar = async ({ registros, equipoSeleccionado, setRegistros, setMasivo, onRegistroExitoso }) => {
  const materialesInvalidos = registros
    .map((r, i) => ({ index: i + 1, valor: r.material?.trim().toUpperCase() }))
    .filter(({ valor }) => valor !== "F" && valor !== "M" && valor !== "L");

  if (materialesInvalidos.length > 0) {
    const detalleErrores = materialesInvalidos
      .map(({ index, valor }) => `Fila ${index}: material inválido "${valor}"`)
      .join("<br/>");

    Swal.fire({
      icon: 'error',
      title: 'Error en Material',
      html: `Se encontraron valores no válidos en material:<br/>${detalleErrores}`,
    });
    return; // corta la ejecución, no se limpia el formulario
  }

  try {
    const res = await api.post('/listado/create/pmt', {
      registros: registros.map(normalizarRegistro),
      id_equipo: equipoSeleccionado.id_equipo
    });

    Swal.fire({ icon: 'success', title: 'PMT registrados', text: res.data });
    setRegistros([registroVacio]);
    setMasivo(false);
    if (onRegistroExitoso) onRegistroExitoso();
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al registrar PMT', text: err.response?.data || 'Error interno' });
  }
};


export const eliminarPMT = (id_pmt, onDeleteSuccess) => {
  Swal.fire({
    title: '¿Estás seguro?',
    text: "Esta acción no se puede deshacer",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#d33',
    cancelButtonColor: '#3085d6',
    confirmButtonText: 'Sí, eliminar'
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        await api.delete(`/listado/pmt/delete/${id_pmt}`);
        Swal.fire('Eliminado', 'El registro ha sido eliminado.', 'success');
        if (onDeleteSuccess) onDeleteSuccess();
      } catch (error) {
        Swal.fire('Error', 'No se pudo eliminar el registro.', 'error');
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