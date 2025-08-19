import { api } from "../context/api";

const getToken = () =>
  localStorage.getItem("token") || sessionStorage.getItem("token") || null;

export const upsertTrabajo = ({ usuario_taller_id, area, items, mode = "replace" }) =>
  api.post("/trabajo-taller/upsert", { usuario_taller_id, area, items, mode }, {
    params: { token: getToken() } // <- extra, por si el header fallara
  });

export const agregarItems = (trabajoId, { items }) =>
  api.post(`/trabajo-taller/${trabajoId}/items`, { items }, {
    params: { token: getToken() }
  });

export const eliminarItems = (trabajoId, { ot_id, equipo_id, conjunto }) =>
  api.delete(`/trabajo-taller/${trabajoId}/items`, {
    params: { ot_id, equipo_id, conjunto, token: getToken() }
  });

	export const obtenerActivas = ({ usuario, area } = {}) =>
  api.get("/trabajo-taller/activas", { params: { usuario, area } });

export const listarOperariosTaller = () =>
	api.get("/usuarios/taller");