import pool from "../db.js";
const ESTADOS_TRABAJO = new Set(['pendiente', 'en_progreso', 'pausado', 'en_revision', 'completado', 'cancelado']);
const ESTADOS_ITEMS = new Set(['pendiente', 'en_progreso', 'completado', 'cancelado']);

async function ensureTrabajoActivo(client, { usuario_taller_id, area, creado_por}){
  try{
    const ins = await client.query(
      `INSERT INTO trabajo_taller (usuario_taller_id, area, estado, creado_por)
      VALUES ($1, $2, 'pendiente', $3)
      RETURNING id_trabajo`,
      [usuario_taller_id, area, creado_por]
    );
    return ins.rows[0].id_trabajo;
  } catch (err){
    throw err;
  }
}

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



export const upsertTrabajo = async (req, res) => {
	const client = await pool.connect();
	try{
		const { usuario_taller_id, area, items = [], mode = 'replace'} = req.body;
		
		if (!usuario_taller_id || !area) return res.status(400).send('usuario_taller_id y area son obligatorios');

		await client.query('BEGIN');

    const itemsFiltrados = [];
    const itemsCompletados = [];

    const getNombres = async (ot_id, equipo_id) => {
      const r = await client.query(
        `SELECT o.ot, e.nro_equipo 
         FROM ot o 
         JOIN equipo e ON e.id_ot = o.id_ot 
         WHERE o.id_ot = $1 AND e.id_equipo = $2`,
        [ot_id, equipo_id]
      );
      if (r.rows.length > 0) {
        return { ot: r.rows[0].ot, equipo: r.rows[0].nro_equipo };
      }
      return { ot: ot_id, equipo: equipo_id }; 
    };

    for (const item of items){
      const {ot_id, equipo_id, todos_conjuntos, conjuntos} =item;
      if(!ot_id || !equipo_id) continue;

      let query, params;
      if(todos_conjuntos){
        query = `
          SELECT COUNT(*) as count
          FROM trabajo_taller_item tti
          JOIN trabajo_taller tt ON tt.id_trabajo = tti.trabajo_id
          WHERE tt.usuario_taller_id = $1
          AND tt.area = $2
          AND tt.estado = 'completado'
          AND tti.ot_id = $3
          AND tti.equipo_id = $4
          AND tti.todos_conjuntos = TRUE
        `;
        params = [usuario_taller_id, area, ot_id, equipo_id];
      } else {
        const conjuntosArr = Array.isArray(conjuntos) ? conjuntos.filter(Boolean) : [];
        if (conjuntosArr.length === 0) continue;

        const conjuntosNoCompletados = [];
        for (const cj of conjuntosArr){
          const check = await client.query(
            `SELECT COUNT(*) as count
            FROM trabajo_taller_item tti
            JOIN trabajo_taller tt ON tt.id_trabajo = tti.trabajo_id
            WHERE tt.usuario_taller_id = $1
            AND tt.area = $2
            AND tt.estado = 'completado'
            AND tti.ot_id = $3
            AND tti.equipo_id = $4
            AND (tti.todos_conjuntos = TRUE OR tti.conjunto = $5)`,
            [usuario_taller_id, area, ot_id, equipo_id, cj]
          );

          if(Number(check.rows[0].count) === 0){
            conjuntosNoCompletados.push(cj);
          } else {
            const nombres = await getNombres(ot_id, equipo_id);
            itemsCompletados.push(`OT ${nombres.ot} - Equipo ${nombres.equipo} - Conjunto ${cj}`);          }
        }

        if(conjuntosNoCompletados.length > 0){
          itemsFiltrados.push({
            ot_id,
            equipo_id,
            todos_conjuntos: false,
            conjuntos: conjuntosNoCompletados
          });
        }
        continue;
      }

      const check = await client.query(query, params);
      if (Number(check.rows[0].count) === 0){
        itemsFiltrados.push(item);
      } else {
        const nombres = await getNombres(ot_id, equipo_id);
        itemsCompletados.push(
          `OT ${nombres.ot} - Equipo ${nombres.equipo}${todos_conjuntos ? ' - Todos los conjuntos' : ''}`
        );
      }
    }

    if (itemsFiltrados.length === 0){
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'TODOS_ITEMS_COMPLETADOS',
        message: 'Todos los items ya están en trabajos completados',
        itemsCompletados
      });
    }

    await client.query(
      `UPDATE trabajo_taller
      SET estado = 'cancelado', updated_at = now()
      WHERE usuario_taller_id = $1
      AND area = $2
      AND estado IN ('pendiente', 'en_progreso')`,
      [usuario_taller_id, area]
    );

		const creado_por = req.usuario?.id ?? req.usuario?.sub ?? req.body.creado_por ?? usuario_taller_id;
		const trabajo_id = await ensureTrabajoActivo(client, {
			usuario_taller_id, area, creado_por
    });

		await upsertItems(client, {trabajo_id, items: itemsFiltrados, mode});
		await client.query(
      `UPDATE trabajo_taller 
       SET updated_at = now() 
       WHERE id_trabajo = $1`, 
       [trabajo_id]
    );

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
			items: itemsRows.rows,
      itemsCompletados: itemsCompletados.length > 0 ? itemsCompletados : undefined,
      mensaje: itemsCompletados.length > 0
        ? `Trabajo asignado. Se omitieron ${itemsCompletados.length} item(s) ya completado(s).`
        : undefined
		});
	} catch (err) {
		await client.query('ROLLBACK');
		console.error("[upsertTrabajo] code:", err.code, " detail:", err.detail, " message:", err.message);
		return res.status(500).send(err.detail || err.message || "Error al registrar trabajo");
	} finally {
		client.release();
	}
};

