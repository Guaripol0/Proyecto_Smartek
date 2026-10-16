import pool from "../db.js";
import ExcelJS from "exceljs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs/promises";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileP = promisify(execFile);

const validTipos = new Set(["pmt", "perno", "componente", "plancha"]);
const validTiposOC = new Set(["material", "servicio", "importacion"]);

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const CURRENT_TEMPLATE_VER = "oc-v2025-10";
export const CURRENT_TEMPLATE_VER_SERVICIO = "oc-servicio-v2025-10";
const TEMPLATE_OC_VERSIONS = {
  "oc-v2025-10": path.join(__dirname, "..", "plantillas", "OC.xlsx"),
  "oc-servicio-v2025-10": path.join(__dirname, "..", "plantillas", "OC_Servicio.xlsx"),
}

function getTemplatePath(ver) {
  return TEMPLATE_OC_VERSIONS[ver] || TEMPLATE_OC_VERSIONS["oc-v2025-10"];
}

function normalizeDir(key) {
  const k = String(key || "").toLowerCase();
  if (k === "coronel") return "taller_1";      
  if (k === "los_angeles") return "taller_2"; 
  return k;
}

const SOFFICE = process.env.LIBREOFFICE_PATH
  || (process.platform === "win32"
    ? "C:\\\\Program Files\\\\LibreOffice\\\\program\\\\soffice.exe"
    : "/usr/bin/soffice");

const ddmmyyyy = (v) => {
  if (!v) return "-";
  if (v instanceof Date) {
    const d = String(v.getDate()).padStart(2, "0");
    const m = String(v.getMonth() + 1).padStart(2, "0");
    const y = v.getFullYear();
    return `${d}-${m}-${y}`;
  }
  const s = String(v);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const dt = new Date(v);
  if (!Number.isNaN(dt.getTime())) return ddmmyyyy(dt);
  return s;
};

const sanitizeFilename = (s) =>
  String(s || "").normalize("NFKD").replace(/[^\w\s.-]/g, "").replace(/\s+/g, " ").trim();

const mapTabla = {
  pmt: { table: "pmt", idcol: "id_pmt" },
  perno: { table: "pernos", idcol: "id_pernos" },
  componente: { table: "componente", idcol: "id_componente" },
};

const DIRECCIONES = {
  taller_1: {
    alias: "Taller 1",
    linea1: "Avda. Carbonífera #947 LT 3 MZ 4, Parque Ind. Coronel",
    comuna: "Coronel",
    ciudad: "Concepción",
    region: "VIII Región",
  },
  taller_2: {
    alias: "Taller 2",
    linea1: "Avda. Rossini Parcela 23, Villa Italia, Coronel",
    comuna: "Coronel",
    ciudad: "Concepción",
    region: "VIII Región",
  },
};

async function updateEstadoMasivo(client, tipo, ids, estado) {
  const t = mapTabla[tipo];
  if (!t || !ids || !ids.length) return;
  await client.query(
    `UPDATE ${t.table} SET estado_compra = $1 WHERE ${t.idcol} = ANY($2::int[])`,
    [estado, ids.map(Number)]
  );
}

const roundCLP = (v) => Math.round(Number(v) || 0);

function padSeq(n) {
  return String(n).padStart(3, "0");
}

function ymFromDateStr(dateStr) {
  const [y, m] = dateStr.split("-");
  return `${y}-${m}`;
}

async function nextMonthlyOcSeq(client, ym) {
  const q = `
    INSERT INTO oc_month_seq (ym, last_seq)
    VALUES ($1, 1)
    ON CONFLICT (ym)
    DO UPDATE SET last_seq = oc_month_seq.last_seq + 1
    RETURNING last_seq;
  `;
  const { rows } = await client.query(q, [ym]);
  return rows[0].last_seq; 
}

function buildNumeroOC(fechaCompra, seq) {
  const ym = ymFromDateStr(fechaCompra); 
  return `${ym}${padSeq(seq)}`; 
}

