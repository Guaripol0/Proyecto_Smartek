// controllers/cotizPlanchas.controller.js
import pool  from "../db.js";

// POST /cotizacion/planchas  (bulk)
export const crearPlanchas = async (req, res) => {
  const { items = [] } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ ok: false, error: "items vacío" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const created = [];

    for (const it of items) {
      const id_ot         = Number(it.id_ot);
      const id_equipo     = it.id_equipo != null ? Number(it.id_equipo) : null;
      const espesor_label = String(it.espesor_label || "").trim();
      const ancho         = Number(it.ancho_mm);
      const alto          = Number(it.alto_mm);
      const cantidad      = Number(it.cantidad);
      const ids           = Array.isArray(it.ids_pmt) ? it.ids_pmt.map(Number).filter(Number.isFinite) : [];
     
      if (!id_ot || !espesor_label || !ancho || !alto || !cantidad) {
        throw new Error("Faltan campos requeridos en item de plancha");
      }

      const { rows } = await client.query(
        `INSERT INTO cotiz_plancha
           (id_ot, id_equipo, espesor_label, ancho_mm, alto_mm, cantidad, ids_pmt, estado, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'abierta', now())
         RETURNING *`,
        [id_ot, id_equipo, espesor_label, ancho, alto, cantidad, ids]
      );
      const row = rows[0];
      created.push(row);

      if (ids.length) {
        await pool.query(`
        UPDATE pmt
           SET estado_compra = 'En cotización'
         WHERE id_pmt = ANY($1::int[])
      `, [ids]);
      }
    }

    await client.query("COMMIT");
    res.json({ ok: true, data: created });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("crearPlanchas:", e);
    return res.status(500).json({ ok: false, error: e.message || "Error" });
  } finally {
    client.release();
  }
};

// GET /cotizacion/planchas?id_ot=&id_equipo=&estado=abierta
export const listarPlanchas = async (req, res) => {
  const { id_ot, id_equipo, estado = 'abierta' } = req.query || {};
  try {
    const { rows } = await pool.query(
      `
      WITH d_valid AS (
        SELECT d.*
        FROM oc_detalle d
        JOIN oc o
          ON o.id_oc = d.id_oc
         AND COALESCE(o.estado,'') <> 'Anulada'  -- solo OCs vigentes
        WHERE d.unidad = 'plancha'
      )
      SELECT
        cp.id_cotiz_plancha,
        cp.id_ot,
        cp.id_equipo,
        cp.espesor_label,
        cp.ancho_mm,
        cp.alto_mm,
        cp.cantidad,                      -- cantidad requerida original
        cp.ids_pmt,
        cp.estado,                        -- 'abierta' | 'cerrada'
        COALESCE(SUM(dv.cantidad), 0) AS comprado,
        GREATEST(cp.cantidad - COALESCE(SUM(dv.cantidad),0), 0) AS pendiente
      FROM cotiz_plancha cp
      LEFT JOIN d_valid dv
        ON dv.id_item = cp.id_cotiz_plancha
      WHERE ($1::int  IS NULL OR cp.id_ot     = $1::int)
        AND ($2::int  IS NULL OR cp.id_equipo = $2::int)
        AND ($3::text IS NULL OR cp.estado    = $3::text)
      GROUP BY cp.id_cotiz_plancha
      HAVING GREATEST(cp.cantidad - COALESCE(SUM(dv.cantidad),0), 0) > 0
      ORDER BY cp.id_cotiz_plancha ASC
      `,
      [id_ot || null, id_equipo || null, estado || null]
    );
    res.json({ ok: true, data: rows });
  } catch (e) {
    console.error(e);
    res.status(500).send('Error al obtener planchas');
  }
};


// PUT /cotizacion/planchas/:id
export const actualizarPlancha = async (req, res) => {
  const id = Number(req.params.id);
  const {
    ancho_mm = null,
    alto_mm = null,
    cantidad = null,
    espesor_label = null,
  } = req.body || {};

  const q = `
    UPDATE cotiz_plancha
       SET ancho_mm      = COALESCE($2, ancho_mm),
           alto_mm       = COALESCE($3, alto_mm),
           cantidad      = COALESCE($4, cantidad),
           espesor_label = COALESCE($5, espesor_label)
     WHERE id_cotiz_plancha=$1 AND estado='abierta'
     RETURNING *`;

  const { rows } = await pool.query(q, [
    id,
    ancho_mm !== null ? Number(ancho_mm) : null,
    alto_mm !== null ? Number(alto_mm) : null,
    cantidad !== null ? Number(cantidad) : null,
    espesor_label !== null ? String(espesor_label) : null,
  ]);

  res.json({ ok: true, data: rows[0] || null });
};

// PUT /cotizacion/planchas/:id/cerrar
export const cerrarPlancha = async (req, res) => {
  const id = Number(req.params.id);
  const { id_oc = null } = req.body || {};

  const q = `
    UPDATE cotiz_plancha
       SET estado='cerrada',
           cerrada_por_oc_id = COALESCE($2, cerrada_por_oc_id)
     WHERE id_cotiz_plancha=$1
     RETURNING *`;

  const { rows } = await pool.query(q, [id, id_oc ? Number(id_oc) : null]);
  res.json({ ok: true, data: rows[0] || null });
};

export const getEstadoPlanchasPorEquipo = async (req, res) => {
  const id_equipo = Number(req.params.id_equipo);
  try {
    const q = `
      WITH p AS (
        SELECT
          REGEXP_REPLACE(UPPER(p.caracteristicas),
            '.*?(PL\\s*[0-9]+(?:\\.[0-9]+)?)\\b.*', '\\1') AS espesor_label,
          COALESCE(p.estado_compra, 'Sin cotizar') AS estado_compra
        FROM pmt p
        JOIN listado l ON l.id_listado = p.id_listado   
        WHERE l.id_equipo = $1 AND UPPER(p.material) = 'L'
      )
      SELECT espesor_label,
             MAX(CASE
                   WHEN estado_compra='Recibido'      THEN 4
                   WHEN estado_compra='Comprado'      THEN 3
                   WHEN estado_compra='En cotización' THEN 2
                   ELSE 1
                 END) AS score
      FROM p
      GROUP BY espesor_label;
    `;
    const { rows } = await pool.query(q, [id_equipo]);
    const decode = s => s===4?'Recibido':s===3?'Comprado':s===2?'En cotización':'Sin cotizar';
    res.json(rows.map(r => ({ espesor_label: r.espesor_label, estado: decode(Number(r.score)) })));
  } catch (e) {
    console.error(e);
    res.status(500).send('Error obteniendo estado de planchas');
  }
};