export const cambiarEstadoTrabajo = async (req, res) => {
	const { id } = req.params;
	const { estado, forzar = false } = req.body;

	if(!ESTADOS_TRABAJO.has(estado)){ 
    return res.status(400).send('Estado no válido');
  }
    
	try{
    
    const current = await pool.query(
      `SELECT estado FROM trabajo_taller WHERE id_trabajo = $1`,
      [id]
    );

    if(!current.rowCount){
      return res.status(404).send('Trabajo no encontrado');
    }

    const estadoActual = current.rows[0].estado;

    if (!forzar) {
      const transicionesValidas = {
        'pendiente': ['en_progreso', 'cancelado'],
        'en_progreso': ['en_revision', 'pausado', 'cancelado'],
        'en_revision': ['completado', 'en_progreso'],  
        'pausado': ['en_progreso', 'cancelado'],
        'completado': [], 
        'cancelado': []
      };

      if(!transicionesValidas[estadoActual]?.includes(estado)) {
        return res.status(400).json({
          error: 'TRANSICION_INVALIDA',
          message: `No se puede cambiar de "${estadoActual}" a "${estado}"`
        });
      }
    }


		const r = await pool.query(
			`UPDATE trabajo_taller
			    SET estado = $2,
              updated_at = now()
			WHERE id_trabajo = $1
      RETURNING id_trabajo, usuario_taller_id, area, estado, created_at, updated_at`,
			[id, estado]
		);

    const trabajo = r.rows[0];

    if (req.io){
      req.io.to(`area:${trabajo.area}`).emit('trabajo.update', { area: trabajo.area});
    }

    return res.json({ trabajo });
  } catch (err) {
    console.error(err);
    res.status(500).send('Error interno del servidor');
  }
};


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