export const crearOC = async (req, res) => {
  const planchasTocadas = new Set();
  const client = await pool.connect();
  try {
    const { 
      id_proveedor, 
      fecha_compra, 
      fecha_entrega = null,
      num_cotizacion = null, 
      forma_pago = null,
      items = [], 
      dir_key: dir_key_raw = "coronel",
      usar_template_servicio = false 
    } = req.body || {};
    
    if (!id_proveedor || !fecha_compra || !Array.isArray(items) || items.length === 0) {
      return res.status(400).send("Faltan datos: id_proveedor, fecha_compra, items[]");
    }

    await client.query("BEGIN");

    const ym = ymFromDateStr(fecha_compra);
    const seq = await nextMonthlyOcSeq(client, ym);
    const numero_oc = buildNumeroOC(fecha_compra, seq);

    const { rows: ocRows } = await client.query(
      `INSERT INTO oc (numero_oc, id_proveedor, fecha_compra, num_cotizacion, neto, iva_rate, iva_monto, total)
       VALUES ($1,$2,$3,$4, 0, 0.19, 0, 0)
       RETURNING id_oc, numero_oc`,
      [numero_oc, id_proveedor, fecha_compra, num_cotizacion]
    );
    const oc = ocRows[0];

    let sumNeto = 0;

    for (const it of items) {
      const {
        tipo, id_item, ids_asociados,
        ot = "", equipo = "", categoria = "", mat_o_caract = "", unidad = "",
        cantidad, precio_unit, kg_total,
        ancho_mm = null, alto_mm = null, espesor_label = null, ref_cotiz_plancha = null,
        largo_tira_mm = null
      } = it || {};

      let idItemForLine = id_item ?? null;

      const isPlancha = (unidad === 'plancha') && Number(ref_cotiz_plancha);
      if (isPlancha) {
        idItemForLine = Number(ref_cotiz_plancha);
      }

      if (isPlancha) {
        const a = Number(ancho_mm), b = Number(alto_mm);
        if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
          await client.query("ROLLBACK");
          return res.status(400).send("Dimensiones de plancha inválidas (deben ser > 0).");
        }
      }

      if (!validTipos.has(tipo)) throw new Error(`Tipo inválido: ${tipo}`);

      const qty = Number(cantidad);
      const pu = Number(precio_unit);
      if (!Number.isFinite(qty) || qty <= 0) throw new Error(`Cantidad inválida: ${cantidad}`);
      if (!Number.isFinite(pu) || pu < 0) throw new Error(`Precio unitario inválido: ${precio_unit}`);

      if ((idItemForLine == null || idItemForLine === "") && Array.isArray(ids_asociados) && ids_asociados.length > 0) {
        idItemForLine = Number(ids_asociados[0]);
      }
      if (idItemForLine == null || idItemForLine === "" || Number.isNaN(Number(idItemForLine))) {
        throw new Error(`id_item faltante en línea ${JSON.stringify(it)}`);
      }

      let kg_unitario = null;
      if (kg_total != null && kg_total !== "") {
        const kgt = parseFloat(String(kg_total).replace(",", "."));
        if (Number.isFinite(kgt) && kgt > 0) kg_unitario = kgt / qty;
      }

      const { rows: detRows } = await client.query(
        `INSERT INTO oc_detalle
           (id_oc, tipo, id_item, ot, equipo, categoria, mat_o_caract, unidad,
            cantidad, precio_unit, kg_unitario,
            ancho_mm, alto_mm, espesor_label, ref_cotiz_plancha)
         VALUES ($1, $2, $3::int, $4, $5, $6, $7, $8,
                 $9, $10, $11,
                 $12, $13, $14, $15)
         RETURNING id_detalle`,
        [
          oc.id_oc, 'material', idItemForLine, ot, equipo, categoria, mat_o_caract, unidad,
          qty, pu, kg_unitario,
          ancho_mm, alto_mm, espesor_label, ref_cotiz_plancha,
        ]
      );

      const id_detalle = detRows[0].id_detalle;

      if (isPlancha) {
        const { rows: [cp] } = await client.query(
          `SELECT cantidad AS requerido, ids_pmt
             FROM cotiz_plancha
            WHERE id_cotiz_plancha = $1`,
          [idItemForLine]
        );
        const requerido = Number(cp?.requerido || 0);
        const idsPmt = Array.isArray(cp?.ids_pmt) ? cp.ids_pmt : [];

        const { rows: [ac] } = await client.query(
          `SELECT COALESCE(SUM(d.cantidad),0) AS comprado
             FROM oc_detalle d
             JOIN oc o ON o.id_oc = d.id_oc
            WHERE d.unidad = 'plancha'
              AND d.id_item::int = $1::int
              AND COALESCE(o.estado,'') <> 'Anulada'`,
          [idItemForLine]
        );
        const comprado = Number(ac?.comprado || 0);

        planchasTocadas.add(idItemForLine);

        if (idsPmt.length) {
          for (const pmtId of idsPmt) {
            await client.query(
              `INSERT INTO oc_detalle_item (id_detalle, tipo, id_item, cantidad)
               VALUES ($1, 'pmt', $2::int, $3)`,
              [id_detalle, Number(pmtId), qty]
            );
            await client.query(
              `SELECT recompute_estado_compra('pmt', $1::int)`,
              [Number(pmtId)]
            );
          }
        }
      } else {
        let distrib = [];

        if (tipo === 'pmt' && Array.isArray(ids_asociados) && ids_asociados.length > 0) {
          const { rows: pendRows } = await client.query(`
          WITH comprado AS (
            SELECT di.id_item AS id_pmt, COALESCE(SUM(di.cantidad),0) AS comprado
            FROM oc_detalle_item di
            JOIN oc_detalle d ON d.id_detalle = di.id_detalle
            JOIN oc        o ON o.id_oc      = d.id_oc
            WHERE di.tipo = 'pmt'
              AND di.id_item::int = ANY($1::int[])
              AND COALESCE(o.estado,'') <> 'Anulada'
            GROUP BY di.id_item
          ),
          base AS (
            SELECT p.id_pmt,
                   COALESCE(NULLIF(TRIM(p.largo), '')::numeric, 0) AS largo_mm,
                   GREATEST(COALESCE(p.requerido,1), 1)::numeric AS req,
                   COALESCE(c.comprado,0)::numeric AS comprado
            FROM pmt p
            LEFT JOIN comprado c ON c.id_pmt = p.id_pmt
            WHERE p.id_pmt = ANY($1::int[])
          )
          SELECT id_pmt,
                 largo_mm,
                 GREATEST(req - comprado, 0)::numeric AS pendiente_piezas
          FROM base
          ORDER BY largo_mm DESC, id_pmt          
        `, [ids_asociados.map(Number)]);

          const mmPorBarra = (largo_tira_mm && Number(largo_tira_mm) > 0)
            ? Number(largo_tira_mm)
            : 6000;
          let capacidadMM = Math.floor(Number(cantidad) * mmPorBarra);
          for (const r of pendRows) {
            if (capacidadMM <= 0) break;
            const largo = Number(r.largo_mm) || 0;
            let pendPzas = Number(r.pendiente_piezas) || 0;
            if (largo <= 0 || pendPzas <= 0) continue;

            const cubre = Math.min(pendPzas, Math.floor(capacidadMM / largo));
            if (cubre > 0) {
              distrib.push({ id_item: Number(r.id_pmt), cantidad: cubre });
              capacidadMM -= cubre * largo;
            }
          }

        } else if (tipo === 'pmt' && Number.isFinite(Number(idItemForLine))) {
          distrib.push({ id_item: Number(idItemForLine), cantidad: Number(cantidad) });
        } else if (tipo === 'componente' && Number.isFinite(Number(idItemForLine))) {
          distrib.push({ id_item: Number(idItemForLine), cantidad: Number(cantidad) });
        } else if (tipo === 'perno' && Number.isFinite(Number(idItemForLine))) {
          distrib.push({ id_item: Number(idItemForLine), cantidad: Number(cantidad) });
        }

        for (const part of distrib) {
          await client.query(
            `INSERT INTO oc_detalle_item (id_detalle, tipo, id_item, cantidad)
             VALUES ($1, $2, $3::int, $4)`,
            [id_detalle, tipo, part.id_item, part.cantidad]
          );
          await client.query(
            `SELECT recompute_estado_compra($1::text, $2::int)`, 
            [tipo, part.id_item]
          );
        }
      }

      sumNeto += roundCLP(qty * pu);
    }

    for (const idCP of Array.from(planchasTocadas)) {
      const { rows: base } = await client.query(
        `SELECT cantidad, ids_pmt FROM cotiz_plancha WHERE id_cotiz_plancha = $1`,
        [idCP]
      );
      if (!base.length) continue;
      const req = Number(base[0].cantidad || 0);
      const idsPMT = (base[0].ids_pmt || []).map(Number);

      const { rows: tot } = await client.query(
        `SELECT COALESCE(SUM(d.cantidad),0) AS comprado
        FROM oc_detalle d
        JOIN oc o ON o.id_oc = d.id_oc AND COALESCE(o.estado,'') <> 'Anulada'
        WHERE d.unidad='plancha' AND d.id_item::int =$1::int`,
        [idCP]
      );
      const comprado = Number(tot[0]?.comprado || 0);

      let estadoCP = 'abierta';
      if (comprado >= req && req > 0) {
        estadoCP = 'cerrada';
      }

      await client.query(
        `UPDATE cotiz_plancha
        SET estado = $2,
            cerrada_por_oc_id = CASE WHEN $2 = 'cerrada' THEN $3::int ELSE NULL END,
            updated_at = NOW()
        WHERE id_cotiz_plancha = $1`,
        [idCP, estadoCP, oc.id_oc]
      );
      if (idsPMT.length) {
        for (const pmtId of idsPMT) {
          await client.query(
            `SELECT recompute_estado_compra('pmt', $1::int)`,
            [pmtId]
          );
        }
      }
    }

    const iva_rate = 0.19;
    const iva_monto = roundCLP(sumNeto * iva_rate);
    const total = sumNeto + iva_monto;

    const dir_key = normalizeDir(dir_key_raw || "taller_1"); 
    const { rows: provRows } = await client.query(
      `SELECT nombre, rut, contacto, forma_pago FROM proveedor WHERE id_proveedor=$1`,
      [id_proveedor]
    );
    const direccion = (DIRECCIONES[dir_key] || DIRECCIONES.taller_1);
    const proveedorData = provRows[0] || null;
    const snapshot = {
      proveedor: {
        ...proveedorData,
        forma_pago: forma_pago || proveedorData?.forma_pago || null
      },
      direccion,
      num_cotizacion,
      iva_rate
    };
    
    const templateVerToUse = usar_template_servicio ? CURRENT_TEMPLATE_VER_SERVICIO : CURRENT_TEMPLATE_VER;
    
    await client.query(
      `UPDATE oc
      SET neto=$1, iva_rate=$2, iva_monto=$3, total=$4,
          dir_key=$5, template_ver=$6, snapshot=$7, fecha_entrega=$9
      WHERE id_oc=$8`,
      [sumNeto, iva_rate, iva_monto, total, dir_key, templateVerToUse, snapshot, oc.id_oc, fecha_entrega || null]
    );

    await client.query("COMMIT");
    res.status(201).json({ id_oc: oc.id_oc, numero_oc: oc.numero_oc, neto: sumNeto, iva_rate, iva_monto, total });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error(e);
    res.status(500).send("Error al crear la Orden de Compra");
  } finally {
    client.release();
  }
};

export const crearOCServicio = async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      id_proveedor,
      fecha_compra,
      fecha_entrega = null,
      num_cotizacion = null,
      forma_pago = null,
      items = [],
      dir_key: dir_key_raw = "taller_1",
      tipo_oc = "servicio" 
    } = req.body || {};

    if (!['servicio', 'importacion'].includes(tipo_oc)) {
      return res.status(400).send("tipo_oc debe ser 'servicio' o 'importacion'");
    }

    if (!id_proveedor || !fecha_compra || !Array.isArray(items) || items.length === 0){
      return res.status(400).send("Faltan datos: id_proveedor, fecha_compra, items[]");
    }

    await client.query("BEGIN");

    const ym = ymFromDateStr(fecha_compra);
    const seq = await nextMonthlyOcSeq(client, ym);
    const numero_oc = buildNumeroOC(fecha_compra, seq);

    const { rows: ocRows } = await client.query(
     `INSERT INTO oc (numero_oc, id_proveedor, fecha_compra, num_cotizacion, neto, iva_rate, iva_monto, total)
      VALUES ($1, $2, $3, $4, 0, 0.19, 0, 0)
      RETURNING id_oc, numero_oc`,
      [numero_oc, id_proveedor, fecha_compra, num_cotizacion]
    );

    const oc = ocRows[0];

    let sumNeto = 0;

    for (const it of items) {
      const {
        ot_id,
        ot_nombre = "",
        equipo_id,
        equipo_nombre = "",
        descripcion,
        cantidad,
        unidad = "Servicio",
        precio_unit,
      } = it || {};

      const qty = Number(cantidad);
      const pu = Number(precio_unit);

      if(!Number.isFinite(qty) || qty <= 0){
        throw new Error(`Cantidad inválida: ${cantidad}`);
      }
      if(!Number.isFinite(pu) || pu < 0){
        throw new Error(`Precio unitario inválido: ${precio_unit}`);
      }

      await client.query(
       `INSERT INTO oc_detalle
          (id_oc, tipo, id_item, ot, equipo, categoria, mat_o_caract, unidad, cantidad, precio_unit)
        VALUES ($1, $2, NULL, $3, $4, '', $5, $6, $7, $8)`,
        [oc.id_oc, tipo_oc, ot_nombre, equipo_nombre, descripcion, unidad, qty, pu]
      );

      sumNeto += roundCLP(qty * pu);
    }

    const iva_rate = 0.19;
    const iva_monto = roundCLP(sumNeto * iva_rate);
    const total = sumNeto + iva_monto;

    const dir_key = normalizeDir(dir_key_raw || "taller_1");
    const { rows: provRows} = await client.query(
     `SELECT nombre, rut, contacto, forma_pago FROM proveedor WHERE id_proveedor = $1`,
     [id_proveedor]
    );
    const direccion = (DIRECCIONES[dir_key] || DIRECCIONES.taller_1);
    const proveedorData = provRows[0] || null;
    const snapshot = {
      proveedor: {
        ...proveedorData,
        forma_pago: forma_pago || proveedorData?.forma_pago || null
      },
      direccion,
      num_cotizacion,
      iva_rate
    };

    await client.query(
      `UPDATE oc
        SET neto=$1, iva_rate=$2, iva_monto=$3, total=$4,
          dir_key=$5, template_ver=$6, snapshot=$7, fecha_entrega=$9
      WHERE id_oc=$8`,
      [sumNeto, iva_rate, iva_monto, total, dir_key, CURRENT_TEMPLATE_VER_SERVICIO, snapshot, oc.id_oc, fecha_entrega || null]
    );

    await client.query("COMMIT");
    res.status(201).json({
      id_oc: oc.id_oc,
      numero_oc: oc.numero_oc,
      neto: sumNeto,
      iva_rate,
      iva_monto,
      total
    });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error(e);
    res.status(500).send("Error al crear la Orden de Compra de Servicio/Importación");
  } finally {
    client.release();
  }
};


