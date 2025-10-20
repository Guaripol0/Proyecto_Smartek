import pool from "../db.js";
const ESTADOS_TRABAJO = new Set(['pendiente', 'en_progreso', 'pausado', 'completado', 'cancelado']);
const ESTADOS_ITEMS = new Set(['pendiente', 'en_progreso', 'completado', 'cancelado']);

//Obtiene o crea si no existe la cabecera activa del operario/area
async function ensureTrabajoActivo(client, { usuario_taller_id, area, creado_por}){
	const sel = await client.query(
		`SELECT id_trabajo
			FROM trabajo_taller
		 WHERE usuario_taller_id = $1
		   AND area = $2
		   AND estado IN ('pendiente', 'en_progreso')
		 LIMIT 1`,
		[usuario_taller_id, area]
	);
	if (sel.rowCount) return sel.rows[0].id_trabajo;

	try{
		const ins = await client.query(
			`INSERT INTO trabajo_taller (usuario_taller_id, area, estado, creado_por)
			VALUES ($1, $2, 'pendiente', $3)
			RETURNING id_trabajo`,
			[usuario_taller_id, area, creado_por]
		);
		return ins.rows[0].id_trabajo;
	} catch (err){
		if(err.code === '23505'){
			const again = await client.query(
				`SELECT id_trabajo
				FROM trabajo_taller
				WHERE usuario_taller_id = $1
				AND area = $2
				AND estado IN ('pendiente', 'en_progreso')
				LIMIT 1`,
				[usuario_taller_id, area]
			);
			if (again.rowCount) return again.rows[0].id_trabajo;
		}
		throw err;
	}
}

//Inserta items. Si mode=='replace', borra antes los existentes; si 'merge agrega evitando duplicados

async function upsertItems(client, { trabajo_id, items, mode = 'replace' }) {
  if (!Array.isArray(items)) return;

  if (mode === 'replace') {
    await client.query(`DELETE FROM trabajo_taller_item WHERE trabajo_id = $1`, [trabajo_id]);
  }

  for (const it of items) {
    const { ot_id, equipo_id, todos_conjuntos = false, conjuntos } = it;
    if (!ot_id || !equipo_id) continue;

    if (todos_conjuntos) {
      await client.query(
        `DELETE FROM trabajo_taller_item
          WHERE trabajo_id = $1 AND ot_id = $2 AND equipo_id = $3`,
        [trabajo_id, ot_id, equipo_id]
      );

      await client.query(
        `INSERT INTO trabajo_taller_item (trabajo_id, ot_id, equipo_id, conjunto, todos_conjuntos, estado)
         SELECT $1, $2, $3, NULL, TRUE, 'pendiente'
         WHERE NOT EXISTS (
           SELECT 1 FROM trabajo_taller_item
            WHERE trabajo_id = $1 AND ot_id = $2 AND equipo_id = $3 AND todos_conjuntos IS TRUE
         )`,
        [trabajo_id, ot_id, equipo_id]
      );
    } else {
      const arr = Array.isArray(conjuntos) ? [...new Set(conjuntos.filter(Boolean))] : [];
      if (!arr.length) continue;

      const hasAll = await client.query(
        `SELECT 1 FROM trabajo_taller_item
          WHERE trabajo_id = $1 AND ot_id = $2 AND equipo_id = $3 AND todos_conjuntos IS TRUE
          LIMIT 1`,
        [trabajo_id, ot_id, equipo_id]
      );
      if (hasAll.rowCount) continue;

      for (const cj of arr) {
        await client.query(
          `INSERT INTO trabajo_taller_item (trabajo_id, ot_id, equipo_id, conjunto, todos_conjuntos, estado)
           SELECT $1, $2, $3, $4, FALSE, 'pendiente'
           WHERE NOT EXISTS (
             SELECT 1 FROM trabajo_taller_item
              WHERE trabajo_id = $1 AND ot_id = $2 AND equipo_id = $3
                AND conjunto = $4 AND todos_conjuntos IS FALSE
           )`,
          [trabajo_id, ot_id, equipo_id, cj]
        );
      }
    }
  }
}


// POST /trabajos (upsert cabecera + items)

