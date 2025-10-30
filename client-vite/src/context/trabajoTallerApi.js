import { api } from "../context/api";

export const upsertTrabajo = ({ usuario_taller_id, area, items, mode = "replace" }) =>
  api.post("/trabajo-taller/upsert", { usuario_taller_id, area, items, mode });

export const agregarItems = (trabajoId, { items }) =>
  api.post(`/trabajo-taller/${trabajoId}/items`, { items });  

export const eliminarItems = (trabajoId, { ot_id, equipo_id, conjunto }) =>
    api.delete(`/trabajo-taller/${trabajoId}/items`, {
      params: { ot_id, equipo_id, conjunto }   // sin token
    });

	export const obtenerActivas = ({ usuario, area } = {}) =>
  api.get("/trabajo-taller/activas", { params: { usuario, area } });

export const listarOperariosTaller = () =>
	api.get("/usuarios/taller");