export const crearRecepciones = async (req, res) => {
  const { id_oc } = req.params;
  const { recepciones = [] } = req.body;

  const tiposEspeciales = new Set(['plancha', 'servicio', 'importacion']);
  const tipoParaRecompute = (tipo) => tipo === 'electrico' ? 'componente' : tipo;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const r of recepciones) {
      const { 
        id_detalle, 
        fecha, 
        cantidad:           cantidadRecibida,
        cantidad_rechazada: cantidadRechazadaRaw = null,
        motivo_rechazo      = null,
        documento           = null, 
        tipo_documento      = null,
        obs                 = null, 
        recepcionado_por    = null 
      } = r;

      const cantBody      = Number(cantidadRecibida)     || 0;
      const cantRechazada = Number(cantidadRechazadaRaw) || 0;

      if (cantBody === 0 && cantRechazada === 0) continue;

      const cantidadBarras = cantBody > 0 ? cantBody : 0;

      const { rows: rec } = await client.query(
        `INSERT INTO oc_recepcion(id_detalle, fecha, documento, tipo_documento, obs, recepcionado_por, cantidad_barras, cantidad_rechazada, motivo_rechazo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING id_recep`,
        [id_detalle, fecha, documento, tipo_documento, obs, recepcionado_por, cantidadBarras,
         cantRechazada > 0 ? cantRechazada : null,
         cantRechazada > 0 ? motivo_rechazo : null]
      );
      const id_recep = rec[0].id_recep;

      if (cantBody === 0) continue;

      let items = Array.isArray(r.items) && r.items.length > 0 && r.items[0].tipo
        ? r.items
        : null;

      if (!items) {
        const { rows } = await client.query(
          `SELECT tipo, id_item, cantidad FROM oc_detalle_item WHERE id_detalle = $1`,
          [id_detalle]
        );
        if (rows.length > 0) {
          const { rows: detRows } = await client.query(
            `SELECT cantidad FROM oc_detalle WHERE id_detalle = $1`, [id_detalle]
          );
          const ordenado = Number(detRows[0]?.cantidad || 1);
          const fraccion = ordenado > 0 && cantBody > 0 ? cantBody / ordenado : 1;
          items = rows.map(row => ({
            tipo:     row.tipo,
            id_item:  row.id_item,
            cantidad: Math.max(1, Math.round(Number(row.cantidad) * fraccion))
          }));
        }
      }

      if (!items) {
        const { rows: planchaRows } = await client.query(
          `SELECT d.unidad, d.ref_cotiz_plancha, d.cantidad
           FROM oc_detalle d
           WHERE d.id_detalle = $1 AND d.unidad = 'plancha'`,
          [id_detalle]
        );

        if (planchaRows.length > 0 && planchaRows[0].ref_cotiz_plancha) {
          const idCotizPlancha  = Number(planchaRows[0].ref_cotiz_plancha);
          const cantidadPlancha = cantBody > 0 ? cantBody : Number(planchaRows[0].cantidad);

          await client.query(
            `INSERT INTO oc_recepcion_item(id_recep, tipo, id_item, cantidad)
             VALUES ($1,'plancha',$2,$3)`,
            [id_recep, idCotizPlancha, cantidadPlancha]
          );
          await client.query(
            `SELECT recompute_estado_planchas($1::int)`,
            [idCotizPlancha]
          );
        } else {
          const cantServicio = cantBody > 0 ? cantBody : 1;
          await client.query(
            `INSERT INTO oc_recepcion_item(id_recep, tipo, id_item, cantidad)
             VALUES ($1,'servicio',$2,$3)`,
            [id_recep, id_detalle, cantServicio]
          );
        }
        continue;
      }

      let itemsInsertados = 0;

      for (const it of items) {
        const tipoNormalizado = tipoParaRecompute(it.tipo);
        const esValidoParaRecompute = validTipos.has(tipoNormalizado);
        const esEspecial           = tiposEspeciales.has(it.tipo);

        if (!esValidoParaRecompute && !esEspecial) {
          console.warn(`[crearRecepciones] Tipo desconocido ignorado: "${it.tipo}" en id_detalle=${id_detalle} (OC ${id_oc})`);
          continue;
        }

        const cant = Number(it.cantidad) || 0;
        if (!it.id_item || cant <= 0) {
          console.warn(`[crearRecepciones] Item sin id_item o cantidad=0 ignorado: tipo=${it.tipo}, id_item=${it.id_item}, cant=${cant} (id_detalle=${id_detalle}, OC ${id_oc})`);
          continue;
        }

        await client.query(
          `INSERT INTO oc_recepcion_item(id_recep, tipo, id_item, cantidad)
           VALUES ($1,$2,$3,$4)`,
          [id_recep, it.tipo, Number(it.id_item), cant]
        );
        itemsInsertados++;

        if (it.tipo === 'plancha') {
          await client.query(
            `SELECT recompute_estado_planchas($1::int)`,
            [Number(it.id_item)]
          );
        } else if (esValidoParaRecompute) {
          await client.query(
            `SELECT recompute_estado_recepcion($1::text, $2::int)`,
            [tipoNormalizado, Number(it.id_item)]
          );
        }
      }

      if (itemsInsertados === 0) {
        console.warn(`[crearRecepciones] ADVERTENCIA: id_detalle=${id_detalle} (OC ${id_oc}) generó cabecera de recepción pero 0 items fueron insertados.`);
      }
    }

    await client.query('COMMIT');
    res.status(201).json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error(`[crearRecepciones] ERROR en OC ${id_oc}:`, {
      message: e.message,
      code:    e.code,       
      detail:  e.detail,
      stack:   e.stack
    });
    const esDeadlock = e.code === '40P01';
    res.status(500).json({
      ok:      false,
      error:   esDeadlock
        ? 'Conflicto de concurrencia al registrar la recepción. Intenta nuevamente.'
        : (e.message || 'Error al registrar recepciones'),
      pg_code: e.code || null
    });
  } finally {
    client.release();
  }
};


export const listarOCsParaRecepcion = async (req, res) => {
  try{
    const { rows } = await pool.query(`
      WITH recepcion_status AS (
        SELECT
          d.id_oc,
          SUM(d.cantidad) AS total_ordenado,
          COALESCE(SUM(COALESCE(r.cantidad_barras, (SELECT SUM(ri.cantidad) FROM oc_recepcion_item ri WHERE ri.id_recep = r.id_recep))), 0) AS total_recibido
        FROM oc_detalle d
        LEFT JOIN oc_recepcion r ON r.id_detalle = d.id_detalle
        JOIN oc o ON o.id_oc = d.id_oc
        WHERE COALESCE(o.estado, '') <> 'Anulada'
        GROUP BY d.id_oc
      )
      SELECT
        o.id_oc,
        o.numero_oc,
        o.fecha_compra,
        p.nombre AS proveedor,
        (SELECT DISTINCT tipo FROM oc_detalle WHERE id_oc = o.id_oc LIMIT 1) AS tipo_oc,
        CASE
          WHEN rs.total_recibido = 0 THEN 'Sin recibir'
          WHEN rs.total_recibido >= rs.total_ordenado THEN 'Recibido Completo'
          ELSE 'Recibido Parcial'
        END AS estado_recepcion
      FROM oc o
      JOIN proveedor p ON p.id_proveedor = o.id_proveedor
      LEFT JOIN recepcion_status rs ON rs.id_oc = o.id_oc
      WHERE EXISTS (
        SELECT 1 FROM oc_detalle WHERE id_oc = o.id_oc
      )
        AND COALESCE(o.estado, '') <> 'Anulada'
        AND (rs.total_recibido IS NULL OR rs.total_recibido < rs.total_ordenado)
      ORDER BY o.fecha_compra DESC, o.numero_oc DESC
    `);
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).send('Error al listar OCs para recepción');
  }
};