export const upsertTrabajo = async (req, res) => {
	const client = await pool.connect();
	try{
		const { usuario_taller_id, area, items = [], mode = 'replace'}
			= req.body;
		
		if (!usuario_taller_id || !area) return res.status(400).send('usuario_taller_id y area son obligatorios');

		await client.query('BEGIN');

		const creado_por = req.usuario?.id ?? req.usuario?.sub ?? req.body.creado_por ?? usuario_taller_id;

		const trabajo_id = await ensureTrabajoActivo(client, {
			usuario_taller_id, area, creado_por});

		await upsertItems(client, {trabajo_id, items, mode});
		await client.query(`UPDATE trabajo_taller SET updated_at = now() WHERE id_trabajo = $1`, [trabajo_id]);

		const result = await client.query(
			`SELECT t.id_trabajo, t.usuario_taller_id, t.area, t.estado, t.created_at, t.updated_at
			FROM trabajo_taller t
			WHERE t.id_trabajo = $1`,
			[trabajo_id]
		);

		const itemsRows = await client.query(
			`SELECT id_trabajo_item, ot_id, equipo_id, conjunto, todos_conjuntos, estado
			FROM trabajo_taller_item
			WHERE trabajo_id = $1
			ORDER BY ot_id, equipo_id, conjunto NULLS FIRST`,
			[trabajo_id]
		);

		await client.query('COMMIT');

		res.status(201).json({
			trabajo: result.rows[0],
			items: itemsRows.rows
		});
	} catch (err) {
		await client.query('ROLLBACK');
		console.error("[upsertTrabajo] code:", err.code, " detail:", err.detail, " message:", err.message);
		return res.status(500).send(err.detail || err.message || "Error al registrar trabajo");
	} finally {
		client.release();
	}
};

//PATCH /trabajos/:id/estado body: {estado}
export const cambiarEstadoTrabajo = async (req, res) => {
	const { id } = req.params;
	const { estado } = req.body;
	if(!ESTADOS_TRABAJO.has(estado)) return res.status(400).send('Estado no válido');

	try{
		const r = await pool.query(
			`UPDATE trabajo_taller
			SET estado = $2
			WHERE id_trabajo = $1
      RETURNING id_trabajo_item, trabajo_id, estado`,
			[id, estado]
		);

		if(!r.rowCount) return res.status(404).send('Trabajo no encontrado');

		await pool.query(
			`UPDATE trabajo_taller
			SET updated_at = now()
			WHERE id_trabajo = (SELECT trabajo_id FROM trabajo_taller_item WHERE id_trabajo_item = $1)`,
			[id]
		);

		res.json(r.rows[0]);
	} catch (err){
		console.error(err);
		res.status(500).send('Error interno del servidor');
	}
};

//PATCH /trabajos/items/:id body: {estado} (cambia estado de un item)

export const cambiarEstadoItem = async (req, res) =>{
	const { id } = req.params;
	const { estado } = req.body;
	if(!ESTADOS_ITEMS.has(estado)) return res.status(400).send('Estado de itme invalido');

	try{
		const r = await pool.query(
			`UPDATE trabajo_taller_item
			SET estado = $2
			WHERE id_trabajo_item = $1
			RETURNING id_trabajo_item, trabajo_id, estado`,
			[id, estado]
		);
		if(!r.rowCount) return res.status(404).send('Item no encontrado');
		res.json(r.rows[0]);
	} catch (err){
		console.error(err);
		res.status(500).send('Error interno del servidor');
	}
};

// POST /trabajos/:id/items (agregar combinaciones: modo merge)

export const agregarItems = async (req, res) => {
	const { id } = req.params;
	const { items = [] } = req.body;

	const client = await pool.connect();

	try {
		await client.query('BEGIN');

		//valida que el trabajo exista
		const t = await client.query(`SELECT id_trabajo, usuario_taller_id FROM trabajo_taller WHERE id_trabajo = $1`,[id]);
		if(!t.rowCount){
			await client.query('ROLLBACK');
			return res.status(404).send('Trabajo no encontrado');
		}

		await upsertItems(client, {trabajo_id: id, items, mode: 'merge'});
		await client.query(`UPDATE trabajo_taller SET updated_at = now() WHERE id_trabajo = $1`, [id]);

		const itemsRows = await client.query(
			`SELECT id_trabajo_item, ot_id, equipo_id, conjunto, todos_conjuntos, estado
			FROM trabajo_taller_item
			WHERE trabajo_id = $1
			ORDER BY ot_id, equipo_id, conjunto NULLS FIRST`,
			[id]
		);

		await client.query('COMMIT');

		res.status(201).json({trabajo_id: id, items: itemsRows.rows});
	} catch(err){
		await client.query('ROLLBACK');
		console.error(err);
		res.status(500).send('Error al agregar items');
	} finally {
		client.release();
	}
};

