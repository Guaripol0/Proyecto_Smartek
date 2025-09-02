import { api } from "../../../context/api";
import Swal from "sweetalert2";

export const registroVacio = {
	plano: "", area: "", componente: "", conjunto: "", descripcion: ""
};

const AREAS_VALIDAS = ["PMT", "M&H", "EST", "INT", "ISO", "MONTAJE"];

const validarAreas = (registros) => {
	const invalidas = [];
	for (const [i, r] of registros.entries()) {
		const area = (r.area ?? "").toString().trim().toUpperCase();
		if (!AREAS_VALIDAS.includes(area)) invalidas.push({ index: i + 1, area: r.area });
	}
	return invalidas;
};

export const editarDatos = (plano, setMasivo, setRegistroEditando, setRegistros) => {
	setMasivo(false);
	setRegistroEditando(plano.id_plano);
	setRegistros([{
		plano: plano.plano,
		area: plano.area,
		componente: plano.componente,
		conjunto: plano.conjunto,
		descripcion: plano.descripcion
	}]);
};

export const actualizarDatos = (registros, setRegistros, setRegistroEditando, registroEditando, onRegistroExitoso) => {
	const r = { ...registros[0], area: (registros[0].area ?? "").toString().trim().toUpperCase() };
	const errs = validarAreas([r]);
	if (errs.length) {
		Swal.fire({
			icon: 'warning',
			title: 'Área inválida',
			html: `La fila ${errs[0].index} tiene un área no permitida (<b>${errs[0].area ?? "(vacío)"} </b>).<br/>
             Valores válidos: <b>${AREAS_VALIDAS.join(", ")}</b>.`
		});
		return;
	}
	api.put(`/listado/planos/update/${registroEditando}`, {
		...r,
	}).then(() => {
		Swal.fire({ icon: 'success', title: 'Plano actualizado correctamente' });
		setRegistroEditando(null);
		setRegistros([registroVacio]);
		if (onRegistroExitoso) onRegistroExitoso(); // refrescar tabla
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
		const cols = fila.split("\t");
		return {
			plano: cols[0]?.trim() || "",
			area: cols[1]?.trim() || "",
			componente: cols[2]?.trim() || "",
			conjunto: cols[3]?.trim() || "",
			descripcion: cols[4]?.trim() || ""
		};
	})
	if (filas.length > 1) setMasivo(true);

	setRegistros(prev => {
		const actualizados = [...prev];
		while (actualizados.length < startIndex + nuevos.length) {
			actualizados.push({ registroVacio });
		}
		for (let i = 0; i < nuevos.length; i++) {
			actualizados[startIndex + i] = nuevos[i];
		}
		return actualizados;
	})
}

export const registrar = async ({ registros, equipoSeleccionado, setRegistros, setMasivo, onRegistroExitoso }) => {
	const registrosNormalizados = (registros ?? []).map(r => ({
		...r,
		area: (r.area ?? "").toString().trim().toUpperCase()
	}));
	const errs = validarAreas(registrosNormalizados);

	if (errs.length) {
		Swal.fire({
			icon: 'warning',
			title: 'Área inválida',
			html: `Hay ${errs.length} fila(s) con ÁREA no permitida (p.ej. en la fila ${errs[0].index}).<br/>
             Valores válidos: <b>${AREAS_VALIDAS.join(", ")}</b>.`
		});
		return;
	}

	try {
		const res = await api.post('/listado/create/planos', {
			registros: registrosNormalizados,
			id_equipo: equipoSeleccionado.id_equipo
		});

		Swal.fire({ icon: 'success', title: 'Plano registrado', text: res.data });
		setRegistros([registroVacio]);
		setMasivo(false);
		if (onRegistroExitoso) onRegistroExitoso(); // refrescar tabla
	} catch (err) {
		Swal.fire({ icon: 'error', title: 'Error al registrar plano', text: err.response?.data || 'Error interno' });
	}
};

export const eliminarPlano = (id_plano, onDeletesuccess) => {
	Swal.fire({
		title: '¿Estás seguro?',
		text: "Esta acción no se puede deshacer",
		icon: 'warning',
		showCancelButton: true,
		confirmButtonColor: '#d33',
		cancelButtonColor: '#3085d6',
		confirmButtonText: 'Sí, eliminar',
	}).then(async (result) => {
		if (result.isConfirmed) {
			try {
				await api.delete(`/listado/planos/delete/${id_plano}`);
				Swal.fire('Eliminado', 'El resgitro ha sido eliminado.', 'success');
				if (onDeletesuccess) onDeletesuccess(); // refrescar tabla
			} catch (err) {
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