export const detalleOCParaRecepcion = async (req, res) => {
  const { id_oc } = req.params;
  try {
    const { rows } = await pool.query(`
      SELECT
        d.id_detalle,
        d.tipo,
        d.ot,
        d.equipo,
        d.categoria,
        d.mat_o_caract,
        d.unidad,
        d.cantidad AS ordenado,
        d.ancho_mm,
        d.alto_mm,
        d.espesor_label,
        d.ref_cotiz_plancha,
        COALESCE(
          (SELECT SUM(COALESCE(r.cantidad_barras, (SELECT SUM(ri2.cantidad) FROM oc_recepcion_item ri2 WHERE ri2.id_recep = r.id_recep)))
          FROM oc_recepcion r
          WHERE r.id_detalle = d.id_detalle),
          0
        ) AS recibido,
        GREATEST(0, d.cantidad - COALESCE(
          (SELECT SUM(COALESCE(r.cantidad_barras, (SELECT SUM(ri2.cantidad) FROM oc_recepcion_item ri2 WHERE ri2.id_recep = r.id_recep)))
          FROM oc_recepcion r
          WHERE r.id_detalle = d.id_detalle),
          0
        )) AS pendiente,
        CASE
          WHEN d.unidad = 'plancha' AND d.ref_cotiz_plancha IS NOT NULL THEN
            (SELECT json_agg(
              json_build_object(
                'tipo', 'plancha',
                'id_item', cp.id_cotiz_plancha,
                'cantidad', d.cantidad
              )
            )
            FROM cotiz_plancha cp
            WHERE cp.id_cotiz_plancha = d.ref_cotiz_plancha::int)
          WHEN d.tipo IN ('servicio', 'importacion') THEN
            json_build_array(json_build_object(
              'tipo', d.tipo,
              'id_item', d.id_detalle,
              'cantidad', d.cantidad
            ))
          ELSE
            (SELECT json_agg(
              json_build_object(
                'tipo', di.tipo,
                'id_item', di.id_item,
                'cantidad', di.cantidad
              )
            )
            FROM oc_detalle_item di
            WHERE di.id_detalle = d.id_detalle)
        END AS items
      FROM oc_detalle d
      WHERE d.id_oc = $1
      ORDER BY d.id_detalle
    `, [id_oc]);

    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).send('Error al obtener detalle de OC');
  }
};


export const updateDetalleOC = async (req, res) => {
  const { id_oc } = req.params;
  const { items = [] } = req.body;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: ocRows } = await client.query(
      `SELECT o.id_oc, o.estado,
              (SELECT DISTINCT tipo FROM oc_detalle WHERE id_oc = o.id_oc LIMIT 1) AS tipo_oc
       FROM oc o WHERE o.id_oc = $1`,
      [id_oc]
    );

    if (!ocRows.length) {
      await client.query("ROLLBACK");
      return res.status(404).send("OC no encontrada");
    }

    if (ocRows[0].estado === 'Anulada') {
      await client.query("ROLLBACK");
      return res.status(400).send("No se puede modificar una OC anulada");
    }

    let sumNeto = 0;

    for (const item of items) {
      const { id_detalle, cantidad, precio_unit } = item;
      
      if (!id_detalle) continue;
      
      const qty = Number(cantidad) || 0;
      const pu = Number(precio_unit) || 0;

      await client.query(
        `UPDATE oc_detalle 
         SET cantidad = $1, precio_unit = $2, updated_at = NOW()
         WHERE id_detalle = $3 AND id_oc = $4`,
        [qty, pu, id_detalle, id_oc]
      );

      sumNeto += roundCLP(qty * pu);
    }

    const iva_rate = 0.19;
    const iva_monto = roundCLP(sumNeto * iva_rate);
    const total = sumNeto + iva_monto;

    await client.query(
      `UPDATE oc SET neto = $1, iva_monto = $2, total = $3, updated_at = NOW()
       WHERE id_oc = $4`,
      [sumNeto, iva_monto, total, id_oc]
    );

    await client.query("COMMIT");
    res.json({ ok: true, neto: sumNeto, iva_monto, total });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error(e);
    res.status(500).send("Error al actualizar items de OC");
  } finally {
    client.release();
  }
};


export const getRecepcionesOC = async (req, res) => {
  const { id_oc } = req.params;
  try {
    const { rows } = await pool.query(`
      SELECT 
        r.id_recep,
        r.id_detalle,
        r.fecha,
        r.documento,
        r.tipo_documento,
        r.obs,
        r.recepcionado_por,
        r.created_at,
        r.cantidad_barras,
        r.cantidad_rechazada,
        r.motivo_rechazo,
        d.mat_o_caract,
        d.ot,
        d.equipo,
        d.unidad,
        COALESCE(r.cantidad_barras, 
          (SELECT SUM(ri.cantidad) FROM oc_recepcion_item ri WHERE ri.id_recep = r.id_recep),
          0
        ) AS cantidad_recibida
      FROM oc_recepcion r
      JOIN oc_detalle d ON d.id_detalle = r.id_detalle
      WHERE d.id_oc = $1
      ORDER BY r.created_at DESC
    `, [id_oc]);

    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).send("Error al obtener recepciones de OC");
  }
};


export const getAnulacionOC = async (req, res) => {
  const { id_oc } = req.params;
  try {
    const { rows } = await pool.query(`
      SELECT 
        a.id_oc,
        a.motivo,
        a.anulada_por,
        a.anulada_at,
        u.nombre_usuario AS anulada_por_nombre
      FROM oc_anulacion a
      LEFT JOIN usuario u ON u.id_usuario = a.anulada_por::int
      WHERE a.id_oc = $1
      ORDER BY a.anulada_at DESC
      LIMIT 1
    `, [id_oc]);

    if (rows.length === 0) {
      return res.json(null);
    }

    res.json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).send("Error al obtener info de anulación");
  }
};