// DELETE /trabajos/:id/items (borrar por filtro) query: ot_id, equipo_id, conjunto?

export const eliminarItems = async (req, res) => {
	const { id } = req.params; //trabajo_id
	const { ot_id, equipo_id, conjunto } = req.query;

	if (!ot_id || !equipo_id) return res.status(400).send('ot_id y equipo_id son obligatorios');

	try {
		const params = [id, ot_id, equipo_id];

		let sql = `DELETE FROM trabajo_taller_item WHERE trabajo_id = $1 AND ot_id = $2 AND equipo_id = $3`;

		if (conjunto === '_ALL_') {
			sql += ` AND todos_conjuntos IS TRUE`;
		} else if (conjunto) {
			sql += ` AND conjunto = $4 AND todos_conjuntos IS FALSE`;
			params.push(conjunto);
		}		
		const r = await pool.query(sql, params);
		await pool.query(`UPDATE trabajo_taller SET updated_at = now() WHERE id_trabajo = $1`, [id]);
		res.json({ borrados: r.rowCount});
	} catch (err){
		console.error(err);
		res.status(500).send('Error interno del servidor');
	}
};

// GET /trabajos/activas?usuarios=me|<id>&area?=sierra1|sierra2|CNC

// controllers/trabajoTaller.controller.js
export const obtenerActivas = async (req, res) => {
  try {
    const uParam = req.query.usuario; // "me" o id
    const authId =
      req.usuario?.id_usuario ??
      req.usuario?.id ??
      req.usuario?.sub ??
      null;

    const usuario = uParam === 'me' ? authId : Number(uParam);
    if (!usuario) {
      return res.status(400).send('Parámetro usuario requerido (o usa usuario=me con auth).');
    }

    const area = req.query.area;

    const incluirCompletados = String(req.query.incluirCompletados || '').toLowerCase() === 'true';
    const estados = incluirCompletados
    ? ['pendiente','en_progreso','completado']
    : ['pendiente','en_progreso'];

    // 1) Cabeceras activas del operario (y opcionalmente por área)
    const cab = await pool.query(
      `SELECT id_trabajo, usuario_taller_id, area, estado, created_at, updated_at
         FROM trabajo_taller
        WHERE usuario_taller_id = $1
          AND estado = ANY($${area ? 3 : 2}::text[])
          ${area ? `AND area = $2` : ``}
        ORDER BY created_at DESC`,
      area ? [usuario, area, estados] : [usuario, estados]
    );

    if (!cab.rowCount) return res.json({ trabajos: [] });

    // 2) Ítems de esas cabeceras
    const ids = cab.rows.map(r => r.id_trabajo);
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(',');
    const det = await pool.query(
      `SELECT id_trabajo_item, trabajo_id, ot_id, equipo_id, conjunto, todos_conjuntos, estado
         FROM trabajo_taller_item
        WHERE trabajo_id IN (${placeholders})
        ORDER BY trabajo_id, ot_id, equipo_id, conjunto NULLS FIRST`,
      ids
    );

    // 3) Agrupar por trabajo
    const porTrabajo = new Map();
    for (const c of cab.rows) porTrabajo.set(c.id_trabajo, { trabajo: c, items: [] });
    for (const it of det.rows) porTrabajo.get(it.trabajo_id)?.items.push(it);

    return res.json({ trabajos: Array.from(porTrabajo.values()) });
  } catch (err) {
    console.error(err);
    res.status(500).send('Error al obtener asignaciones activas');
  }
};