export const agregarItems = async (req, res) => {
	const { id } = req.params;
	const { items = [] } = req.body;

	const client = await pool.connect();

	try {
		await client.query('BEGIN');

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


export const eliminarItems = async (req, res) => {
	const { id } = req.params;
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


export const obtenerActivas = async (req, res) => {
  try {
    const uParam = req.query.usuario; 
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

    const incluirCompletados = String(
      req.query.incluirCompletados ?? 'false'   
    ).toLowerCase() === 'true';

    const estados = incluirCompletados
      ? ['pendiente', 'en_progreso', 'pausado', 'completado']
      : ['pendiente', 'en_progreso', 'pausado'];

    const cab = await pool.query(
      `SELECT 
         id_trabajo,
         usuario_taller_id,
         area,
         estado, 
         created_at, 
         updated_at,
         EXTRACT(EPOCH FROM updated_at)::bigint as version
         FROM trabajo_taller
        WHERE usuario_taller_id = $1
          AND estado = ANY($${area ? 3 : 2}::text[])
          ${area ? `AND area = $2` : ``}
        ORDER BY created_at DESC`,
      area ? [usuario, area, estados] : [usuario, estados]
    );

    if (!cab.rowCount) return res.json({ trabajos: [] });

    const ids = cab.rows.map(r => r.id_trabajo);
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(',');
    const det = await pool.query(
      `SELECT id_trabajo_item, trabajo_id, ot_id, equipo_id, conjunto, todos_conjuntos, estado
         FROM trabajo_taller_item
        WHERE trabajo_id IN (${placeholders})
        ORDER BY trabajo_id, ot_id, equipo_id, conjunto NULLS FIRST`,
      ids
    );

    const porTrabajo = new Map();
    for (const c of cab.rows) porTrabajo.set(c.id_trabajo, { trabajo: c, items: [] });
    for (const it of det.rows) porTrabajo.get(it.trabajo_id)?.items.push(it);

    return res.json({ trabajos: Array.from(porTrabajo.values()) });
  } catch (err) {
    console.error(err);
    res.status(500).send('Error al obtener asignaciones activas');
  }
};


export async function recalcularEstadosPorCambioPMT({ ot_id, equipo_id, conjunto = null }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const areasAfectadas = new Set();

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
      if (Number(pend) === Number(total)) estadoCab = 'pendiente';


      await client.query(
        `UPDATE trabajo_taller
            SET estado = CASE 
              WHEN estado IN ('pausado','cancelado') THEN estado 
              WHEN estado = 'completado' THEN 'en_progreso'  -- Si supervisor modifica, vuelve a en_progreso
              ELSE $2 
            END,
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

    const areas = await recalcularEstadosPorCambioPMT({
      ot_id: Number(ot_id),
      equipo_id: Number(equipo_id),
      conjunto: conjunto ?? null
    });

    const areasToNotify = Array.isArray(areas) && areas.length ? areas : ['sierra1','sierra2'];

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

export const obtenerCompletados = async (req, res) => {
  try {
    const { area, fecha_desde, fecha_hasta, limit = 50 } = req.query;
    
    const filtros = [];
    const valores = [];

    filtros.push(`tt.estado = 'completado'`);

    if (area) {
      filtros.push(`tt.area = $${valores.length + 1}`);
      valores.push(area);
    }

    if (fecha_desde){
      filtros.push(`DATE(tt.updated_at) >= $${valores.length + 1}`);
      valores.push(fecha_desde);
    }

    if (fecha_hasta){
      filtros.push(`DATE(tt.updated_at) <= $${valores.length + 1}`);
      valores.push(fecha_hasta);
    }

    const whereSql = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';

    const cab = await pool.query(
      `SELECT
        tt.id_trabajo,
        tt.usuario_taller_id,
        u.nombre_usuario,
        tt.area,
        tt.estado,
        tt.created_at,
        tt.updated_at
      FROM trabajo_taller tt
      JOIN usuario u ON u.id_usuario = tt.usuario_taller_id
      ${whereSql}
      ORDER BY tt.updated_at DESC
      LIMIT $${valores.length + 1}`,
      [...valores, limit]
    );

    if (!cab.rowCount) return res.json({ trabajos: [] });

    const ids = cab.rows.map(r => r.id_trabajo);
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(',');

    const det = await pool.query(
      `SELECT
        tti.id_trabajo_item,
        tti.trabajo_id,
        tti.ot_id,
        tti.equipo_id,
        tti.conjunto,
        tti.todos_conjuntos,
        tti.estado,
        o.ot as ot_numero,
        e.nro_equipo
      FROM trabajo_taller_item tti
      JOIN equipo e ON e.id_equipo = tti.equipo_id
      JOIN ot o ON o.id_ot = tti.ot_id
      WHERE tti.trabajo_id IN (${placeholders})
      ORDER BY tti.trabajo_id, tti.ot_id, tti.equipo_id, tti.conjunto NULLS FIRST`,
     ids
    );

    const porTrabajo = new Map();
    for (const c of cab.rows){
      porTrabajo.set(c.id_trabajo, {
        trabajo: { 
          ...c, 
          area_legible: c.area === 'sierra1' ? 'Sierra 1':
                        c.area === 'sierra2' ? 'Sierra 2':
                        c.area === 'CNC' ? 'CNC': c.area
        },
        items: []
      });
    }
    for (const it of det.rows) {
      porTrabajo.get(it.trabajo_id)?.items.push(it);
    }

    return res.json({ trabajos: Array.from(porTrabajo.values()) });
  } catch (err){
    console.error(err);
    res.status(500).send('Error al obtener trabajos completados');
  }
};