export async function exportarOcPdf(req, res) {
  const { id } = req.params;
  const client = await pool.connect();
  try {
    const { rows: hdr } = await client.query(
      `SELECT o.id_oc, o.numero_oc, o.fecha_compra,
              o.neto, o.iva_rate, o.iva_monto, o.total,
              o.num_cotizacion,
              o.dir_key, o.template_ver, o.snapshot,
              p.nombre as proveedor_nombre, p.rut as proveedor_rut, 
              p.contacto as proveedor_contacto, p.forma_pago as proveedor_forma_pago
       FROM oc o
       JOIN proveedor p ON p.id_proveedor = o.id_proveedor
       WHERE o.id_oc = $1`,
      [id]
    );
    if (!hdr.length) return res.status(404).send("OC no encontrada");
    const oc = hdr[0];

    const { rows: det } = await client.query(
      ` SELECT id_detalle, tipo, ot, equipo, categoria, mat_o_caract, unidad, cantidad,
          precio_unit, kg_unitario,
          ancho_mm, alto_mm, espesor_label
        FROM oc_detalle
        WHERE id_oc = $1
        ORDER BY id_detalle`,
      [id]
    );

    const snap = oc.snapshot || null;
    const dirKey = normalizeDir(oc.dir_key || req.query.dir || "taller_1");
    const despacho = snap?.direccion || DIRECCIONES[dirKey] || DIRECCIONES.taller_1;
    const proveedor = snap?.proveedor || {
      nombre: oc.proveedor_nombre,
      rut: oc.proveedor_rut,
      contacto: oc.proveedor_contacto,
      forma_pago: oc.proveedor_forma_pago
    };

    const esTipoServicioOImportacion = det.length > 0 && (det[0].tipo === 'servicio' || det[0].tipo === 'importacion');
    const tplVer = oc.template_ver || (esTipoServicioOImportacion ? CURRENT_TEMPLATE_VER_SERVICIO : CURRENT_TEMPLATE_VER);
    const tplPath = getTemplatePath(tplVer);
    const usaTemplateSinKg = (tplVer === CURRENT_TEMPLATE_VER_SERVICIO);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(tplPath);
    const ws = wb.getWorksheet(1);

    ws.pageSetup = {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.5, bottom: 0.5, header: 0, footer: 0 },
    };

    ws.getCell("E4").value = oc.numero_oc;

    ws.getCell("B9").value = (proveedor.nombre || "").toUpperCase();
    ws.getCell("E9").value = ddmmyyyy(oc.fecha_compra);
    ws.getCell("B10").value = proveedor.rut || "-";
    ws.getCell("E10").value = proveedor.contacto || "-";

    ws.getCell("B7").value = `Dirección de Despacho: ${despacho.linea1}`;

    const START_ROW = 14;           
    const COLS = usaTemplateSinKg
     ? ['A', 'B', 'C', 'D', 'E', 'F']
     : ['A', 'B', 'C', 'D', 'E', 'F', 'G'];  

    const nItems = det.length;
    const extra = Math.max(nItems - 1, 0);
    if (extra > 0) {
      ws.spliceRows(START_ROW + 1, 0, ...Array(extra).fill([]));
    }

    const deepClone = (o) => (o ? JSON.parse(JSON.stringify(o)) : o);
    const templateRow = ws.getRow(START_ROW);
    const templateHeight = templateRow.height;
    const tplStyle = {};
    for (const c of COLS) {
      tplStyle[c] = deepClone(ws.getCell(`${c}${START_ROW}`).style);
    }

    const qtyFmt = ws.getCell(`C${START_ROW}`).numFmt || '#,##0';
    const moneyFmt = ws.getCell(`D${START_ROW}`).numFmt || '#,##0';

    const calcRowHeight = (text, baseHeight = 15, charPerLine = 45) => {
      if (!text) return baseHeight;
      const textLen = String(text).length;
      const lines = Math.ceil(textLen / charPerLine);
      return Math.min(80, Math.max(baseHeight, lines * 13));
    };


    let row = START_ROW;
    det.forEach((it, idx) => {
      const isPlancha = (it.unidad || "").toLowerCase().includes("plancha");
      const desc = (isPlancha && (it.ancho_mm || it.alto_mm || it.espesor_label))
        ? `${(it.espesor_label || "").trim()} — ${Number(it.ancho_mm) || 0} x ${Number(it.alto_mm) || 0} mm`
        : `${it.categoria ? it.categoria + " " : ""}${it.mat_o_caract || ""}`.trim();
      const qty = Number(it.cantidad) || 0;
      const pu = Number(it.precio_unit) || 0;
      const pt = qty * pu;

      const kgUnit = Number(it.kg_unitario);
      const precioPorKilo = (Number.isFinite(kgUnit) && kgUnit > 0) ? Math.ceil(pu / kgUnit) : null;
      const otClean = String(it.ot || "").replace(/^OT\s*/i, "");
      let eqNum = "";
      if (it.equipo) {
        const m = String(it.equipo).match(/^(\d+)|^(\S+)/);
        eqNum = (m && (m[1] || m[2])) ? (m[1] || m[2]) : String(it.equipo).split(" - ")[0];
      }
      const otEq = (otClean && eqNum) ? `${otClean} - ${eqNum}` : (otClean || eqNum || "");

      const r = ws.getRow(row);

      const dynamicHeight = calcRowHeight(desc, templateHeight || 15);
      r.height = dynamicHeight;
      
      for (const c of COLS) {
        const cell = ws.getCell(`${c}${row}`);
        cell.style = deepClone(tplStyle[c]);  
      }

      ws.getCell(`C${row}`).numFmt = qtyFmt;
      ws.getCell(`D${row}`).numFmt = moneyFmt;
      ws.getCell(`E${row}`).numFmt = moneyFmt;
      
      const descCell = ws.getCell(`B${row}`);
      descCell.alignment = { 
        wrapText: true, 
        vertical: 'middle',
        horizontal: 'left'
      };

      ws.getCell(`A${row}`).value = idx + 1;   
      ws.getCell(`B${row}`).value = desc;      
      ws.getCell(`C${row}`).value = qty;       
      ws.getCell(`D${row}`).value = pu;        
      ws.getCell(`E${row}`).value = pt;    
      
      if (usaTemplateSinKg) {
        const otEqCell = ws.getCell(`F${row}`);
        otEqCell.value = otEq;
        otEqCell.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
      } else {
        if (precioPorKilo != null) {
          ws.getCell(`F${row}`).numFmt = moneyFmt;
          ws.getCell(`F${row}`).value = precioPorKilo;
        }
        const otEqCellG = ws.getCell(`G${row}`);
        otEqCellG.value = otEq;
        otEqCellG.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
      }

      row++;
    });

    const T = row + 2; 
    ws.getCell(`D${T}`).value = "Precio Neto";
    ws.getCell(`E${T}`).value = Number(oc.neto) || 0;
    ws.getCell(`E${T}`).numFmt = moneyFmt;
    ws.getCell(`D${T + 1}`).value = `${Math.round((Number(oc.iva_rate) || 0) * 100)} % IVA`;
    ws.getCell(`E${T + 1}`).value = Number(oc.iva_monto) || 0;
    ws.getCell(`E${T + 1}`).numFmt = moneyFmt;
    ws.getCell(`D${T + 2}`).value = "Sub-Total";
    ws.getCell(`E${T + 2}`).value = Number(oc.total) || 0;
    ws.getCell(`E${T + 2}`).numFmt = moneyFmt;

    const foot = row + 2;
    ws.getCell(`A${foot}`).value = `Forma de Pago:${proveedor.forma_pago || "-"}`;
    ws.getCell(`A${foot + 1}`).value = `Incluir N° de OC en Factura`;
    ws.getCell(`A${foot + 2}`).value = `Según Cotización N° ${oc.num_cotizacion || "-"}`;

    const lastCol = usaTemplateSinKg ? 'F' : 'G';
    const lastRowForPrint = Math.max(T + 4, 40);
    ws.pageSetup.printArea = `A1:${lastCol}${lastRowForPrint}`;

    const tmpBase = path.join(os.tmpdir(), `oc-${oc.numero_oc}-${Date.now()}`);
    const xlsxPath = `${tmpBase}.xlsx`;
    await wb.xlsx.writeFile(xlsxPath);

    const outDir = path.dirname(xlsxPath);
    try {
      await execFileP(SOFFICE, [
        "--headless",
        "--convert-to", "pdf",
        "--outdir", outDir,
        xlsxPath
      ]);
    } catch (err) {
      console.error("Error ejecutando LibreOffice:", err);
      return res.status(500).send(
        `No se pudo ejecutar LibreOffice. Verifica SOFFICE="${SOFFICE}" o define LIBREOFFICE_PATH.`
      );
    };
    const pdfPath = `${tmpBase}.pdf`;
    const provName = sanitizeFilename((oc.proveedor_nombre || "").toUpperCase());
    const fileName = `${oc.numero_oc} ${provName}.pdf`;

    const file = await fs.readFile(pdfPath);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.send(file);

    await fs.unlink(xlsxPath).catch(() => { });
    await fs.unlink(pdfPath).catch(() => { });
  } catch (e) {
    console.error(e);
    res.status(500).send("No se pudo exportar la OC a PDF");
  } finally {
    client.release();
  }
}


export async function listarOCs(req, res) {
  const client = await pool.connect();
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
    const off = (page - 1) * limit;

    const where = [];
    const params = [];
    const add = (sql, val) => { 
      params.push(val); 
      where.push(sql.replaceAll('$?', `$${params.length}`)); 
    };

    if (req.query.proveedor) add("o.id_proveedor = $?", Number(req.query.proveedor));
    if (req.query.estado) add("o.estado = $?", String(req.query.estado));
    if (req.query.search) add("(o.numero_oc ILIKE $? OR o.num_cotizacion ILIKE $?)", `%${req.query.search}%`);
    
    if (req.query.ot) {
      const otSearch = String(req.query.ot).trim();
      add("EXISTS (SELECT 1 FROM oc_detalle d2 WHERE d2.id_oc = o.id_oc AND d2.ot ILIKE $?)", `%${otSearch}%`);
    }
    
    if (req.query.equipo) {
      const equipoSearch = String(req.query.equipo).trim();
      add("EXISTS (SELECT 1 FROM oc_detalle d4 WHERE d4.id_oc = o.id_oc AND d4.equipo ILIKE $?)", `%${equipoSearch}%`);
    }
    
    if (req.query.tipo && ['material', 'servicio', 'importacion'].includes(req.query.tipo)){
      add("EXISTS (SELECT 1 FROM oc_detalle WHERE id_oc = o.id_oc AND tipo = $?)", req.query.tipo);
    }
    
    if (req.query.categoria) {
      add("EXISTS (SELECT 1 FROM oc_detalle d3 WHERE d3.id_oc = o.id_oc AND d3.categoria = $?)", req.query.categoria);
    }

    if (req.query.material) {
      const matSearch = String(req.query.material).trim();
      add("EXISTS (SELECT 1 FROM oc_detalle d5 WHERE d5.id_oc = o.id_oc AND d5.mat_o_caract ILIKE $?)", `%${matSearch}%`);
    }

    const whereRecepcion = [];
    if (req.query.estado_recepcion) {
      const er = String(req.query.estado_recepcion).trim();
      if (er === 'recibido_completo') {
        whereRecepcion.push("COALESCE(o.estado,'') <> 'Anulada' AND rs.total_recibido IS NOT NULL AND rs.total_recibido >= rs.total_ordenado AND rs.total_ordenado > 0");
      } else if (er === 'recibido_parcial') {
        whereRecepcion.push("COALESCE(o.estado,'') <> 'Anulada' AND rs.total_recibido IS NOT NULL AND rs.total_recibido > 0 AND rs.total_recibido < rs.total_ordenado");
      } else if (er === 'sin_recibir') {
        whereRecepcion.push("COALESCE(o.estado,'') <> 'Anulada' AND (rs.total_recibido IS NULL OR rs.total_recibido = 0)");
      } else if (er === 'retrasada') {
        whereRecepcion.push("COALESCE(o.estado,'') <> 'Anulada' AND (rs.total_recibido IS NULL OR rs.total_recibido = 0) AND o.fecha_entrega IS NOT NULL AND o.fecha_entrega < CURRENT_DATE");
      }
    }

    const allWhere = [...where, ...whereRecepcion];
    const W = allWhere.length ? `WHERE ${allWhere.join(' AND ')}` : "";

    const rowsQ = `
      WITH recepcion_status AS (
        SELECT
          d.id_oc,
          SUM(d.cantidad) AS total_ordenado,
          COALESCE(SUM(COALESCE(r.cantidad_barras, (SELECT SUM(ri.cantidad) FROM oc_recepcion_item ri WHERE ri.id_recep = r.id_recep))), 0) AS total_recibido
        FROM oc_detalle d
        LEFT JOIN oc_recepcion r ON r.id_detalle = d.id_detalle
        GROUP BY d.id_oc
      )
      SELECT
        o.id_oc, o.numero_oc, o.fecha_compra, o.fecha_entrega, o.neto, o.total, o.estado,
        o.num_cotizacion, o.dir_key, o.template_ver,
        p.nombre AS proveedor,
        (SELECT DISTINCT tipo FROM oc_detalle WHERE id_oc = o.id_oc LIMIT 1) AS tipo_oc,
        CASE
          WHEN o.estado = 'Anulada' THEN NULL
          WHEN rs.total_recibido = 0 OR rs.total_recibido IS NULL THEN 'Sin recibir'
          WHEN rs.total_recibido >= rs.total_ordenado THEN 'Recibido Completo'
          ELSE 'Recibido Parcial'
        END AS estado_recepcion
      FROM oc o
      JOIN proveedor p ON p.id_proveedor = o.id_proveedor
      LEFT JOIN recepcion_status rs ON rs.id_oc = o.id_oc
      ${W}
      ORDER BY o.fecha_compra DESC, o.id_oc DESC
      LIMIT $${params.push(limit)} OFFSET $${params.push(off)}
    `;

    const cntQ = whereRecepcion.length
      ? `WITH recepcion_status AS (
          SELECT d.id_oc, SUM(d.cantidad) AS total_ordenado,
            COALESCE(SUM(COALESCE(r.cantidad_barras, (SELECT SUM(ri.cantidad) FROM oc_recepcion_item ri WHERE ri.id_recep = r.id_recep))), 0) AS total_recibido
          FROM oc_detalle d LEFT JOIN oc_recepcion r ON r.id_detalle = d.id_detalle GROUP BY d.id_oc
        ) SELECT COUNT(*)::int AS c FROM oc o LEFT JOIN recepcion_status rs ON rs.id_oc = o.id_oc ${W}`
      : `SELECT COUNT(*)::int AS c FROM oc o ${W}`;

    const [{ rows }, { rows: [c] }] = await Promise.all([
      client.query(rowsQ, params),
      client.query(cntQ, params.slice(0, params.length - 2)),
    ]);

    res.json({ 
      data: rows, 
      total: c?.c || 0, 
      page, 
      totalPages: Math.ceil((c?.c || 0) / limit) 
    });
  } catch (e) {
    console.error(e); res.status(500).send("No se pudo listar OCs");
  } finally { 
    client.release(); 
  }
}