// controllers/trabajoTaller.controller.js
export async function recalcularEstadosPorCambioPMT({ ot_id, equipo_id, conjunto = null }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const areasAfectadas = new Set();

    // 1) Buscar trabajos afectados por ese equipo/OT y conjunto
    const qTrabajos = await client.query(
      `SELECT DISTINCT tti.trabajo_id
         FROM trabajo_taller_item tti
         JOIN trabajo_taller tt ON tt.id_trabajo = tti.trabajo_id
        WHERE tti.equipo_id = $1
          AND tti.ot_id = $2
          AND (tti.todos_conjuntos = TRUE OR tti.conjunto = $3)
          AND tt.estado <> 'cancelado'`,
      [equipo_id, ot_id, conjunto]
    );

    // 2) Para cada trabajo, recalcular todos sus items
    for (const row of qTrabajos.rows) {
      const trabajoId = row.trabajo_id;

      const cabArea = await client.query(
        `SELECT area FROM trabajo_taller WHERE id_trabajo = $1`,
        [trabajoId]
      );
      if(cabArea.rowCount) areasAfectadas.add(cabArea.rows[0].area);

      const items = await client.query(
        `SELECT id_trabajo_item, ot_id, equipo_id, conjunto, todos_conjuntos
           FROM trabajo_taller_item
          WHERE trabajo_id = $1`,
        [trabajoId]
      );

      for (const it of items.rows) {
        // Totales REQUERIDO/CORTADO del alcance del item
        const agg = await client.query(
          `SELECT
              COALESCE(SUM(p.requerido),0) AS req,
              COALESCE(SUM(p.cortado),0)  AS cort
             FROM pmt p
             JOIN listado l  ON l.id_listado = p.id_listado
             JOIN equipo  e  ON e.id_equipo  = l.id_equipo
            WHERE e.id_equipo = $1          -- equipo del item
              AND e.id_ot     = $2          -- OT del item
              AND p.material IN ('M','F')
              AND ($3::boolean OR p.conjunto = $4)`,
          [it.equipo_id, it.ot_id, it.todos_conjuntos, it.conjunto]
        );

        const req  = Number(agg.rows[0].req);
        const cort = Number(agg.rows[0].cort);

        let nuevo = 'pendiente';
        if (req > 0 && cort >= req) nuevo = 'completado';
        else if (cort > 0)          nuevo = 'en_progreso';

        await client.query(
          `UPDATE trabajo_taller_item
              SET estado = $2
            WHERE id_trabajo_item = $1
              AND estado <> 'cancelado'`,
          [it.id_trabajo_item, nuevo]
        );
      }

      // 3) Subir estado a cabecera y tocar updated_at
      const cab = await client.query(
        `SELECT
           COUNT(*)                                    AS total,
           COUNT(*) FILTER (WHERE estado='completado') AS comp,
           COUNT(*) FILTER (WHERE estado='pendiente')  AS pend
         FROM trabajo_taller_item
        WHERE trabajo_id = $1`,
        [trabajoId]
      );
      const { total, comp, pend } = cab.rows[0];
      let estadoCab = 'en_progreso';
      if (Number(comp) === Number(total) && Number(total) > 0) estadoCab = 'completado';
      else if (Number(pend) === Number(total))                 estadoCab = 'pendiente';

      await client.query(
        `UPDATE trabajo_taller
            SET estado = CASE WHEN estado IN ('pausado','cancelado') THEN estado ELSE $2 END,
                updated_at = now()
          WHERE id_trabajo = $1`,
        [trabajoId, estadoCab]
      );
    }

    await client.query('COMMIT');
    return Array.from(areasAfectadas);
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('[recalcularEstadosPorCambioPMT] error:', e);
    return null;
  } finally {
    client.release();
  }
}

export const syncPorPMT = async (req, res) => {
  try {
    const { ot_id, equipo_id, conjunto } = req.body;

    // 1) Recalcula estados y obtén las áreas afectadas (sierra1/sierra2/CNC)
    const areas = await recalcularEstadosPorCambioPMT({
      ot_id: Number(ot_id),
      equipo_id: Number(equipo_id),
      conjunto: conjunto ?? null
    });

    // 2) Si no vino nada, avisa a ambas sierras como fallback
    const areasToNotify = Array.isArray(areas) && areas.length ? areas : ['sierra1','sierra2'];

    // 3) Emitir a sockets: primero estado de trabajo, luego la actualización fina de tabla PMT
    if (req.io) {
      for (const a of areasToNotify) {
        req.io.to(`area:${a}`).emit('trabajo.update', { area: a });
        req.io.emit('pmt.update', {
          area: a,
          ot_id: Number(ot_id),
          equipo_id: Number(equipo_id),
          conjunto: conjunto ?? null
        });
      }
    }

    return res.json({ ok: true });
  } catch (e) {
    console.error('[syncPorPMT] error:', e);
    return res.status(500).send('No se pudo sincronizar PMT');
  }
};


