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
      const {
        id_ot,
        id_equipo = null,
        espesor_label,
        ancho_mm,
        alto_mm,
        cantidad,
        ids_pmt = [],
      } = it || {};

      if (!id_ot || !espesor_label || !ancho_mm || !alto_mm || !cantidad) {
        throw new Error("Faltan campos requeridos en item de plancha");
      }

      const q = `
        INSERT INTO cotiz_plancha
          (id_ot, id_equipo, espesor_label, ancho_mm, alto_mm, cantidad, ids_pmt)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        RETURNING *`;
      const { rows } = await client.query(q, [
        Number(id_ot),
        id_equipo ? Number(id_equipo) : null,
        String(espesor_label),
        Number(ancho_mm),
        Number(alto_mm),
        Number(cantidad),
        ids_pmt.map(Number),
      ]);
      created.push(rows[0]);
    }

    await client.query("COMMIT");
    res.json({ ok: true, data: created });
  } catch (e) {
    await client.query("ROLLBACK");
    res.status(400).json({ ok: false, error: e.message });
  } finally {
    client.release();
  }
};

// GET /cotizacion/planchas?id_ot=&id_equipo=&estado=abierta
export const listarPlanchas = async (req, res) => {
  const id_ot = req.query.id_ot ? Number(req.query.id_ot) : null;
  const id_equipo = req.query.id_equipo ? Number(req.query.id_equipo) : null;
  const estado = req.query.estado || "abierta";

  const q = `
    SELECT *
    FROM cotiz_plancha
    WHERE ($1::int  IS NULL OR id_ot=$1)
      AND ($2::int  IS NULL OR id_equipo=$2)
      AND ($3::text IS NULL OR estado=$3)
    ORDER BY created_at ASC`;

  const { rows } = await pool.query(q, [id_ot, id_equipo, estado]);
  res.json({ ok: true, data: rows });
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