export async function anularOC(req, res) {
  const { id } = req.params;
  const { motivo = null, anulada_por = null } = req.body || {};
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: ocRows } = await client.query(
      "SELECT id_oc, estado FROM oc WHERE id_oc=$1 FOR UPDATE",
      [id]
    );
    if (!ocRows.length) { 
      await client.query("ROLLBACK"); 
      return res.status(404).send("OC no encontrada"); 
    }
    if (ocRows[0].estado === "Anulada") { 
      await client.query("ROLLBACK");
      return res.status(200).json({ ok: true, msg: "Ya estaba anulada" }); 
    }

    const { rows: [r] } = await client.query(
      `SELECT COUNT(*)::int AS cnt
       FROM oc_recepcion r
       JOIN oc_detalle d ON d.id_detalle = r.id_detalle
       WHERE d.id_oc = $1`,
      [id]
    );
    if ((r?.cnt || 0) > 0) {
      await client.query("ROLLBACK");
      return res.status(409).send("No se puede anular: la OC ya tiene recepciones registradas.");
    }

    const { rows: planchas } = await client.query(
      `SELECT DISTINCT d.id_item::int AS id_cotiz_plancha
      FROM oc_detalle d
      WHERE d.id_oc = $1
      AND d.unidad = 'plancha'`,
      [id]
    );

    const { rows: items } = await client.query(
      `SELECT di.tipo, di.id_item
       FROM oc_detalle_item di
       JOIN oc_detalle d ON d.id_detalle = di.id_detalle
       WHERE d.id_oc = $1`,
      [id]
    );

    await client.query(`UPDATE oc SET estado='Anulada' WHERE id_oc = $1`, [id]);

    await client.query(
      `INSERT INTO oc_anulacion(id_oc, motivo, anulada_por)
       VALUES ($1, $2, $3)
       ON CONFLICT (id_oc) DO UPDATE SET motivo = $2, anulada_por = $3, anulada_at = NOW()`,
      [id, motivo, anulada_por]
    );

    for (const it of items){
      if (validTipos.has(it.tipo)){
        await client.query(
          `SELECT recompute_estado_recepcion($1::text, $2::int)`,
          [it.tipo, Number(it.id_item)]
        );
      }
    }

    const byTipo = { pmt: [], perno: [], componente: [] };
    for (const it of items) if (byTipo[it.tipo]) byTipo[it.tipo].push(Number(it.id_item));

    await updateEstadoMasivo(client, 'pmt', byTipo.pmt, 'En cotización');
    await updateEstadoMasivo(client, 'perno', byTipo.perno, 'En cotización');
    await updateEstadoMasivo(client, 'componente', byTipo.componente, 'En cotización');

    for (const row of planchas) {
      const idCP = Number(row.id_cotiz_plancha);
      if (!idCP) continue;

      const { rows: base } = await client.query(
        `SELECT cantidad, ids_pmt
           FROM cotiz_plancha
          WHERE id_cotiz_plancha = $1`,
        [idCP]
      );
      if (!base.length) continue;

      const req = Number(base[0].cantidad || 0);
      const idsPMT = (base[0].ids_pmt || [])
        .map(Number)
        .filter(Number.isFinite);

      const { rows: tot } = await client.query(
        `SELECT COALESCE(SUM(d.cantidad),0) AS comprado
           FROM oc_detalle d
           JOIN oc o ON o.id_oc = d.id_oc
          WHERE d.unidad = 'plancha'
            AND d.id_item::int = $1::int
            AND COALESCE(o.estado,'') <> 'Anulada'`,
        [idCP]
      );
      const comprado = Number(tot[0]?.comprado || 0);

      let estadoCP = 'abierta';
      if (req > 0 && comprado >= req) estadoCP = 'cerrada';

      await client.query(
        `UPDATE cotiz_plancha
            SET estado = $2,
                cerrada_por_oc_id = CASE WHEN $2 = 'abierta' THEN NULL ELSE cerrada_por_oc_id END,
                updated_at = NOW()
          WHERE id_cotiz_plancha = $1`,
        [idCP, estadoCP]
      );

      if (idsPMT.length) {
        for (const pmtId of idsPMT) {
          await client.query(
            `SELECT recompute_estado_compra('pmt', $1::int)`,
            [pmtId]
          );
        }
      }
    }

    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error(e); res.status(500).send("No se pudo anular la OC");
  } finally { client.release(); }
}



export async function detalleOC(req, res) {
  const { id } = req.params;
  const client = await pool.connect();
  try {
    const { rows: hdr } = await client.query(
      `SELECT o.id_oc, o.numero_oc, o.fecha_compra, o.estado, o.neto, o.total,
              p.nombre AS proveedor,
              (SELECT DISTINCT tipo FROM oc_detalle WHERE id_oc = o.id_oc LIMIT 1) AS tipo_oc
       FROM oc o
       JOIN proveedor p ON p.id_proveedor = o.id_proveedor
       WHERE o.id_oc = $1`,
      [id]
    );
    if (!hdr.length) return res.status(404).send("OC no encontrada");

    const { rows: det } = await client.query(
      `SELECT d.id_detalle, d.tipo, d.ot, d.equipo, d.categoria, d.mat_o_caract, d.unidad,
              d.cantidad, d.precio_unit, d.kg_unitario,
              COALESCE(SUM(r.cantidad_barras), 0) AS recepcionado
       FROM oc_detalle d
       LEFT JOIN oc_recepcion r ON r.id_detalle = d.id_detalle
       WHERE d.id_oc = $1
       GROUP BY d.id_detalle, d.tipo, d.ot, d.equipo, d.categoria, d.mat_o_caract, d.unidad,
                d.cantidad, d.precio_unit, d.kg_unitario
       ORDER BY d.id_detalle`,
      [id]
    );

    const items = det.map((x) => {
      const cantidad = Number(x.cantidad) || 0;
      const precio_unit = Number(x.precio_unit) || 0;
      const precio_total = cantidad * precio_unit;
      const recep = Number(x.recepcionado) || 0;
      const pendiente = Math.max(0, cantidad - recep);
      const kg_unitario = x.kg_unitario != null ? Number(x.kg_unitario) : null;
      const precio_kg = kg_unitario && kg_unitario > 0 ? Math.ceil(precio_unit / kg_unitario) : null;
      return { ...x, cantidad, precio_unit, precio_total, recepcionado: recep, pendiente, kg_unitario, precio_kg };
    });

    res.json({ oc: hdr[0], items });
  } catch (e) {
    console.error(e);
    res.status(500).send("No se pudo obtener el detalle de la OC");
  } finally {
    client.release();
  }
}


