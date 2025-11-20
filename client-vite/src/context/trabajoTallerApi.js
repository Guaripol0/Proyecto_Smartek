import { api } from "../context/api";

export const upsertTrabajo = ({ usuario_taller_id, area, items, mode = "replace" }) =>
  api.post("/trabajo-taller/upsert", { usuario_taller_id, area, items, mode });

export const agregarItems = (trabajoId, { items }) =>
  api.post(`/trabajo-taller/${trabajoId}/items`, { items });  

export const eliminarItems = (trabajoId, { ot_id, equipo_id, conjunto }) =>
    api.delete(`/trabajo-taller/${trabajoId}/items`, {
      params: { ot_id, equipo_id, conjunto }   // sin token
    });

export const obtenerActivas = ({ usuario, incluirCompletados, area } = {}) => {
  const params = new URLSearchParams();
  if (usuario !== undefined) params.append('usuario', usuario === 'me' ? 'me' : usuario);
  if (area) params.append('area', area);
  if (incluirCompletados !== undefined) {
    params.append('incluirCompletados', incluirCompletados ? 'true' : 'false');
  }
  return api.get(`/trabajo-taller/activas?${params.toString()}`);
};


export const listarOperariosTaller = () =>
	api.get("/usuarios/taller");