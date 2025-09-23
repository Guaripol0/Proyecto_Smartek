import pool  from "../db.js";

const validTipos = new Set(["pmt", "perno", "componente"]);

const mapTabla = {
  pmt:        { table: "pmt",        idcol: "id_pmt" },
  perno:      { table: "pernos",     idcol: "id_pernos" },
  componente: { table: "componente", idcol: "id_componente" },
};

async function updateEstadoMasivo(client, tipo, ids, estado) {
  const t = mapTabla[tipo];
  if (!t || !ids || !ids.length) return;
  await client.query(
    `UPDATE ${t.table} SET estado_compra = $1 WHERE ${t.idcol} = ANY($2::int[])`,
    [estado, ids.map(Number)]
  );
}


export const crearOC = async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      numero_oc,
      id_proveedor,
      fecha_compra,
      moneda = "CLP",
      observacion = null,
      items = [],
    } = req.body || {};

    // Validaciones mínimas
    if (!numero_oc || !id_proveedor || !fecha_compra || !Array.isArray(items) || items.length === 0) {
      return res.status(400).send("Faltan datos: numero_oc, id_proveedor, fecha_compra, items[]");
    }

    await client.query("BEGIN");

    // Inserta cabecera
    const { rows: ocRows } = await client.query(
      `INSERT INTO oc (numero_oc, id_proveedor, fecha_compra, moneda, observacion)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id_oc, numero_oc`,
      [numero_oc, id_proveedor, fecha_compra, moneda, observacion]
    );
    const oc = ocRows[0];
    const toUpdate = { pmt: new Set(), perno: new Set(), componente: new Set() };
    for (const it of items) {
      const {
        tipo, id_item, ids_asociados,
        ot = "", equipo = "", categoria = "", mat_o_caract = "", unidad = "",
        cantidad, precio_unit, kg_total
      } = it || {};

      if (!validTipos.has(tipo)) {
        throw new Error(`Tipo inválido: ${tipo}`);
      }
      const qty = Number(cantidad);
      const pu  = Number(precio_unit);
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error(`Cantidad inválida: ${cantidad}`);
      }
      if (!Number.isFinite(pu) || pu < 0) {
        throw new Error(`Precio unitario inválido: ${precio_unit}`);
      }
      let idItemForLine = id_item ?? null;
      if ((idItemForLine == null || idItemForLine === "") && Array.isArray(ids_asociados) && ids_asociados.length > 0) {
        idItemForLine = Number(ids_asociados[0]);
      }
      if (idItemForLine == null || idItemForLine === "" || Number.isNaN(Number(idItemForLine))) {
        throw new Error(`id_item faltante en línea ${JSON.stringify(it)}`);
      }

      let kg_unitario = null;
      if (kg_total != null && kg_total !== "") {
        const kgt = Number(kg_total);
        if (Number.isFinite(kgt) && kgt > 0) {
          kg_unitario = kgt / qty;
        }
      }

			const { rows: detRows } = await client.query(
				`INSERT INTO oc_detalle
					(id_oc, tipo, id_item, ot, equipo, categoria, mat_o_caract, unidad, cantidad, precio_unit, kg_unitario)
				VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
				RETURNING id_detalle`,
				[ oc.id_oc, tipo, idItemForLine, ot, equipo, categoria, mat_o_caract, unidad, qty, pu, kg_unitario ]
			);

			const id_detalle = detRows[0].id_detalle;

			// ids_asociados: array de ids reales (p.ej. todos los PMT que cubre esta línea)
if (Array.isArray(ids_asociados) && ids_asociados.length) {
  for (const realId of ids_asociados) {
    await client.query(
      `INSERT INTO oc_detalle_item(id_detalle, tipo, id_item)
       VALUES ($1,$2,$3)
       ON CONFLICT DO NOTHING`,
      [id_detalle, tipo, Number(realId)]
    );
    toUpdate[tipo].add(Number(realId));  // acumula para update masivo
  }
} else if (id_item) {
  // también guardamos la 1-a-1 si vino id_item
  await client.query(
    `INSERT INTO oc_detalle_item(id_detalle, tipo, id_item)
     VALUES ($1,$2,$3)
     ON CONFLICT DO NOTHING`,
    [id_detalle, tipo, Number(id_item)]
  );
  toUpdate[tipo].add(Number(id_item));
}


      if (Array.isArray(ids_asociados) && ids_asociados.length > 0) {
        ids_asociados.forEach(id => toUpdate[tipo].add(Number(id)));
      } else {
        toUpdate[tipo].add(Number(idItemForLine));
      }
    }

		await updateEstadoMasivo(client, 'pmt',        Array.from(toUpdate.pmt),        'Comprado');
await updateEstadoMasivo(client, 'perno',      Array.from(toUpdate.perno),      'Comprado');
await updateEstadoMasivo(client, 'componente', Array.from(toUpdate.componente), 'Comprado');



    await client.query("COMMIT");
    res.status(201).json({ id_oc: oc.id_oc, numero_oc: oc.numero_oc });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error(e);
    res.status(500).send("Error al crear la Orden de Compra");
  } finally {
    client.release();
  }
};


export const crearRecepciones = async (req, res) => {
  const { id_oc } = req.params;
  const { recepciones = [] } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const r of recepciones) {
      const { id_detalle, fecha, documento = null, obs = null, recepcionado_por = null } = r;

      // A) cabecera
      const { rows: rec } = await client.query(
        `INSERT INTO oc_recepcion(id_detalle, fecha, documento, obs, recepcionado_por)
         VALUES ($1,$2,$3,$4,$5)
         RETURNING id_recep`,
        [id_detalle, fecha, documento, obs, recepcionado_por]
      );
      const id_recep = rec[0].id_recep;

      // B) líneas por ítem (si no viene items, aplicamos a todos los ítems asociados al detalle)
      let items = Array.isArray(r.items) ? r.items : null;
      if (!items || items.length === 0) {
        const { rows } = await client.query(
          `SELECT tipo, id_item
             FROM oc_detalle_item
            WHERE id_detalle = $1`,
          [id_detalle]
        );
        // por defecto, si no envías cantidad por ítem, NO insertamos nada; envíala desde el front
        // o decide aquí una regla (p.ej., 1 barra por ítem):
        items = rows.map(x => ({ tipo: x.tipo, id_item: x.id_item, cantidad: 1 }));
      }

      for (const it of items) {
        if (!validTipos.has(it.tipo)) continue;
        const cant = Number(it.cantidad) || 0;
        if (!it.id_item || cant <= 0) continue;

        await client.query(
          `INSERT INTO oc_recepcion_item(id_recep, tipo, id_item, cantidad)
           VALUES ($1,$2,$3,$4)`,
          [id_recep, it.tipo, Number(it.id_item), cant]
        );
        // No necesitamos actualizar estados aquí: el TRIGGER lo hace automáticamente
      }
    }

    await client.query('COMMIT');
    res.status(201).json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error(e);
    res.status(500).send(e.message || 'Error al registrar recepciones');
  } finally {
    client.release();
  }
};