export const compradoPorPmt = async (req, res) => {
  try {
    const id_equipo = req.query.id_equipo ? Number(req.query.id_equipo) : null;

    const q = `
      SELECT di.id_item AS id_pmt,
             COALESCE(SUM(di.cantidad),0)::int AS comprado
      FROM oc_detalle_item di
      JOIN oc_detalle d ON d.id_detalle = di.id_detalle
      JOIN oc        o ON o.id_oc      = d.id_oc AND COALESCE(o.estado,'') <> 'Anulada'
      LEFT JOIN pmt p ON (di.tipo = 'pmt' AND p.id_pmt = di.id_item::int)
      LEFT JOIN listado l ON l.id_listado = p.id_listado
      WHERE di.tipo = 'pmt'
        AND ($1::int IS NULL OR l.id_equipo = $1::int)
      GROUP BY di.id_item
    `;
    const { rows } = await pool.query(q, [id_equipo]);
    const map = Object.fromEntries(rows.map(r => [String(r.id_pmt), Number(r.comprado || 0)]));
    res.json(map);
  } catch (e) {
    console.error(e);
    res.status(500).send('Error en compradoPorPmt');
  }
};


export async function compradoPorPlancha(req, res) {
  try {
    const id_equipo = req.query.id_equipo ? Number(req.query.id_equipo) : null;

    const q = `
      SELECT d.id_item AS id_cotiz_plancha,
             COALESCE(SUM(d.cantidad),0)::int AS comprado
      FROM oc_detalle d
      JOIN oc o ON o.id_oc = d.id_oc AND COALESCE(o.estado,'') <> 'Anulada'
      LEFT JOIN cotiz_plancha cp ON cp.id_cotiz_plancha = d.id_item::int
      WHERE d.unidad = 'plancha'
        AND ($1::int IS NULL OR cp.id_equipo = $1)
      GROUP BY d.id_item
    `;
    const { rows } = await pool.query(q, [id_equipo]);
    res.json(Object.fromEntries(rows.map(r => [String(r.id_cotiz_plancha), Number(r.comprado)])));
  } catch (e) {
    console.error(e);
    res.status(500).send('Error en compradoPorPlancha');
  }
};

export const compradoPorComponente = async (req, res) => {
  try {
    const q = `
      SELECT di.id_item AS id_componente,
             COALESCE(SUM(di.cantidad),0)::int AS comprado
      FROM oc_detalle_item di
      JOIN oc_detalle d ON d.id_detalle = di.id_detalle
      JOIN oc        o ON o.id_oc      = d.id_oc AND COALESCE(o.estado,'') <> 'Anulada'
      WHERE di.tipo = 'componente'
      GROUP BY di.id_item
    `;
    const { rows } = await pool.query(q);
    const map = Object.fromEntries(rows.map(r => [String(r.id_componente), Number(r.comprado || 0)]));
    res.json(map);
  } catch (e) {
    console.error(e);
    res.status(500).send('Error en compradoPorComponente');
  }
};

export const compradoPorPerno = async (req, res) => {
  try {
    const q = `
      SELECT di.id_item AS id_pernos,
             COALESCE(SUM(di.cantidad),0)::int AS comprado
      FROM oc_detalle_item di
      JOIN oc_detalle d ON d.id_detalle = di.id_detalle
      JOIN oc        o ON o.id_oc      = d.id_oc AND COALESCE(o.estado,'') <> 'Anulada'
      WHERE di.tipo = 'perno'
      GROUP BY di.id_item
    `;
    const { rows } = await pool.query(q);
    const map = Object.fromEntries(rows.map(r => [String(r.id_pernos), Number(r.comprado || 0)]));
    res.json(map);
  } catch (e) {
    console.error(e);
    res.status(500).send('Error en compradoPorPerno');
  }
};

export async function eliminarDetalleItem(req, res) {
  const { id_detalle } = req.params;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: det } = await client.query(
      `SELECT d.id_detalle, d.id_oc, d.tipo, d.cantidad, o.estado
       FROM oc_detalle d
       JOIN oc o ON o.id_oc = d.id_oc
       WHERE d.id_detalle = $1`,
      [id_detalle]
    );
    if (!det.length) { await client.query("ROLLBACK"); return res.status(404).send("Ítem no encontrado"); }
    if (det[0].estado === 'Anulada') { await client.query("ROLLBACK"); return res.status(400).send("No se puede modificar una OC anulada"); }

    const { id_oc } = det[0];

    const { rows: diItems } = await client.query(
      `SELECT tipo, id_item FROM oc_detalle_item WHERE id_detalle = $1`,
      [id_detalle]
    );

    await client.query(
      `DELETE FROM oc_recepcion_item ri
       USING oc_recepcion r
       WHERE ri.id_recep = r.id_recep AND r.id_detalle = $1`,
      [id_detalle]
    );
    await client.query(`DELETE FROM oc_recepcion WHERE id_detalle = $1`, [id_detalle]);
    await client.query(`DELETE FROM oc_detalle_item WHERE id_detalle = $1`, [id_detalle]);
    await client.query(`DELETE FROM oc_detalle WHERE id_detalle = $1`, [id_detalle]);

    const tiposEspeciales = new Set(['plancha', 'servicio', 'importacion']);
    for (const it of diItems) {
      if (tiposEspeciales.has(it.tipo)) continue;
      await client.query(
        `SELECT recompute_estado_compra($1::text, $2::int)`,
        [it.tipo, Number(it.id_item)]
      );
    }

    const { rows: [totRow] } = await client.query(
      `SELECT COALESCE(SUM(cantidad * precio_unit), 0) AS neto FROM oc_detalle WHERE id_oc = $1`,
      [id_oc]
    );
    const sumNeto = roundCLP(Number(totRow.neto));
    const iva_rate = 0.19;
    const iva_monto = roundCLP(sumNeto * iva_rate);
    await client.query(
      `UPDATE oc SET neto = $1, iva_monto = $2, total = $3, updated_at = NOW() WHERE id_oc = $4`,
      [sumNeto, iva_monto, sumNeto + iva_monto, id_oc]
    );

    await client.query("COMMIT");
    res.json({ ok: true, neto: sumNeto, iva_monto, total: sumNeto + iva_monto });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("[eliminarDetalleItem]", e);
    res.status(500).json({ ok: false, error: e.message });
  } finally {
    client.release();
  }
}

