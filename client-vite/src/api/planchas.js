// client/src/api/planchas.js
export async function apiCrearPlanchas(items) {
  const res = await fetch('/cotizacion/planchas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items })
  });
  if (!res.ok) throw new Error('Error creando planchas');
  return res.json(); // { ok, data: [...] }
}

export async function apiListarPlanchas({ id_ot, id_equipo, estado='abierta' }) {
  const qs = new URLSearchParams();
  if (id_ot) qs.set('id_ot', id_ot);
  if (id_equipo) qs.set('id_equipo', id_equipo);
  if (estado) qs.set('estado', estado);
  const res = await fetch('/cotizacion/planchas?' + qs.toString());
  if (!res.ok) throw new Error('Error listando planchas');
  return res.json(); // { ok, data: [...] }
}

export async function apiActualizarPlancha(id, patch) {
  const res = await fetch(`/cotizacion/planchas/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch)
  });
  if (!res.ok) throw new Error('Error actualizando plancha');
  return res.json(); // { ok, data }
}