export async function eliminarRecepcion(req, res) {
  const { id_recep } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: items } = await client.query(
      `SELECT ri.tipo, ri.id_item
       FROM oc_recepcion_item ri
       WHERE ri.id_recep = $1`,
      [id_recep]
    );

    const { rows: recRows } = await client.query(
      `SELECT r.id_recep, r.id_detalle, d.id_oc
       FROM oc_recepcion r
       JOIN oc_detalle d ON d.id_detalle = r.id_detalle
       WHERE r.id_recep = $1`,
      [id_recep]
    );
    if (!recRows.length) {
      await client.query('ROLLBACK');
      return res.status(404).send('Recepción no encontrada');
    }

    const { rows: ocRows } = await client.query(
      `SELECT estado FROM oc WHERE id_oc = $1`, [recRows[0].id_oc]
    );
    if (ocRows[0]?.estado === 'Anulada') {
      await client.query('ROLLBACK');
      return res.status(400).send('No se puede eliminar una recepción de una OC anulada');
    }

    await client.query(
      `DELETE FROM oc_recepcion_item WHERE id_recep = $1`, [id_recep]
    );
    await client.query(
      `DELETE FROM oc_recepcion WHERE id_recep = $1`, [id_recep]
    );

    const tiposEspeciales = new Set(['plancha', 'servicio', 'importacion']);
    for (const it of items) {
      if (it.tipo === 'plancha') {
        await client.query(
          `SELECT recompute_estado_planchas($1::int)`, [Number(it.id_item)]
        );
      } else if (!tiposEspeciales.has(it.tipo)) {
        await client.query(
          `SELECT recompute_estado_recepcion($1::text, $2::int)`,
          [it.tipo, Number(it.id_item)]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('[eliminarRecepcion]', e);
    res.status(500).json({ ok: false, error: e.message });
  } finally {
    client.release();
  }
}

export async function porItem(req, res) {
  try {
    const { tipo: tipoRaw, id, ids } = req.query;
    if (!tipoRaw || (!id && !ids)) return res.status(400).send("Faltan parámetros: tipo, id o ids");

    const idList = ids
      ? ids.split(",").map(Number).filter(n => Number.isFinite(n) && n > 0)
      : [Number(id)].filter(n => Number.isFinite(n) && n > 0);
    if (!idList.length) return res.status(400).send("Sin IDs válidos");
    if (tipoRaw === "plancha") {
      const { rows: ocRows } = await pool.query(`
        SELECT DISTINCT ON (o.id_oc)
          o.id_oc,
          o.numero_oc                          AS nro_oc,
          COALESCE(o.estado, 'Vigente')         AS estado_oc,
          o.fecha_compra                        AS fecha_oc,
          p.nombre                              AS proveedor,
          d.cantidad                            AS cantidad_comprada,
          d.precio_unit                         AS precio_unitario,
          d.cantidad * d.precio_unit            AS total_item,
          cp.id_cotiz_plancha
        FROM cotiz_plancha cp
        JOIN oc_detalle d  ON d.ref_cotiz_plancha = cp.id_cotiz_plancha AND d.unidad = 'plancha'
        JOIN oc          o  ON o.id_oc = d.id_oc
        LEFT JOIN proveedor p ON p.id_proveedor = o.id_proveedor
        WHERE cp.ids_pmt && $1::int[]
        ORDER BY o.id_oc, o.fecha_compra DESC
      `, [idList]);

      if (ocRows.length === 0) return res.json([]);

      const ocIds = ocRows.map(r => r.id_oc);
      const cpIds = [...new Set(ocRows.map(r => r.id_cotiz_plancha))];

      const { rows: recRows } = await pool.query(`
        SELECT
          d.id_oc,
          r.fecha            AS fecha_recepcion,
          ri.cantidad        AS cantidad_recibida,
          r.obs              AS observacion
        FROM oc_recepcion_item ri
        JOIN oc_recepcion r ON r.id_recep   = ri.id_recep
        JOIN oc_detalle   d ON d.id_detalle = r.id_detalle
        WHERE ri.tipo = 'plancha'
          AND ri.id_item::int = ANY($1::int[])
          AND d.id_oc = ANY($2::int[])
        ORDER BY r.fecha ASC
      `, [cpIds, ocIds]);

      const recepPorOc = {};
      for (const rec of recRows) {
        if (!recepPorOc[rec.id_oc]) recepPorOc[rec.id_oc] = [];
        recepPorOc[rec.id_oc].push({
          fecha_recepcion: rec.fecha_recepcion,
          cantidad_recibida: rec.cantidad_recibida,
          observacion: rec.observacion,
        });
      }

      return res.json(ocRows.map(oc => ({
        ...oc,
        recepciones: recepPorOc[oc.id_oc] || [],
      })));
    }

    const tipo = tipoRaw === "electrico" ? "componente" : tipoRaw;
    const validosPorItem = new Set(["pmt", "perno", "componente"]);
    if (!validosPorItem.has(tipo)) return res.status(400).send(`Tipo inválido: ${tipoRaw}`);

    const { rows: ocRows } = await pool.query(`
      SELECT DISTINCT ON (o.id_oc)
        o.id_oc,
        o.numero_oc                                         AS nro_oc,
        COALESCE(o.estado, 'Vigente')                       AS estado_oc,
        o.fecha_compra                                      AS fecha_oc,
        p.nombre                                            AS proveedor,
        SUM(di.cantidad) OVER (PARTITION BY o.id_oc)       AS cantidad_comprada,
        d.precio_unit                                       AS precio_unitario,
        SUM(di.cantidad) OVER (PARTITION BY o.id_oc) * d.precio_unit AS total_item
      FROM oc_detalle_item di
      JOIN oc_detalle d ON d.id_detalle = di.id_detalle
      JOIN oc          o ON o.id_oc      = d.id_oc
      LEFT JOIN proveedor p ON p.id_proveedor = o.id_proveedor
      WHERE di.tipo = $1
        AND di.id_item::int = ANY($2::int[])
      ORDER BY o.id_oc, o.fecha_compra DESC
    `, [tipo, idList]);

    if (ocRows.length === 0) return res.json([]);

    const ocIds = ocRows.map(r => r.id_oc);
    const { rows: recRows } = await pool.query(`
      SELECT
        d.id_oc,
        r.fecha                    AS fecha_recepcion,
        ri.cantidad                AS cantidad_recibida,
        r.obs                      AS observacion
      FROM oc_recepcion_item ri
      JOIN oc_recepcion r   ON r.id_recep   = ri.id_recep
      JOIN oc_detalle   d   ON d.id_detalle = r.id_detalle
      WHERE ri.tipo = $1
        AND ri.id_item::int = ANY($2::int[])
        AND d.id_oc = ANY($3::int[])
      ORDER BY r.fecha ASC
    `, [tipo, idList, ocIds]);

    const recepPorOc = {};
    for (const rec of recRows) {
      if (!recepPorOc[rec.id_oc]) recepPorOc[rec.id_oc] = [];
      recepPorOc[rec.id_oc].push({
        fecha_recepcion: rec.fecha_recepcion,
        cantidad_recibida: rec.cantidad_recibida,
        observacion: rec.observacion,
      });
    }

    res.json(ocRows.map(oc => ({
      ...oc,
      recepciones: recepPorOc[oc.id_oc] || [],
    })));
  } catch (e) {
    console.error("[porItem]", e);
    res.status(500).send("Error al obtener info de compra");
  }
}

export async function eliminarTodasRecepciones(req, res) {
  const { id_oc } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: items } = await client.query(
      `SELECT ri.tipo, ri.id_item
       FROM oc_recepcion_item ri
       JOIN oc_recepcion r ON r.id_recep = ri.id_recep
       JOIN oc_detalle d ON d.id_detalle = r.id_detalle
       WHERE d.id_oc = $1`,
      [id_oc]
    );

    const { rows: ocRows } = await client.query(
      `SELECT estado FROM oc WHERE id_oc = $1`, [id_oc]
    );
    if (ocRows[0]?.estado === 'Anulada') {
      await client.query('ROLLBACK');
      return res.status(400).send('No se puede modificar una OC anulada');
    }

    await client.query(
      `DELETE FROM oc_recepcion_item ri
       USING oc_recepcion r
       JOIN oc_detalle d ON d.id_detalle = r.id_detalle
       WHERE ri.id_recep = r.id_recep AND d.id_oc = $1`,
      [id_oc]
    );
    await client.query(
      `DELETE FROM oc_recepcion r
       USING oc_detalle d
       WHERE r.id_detalle = d.id_detalle AND d.id_oc = $1`,
      [id_oc]
    );

    const tiposEspeciales = new Set(['plancha', 'servicio', 'importacion']);
    const procesados = new Set();
    for (const it of items) {
      const key = `${it.tipo}|${it.id_item}`;
      if (procesados.has(key)) continue;
      procesados.add(key);

      if (it.tipo === 'plancha') {
        await client.query(
          `SELECT recompute_estado_planchas($1::int)`, [Number(it.id_item)]
        );
      } else if (!tiposEspeciales.has(it.tipo)) {
        await client.query(
          `SELECT recompute_estado_recepcion($1::text, $2::int)`,
          [it.tipo, Number(it.id_item)]
        );
      }
    }

    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('[eliminarTodasRecepciones]', e);
    res.status(500).json({ ok: false, error: e.message });
  } finally {
    client.release();
  }
}

export const buscarMaterial = async (req, res) => {
  const { q, solo_cotizacion } = req.query;

  if (!q || q.trim().length < 2) {
    return res.status(400).json({ error: 'Ingresa al menos 2 caracteres para buscar' });
  }

  const term = `%${q.trim()}%`;
  const soloEnCotizacion = solo_cotizacion === 'true';

  try {
    const { rows } = await pool.query(`
      SELECT
        'pmt'             AS tipo,
        p.id_pmt          AS id_item,
        p.material,
        p.caracteristicas,
        p.largo           AS largo,
        p.requerido       AS cantidad,
        p.estado_compra,
        'ud'              AS unidad,
        e.id_equipo,
        e.nro_equipo,
        e.nombre_equipo,
        o.id_ot,
        o.ot
      FROM pmt p
      JOIN listado l ON l.id_listado = p.id_listado
      JOIN equipo  e ON e.id_equipo  = l.id_equipo
      JOIN ot      o ON o.id_ot      = e.id_ot
      WHERE o.estado_ot = true
        AND p.caracteristicas ILIKE $1
        ${soloEnCotizacion ? "AND p.estado_compra IN ('En cotización', 'Compra Incompleta')" : ''}

      UNION ALL

      SELECT
        CASE WHEN c.tipo_componente IS NOT NULL AND c.tipo_componente <> '' 
             THEN c.tipo_componente ELSE 'componente' END AS tipo,
        c.id_componente           AS id_item,
        c.material,
        c.material                AS caracteristicas,
        NULL                      AS largo,
        c.cantidad,
        c.estado_compra,
        COALESCE(c.unidad, 'ud')  AS unidad,
        e.id_equipo,
        e.nro_equipo,
        e.nombre_equipo,
        o.id_ot,
        o.ot
      FROM componente c
      JOIN listado l ON l.id_listado = c.id_listado
      JOIN equipo  e ON e.id_equipo  = l.id_equipo
      JOIN ot      o ON o.id_ot      = e.id_ot
      WHERE o.estado_ot = true
        AND c.material ILIKE $1
        ${soloEnCotizacion ? "AND c.estado_compra IN ('En cotización', 'Compra Incompleta')" : ''}

      UNION ALL

      SELECT
        'perno'           AS tipo,
        pe.id_pernos      AS id_item,
        NULL              AS material,
        pe.descripcion    AS caracteristicas,
        NULL              AS largo,
        pe.cantidad,
        pe.estado_compra,
        'ud'              AS unidad,
        e.id_equipo,
        e.nro_equipo,
        e.nombre_equipo,
        o.id_ot,
        o.ot
      FROM pernos pe
      JOIN listado l ON l.id_listado = pe.id_listado
      JOIN equipo  e ON e.id_equipo  = l.id_equipo
      JOIN ot      o ON o.id_ot      = e.id_ot
      WHERE o.estado_ot = true
        AND pe.descripcion ILIKE $1
        ${soloEnCotizacion ? "AND pe.estado_compra IN ('En cotización', 'Compra Incompleta')" : ''}

      ORDER BY ot, nro_equipo, tipo, caracteristicas
    `, [term]);

    res.json(rows);
  } catch (e) {
    console.error('[buscarMaterial]', e);
    res.status(500).json({ error: e.message });
  }
};