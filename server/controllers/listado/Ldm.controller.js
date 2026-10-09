import pool from "../../db.js";

export const validar_equipo_ldm = async (req, res) => {
  const { ot, equipo } = req.query;
  if (!ot || !equipo) {
    return res.status(400).send("Se requieren los parámetros 'ot' y 'equipo'");
  }
  try {
    const result = await pool.query(
      `SELECT e.id_equipo, e.nro_equipo, e.nombre_equipo, o.id_ot, o.ot AS nro_ot
       FROM equipo e
       JOIN ot o ON e.id_ot = o.id_ot
       WHERE o.ot::text = $1 AND e.nro_equipo::text = $2
       LIMIT 1`,
      [String(ot).trim(), String(equipo).trim()]
    );
    if (result.rows.length === 0) {
      return res.status(404).send(
        `No se encontró el equipo "${equipo}" en la OT "${ot}". ` +
        `Verifique que el nombre del archivo corresponda a una OT y equipo existentes.`
      );
    }
    res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error("Error validar_equipo_ldm:", err);
    res.status(500).send("Error al validar OT/Equipo");
  }
};


export const preview_import_ldm = async (req, res) => {
  const { id_equipo, pmt = [], componentes = [], pernos = [], planos = [] } = req.body;
  if (!id_equipo) return res.status(400).send("Falta id_equipo");

  try {
    const getListadoId = async (tipo) => {
      const r = await pool.query(
        `SELECT id_listado FROM listado WHERE id_equipo = $1 AND tipo = $2 LIMIT 1`,
        [id_equipo, tipo]
      );
      return r.rows.length > 0 ? r.rows[0].id_listado : null;
    };

    let pmtNuevos = pmt.length, compNuevos = componentes.length;
    let perNuevos = pernos.length, plaNuevos = planos.length;

    const idPmt = await getListadoId('pmt');
    if (idPmt && pmt.length > 0) {
      const { rows: existentes } = await pool.query(
        `SELECT LOWER(TRIM(COALESCE(marca,''))) || '||' || LOWER(TRIM(COALESCE(conjunto,''))) || '||' || LOWER(TRIM(COALESCE(material,''))) as clave
         FROM pmt WHERE id_listado = $1`, [idPmt]
      );
      const claves = new Set(existentes.map(e => e.clave));
      let nuevos = 0;
      for (const r of pmt) {
        const clave = `${(r.marca||'').trim().toLowerCase()}||${(r.conjunto||'').trim().toLowerCase()}||${(r.material||'').trim().toLowerCase()}`;
        if (!claves.has(clave)) nuevos++;
      }
      pmtNuevos = nuevos;
    }

    const idComp = await getListadoId('componente');
    if (idComp && componentes.length > 0) {
      const { rows: existentes } = await pool.query(
        `SELECT LOWER(TRIM(COALESCE(pieza,''))) || '||' || LOWER(TRIM(COALESCE(conjunto,''))) as clave
         FROM componente WHERE id_listado = $1`, [idComp]
      );
      const claves = new Set(existentes.map(e => e.clave));
      let nuevos = 0;
      for (const r of componentes) {
        const clave = `${(r.pieza||'').trim().toLowerCase()}||${(r.conjunto||'').trim().toLowerCase()}`;
        if (!claves.has(clave)) nuevos++;
      }
      compNuevos = nuevos;
    }

    const idPer = await getListadoId('perno');
    if (idPer && pernos.length > 0) {
      const { rows: existentes } = await pool.query(
        `SELECT LOWER(TRIM(COALESCE(descripcion,''))) || '||' || LOWER(TRIM(COALESCE(tipo,''))) || '||' || LOWER(TRIM(COALESCE(calidad,''))) as clave
         FROM pernos WHERE id_listado = $1`, [idPer]
      );
      const claves = new Set(existentes.map(e => e.clave));
      let nuevos = 0;
      for (const r of pernos) {
        const clave = `${(r.descripcion||'').trim().toLowerCase()}||${(r.tipo||'').trim().toLowerCase()}||${(r.calidad||'').trim().toLowerCase()}`;
        if (!claves.has(clave)) nuevos++;
      }
      perNuevos = nuevos;
    }

    const idPla = await getListadoId('plano');
    if (idPla && planos.length > 0) {
      const { rows: existentes } = await pool.query(
        `SELECT LOWER(TRIM(COALESCE(plano,''))) || '||' || LOWER(TRIM(COALESCE(area,''))) as clave
         FROM planos WHERE id_listado = $1`, [idPla]
      );
      const claves = new Set(existentes.map(e => e.clave));
      let nuevos = 0;
      for (const r of planos) {
        const clave = `${(r.plano||'').trim().toLowerCase()}||${(r.area||'').trim().toLowerCase()}`;
        if (!claves.has(clave)) nuevos++;
      }
      plaNuevos = nuevos;
    }

    const totalNuevos = pmtNuevos + compNuevos + perNuevos + plaNuevos;
    const totalExcel = pmt.length + componentes.length + pernos.length + planos.length;

    res.status(200).json({
      nuevos: { pmt: pmtNuevos, componentes: compNuevos, pernos: perNuevos, planos: plaNuevos },
      totalNuevos,
      totalExcel,
    });
  } catch (err) {
    console.error("Error preview_import_ldm:", err);
    res.status(500).send("Error al verificar duplicados");
  }
};


export const import_ldm = async (req, res) => {
  const { id_equipo, pmt = [], componentes = [], pernos = [], planos = [], arbol } = req.body;
  const usuario = req.user?.id_usuario || 1;

  if (!id_equipo) return res.status(400).send("Falta id_equipo");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const getOrCreateListado = async (tipo) => {
      const r = await client.query(
        `SELECT id_listado FROM listado WHERE id_equipo = $1 AND tipo = $2 LIMIT 1`,
        [id_equipo, tipo]
      );
      if (r.rows.length > 0) return r.rows[0].id_listado;
      const n = await client.query(
        `INSERT INTO listado (id_equipo, tipo) VALUES ($1, $2) RETURNING id_listado`,
        [id_equipo, tipo]
      );
      return n.rows[0].id_listado;
    };

    let pmtInsertados = 0, pmtOmitidos = 0;
    let compInsertados = 0, compOmitidos = 0;
    let perInsertados = 0, perOmitidos = 0;
    let plaInsertados = 0, plaOmitidos = 0;

    if (pmt.length > 0) {
      const id_listado = await getOrCreateListado('pmt');
      const { rows: existentes } = await client.query(
        `SELECT LOWER(TRIM(COALESCE(marca,''))) || '||' || LOWER(TRIM(COALESCE(conjunto,''))) || '||' || LOWER(TRIM(COALESCE(material,''))) as clave
         FROM pmt WHERE id_listado = $1`,
        [id_listado]
      );
      const claves = new Set(existentes.map(e => e.clave));

      for (const r of pmt) {
        const clave = `${(r.marca||'').trim().toLowerCase()}||${(r.conjunto||'').trim().toLowerCase()}||${(r.material||'').trim().toLowerCase()}`;
        if (claves.has(clave)) { pmtOmitidos++; continue; }

        await client.query(
          `INSERT INTO pmt (marca, conjunto, plano, material, proceso, caracteristicas,
              largo, requerido, comentario, peso, id_listado, ingresa)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            r.marca      || null,
            r.conjunto   || null,
            r.plano      || null,
            r.material   || null,
            r.proceso    || null,
            r.caracteristicas || null,
            r.largo      || null,
            r.requerido  ?? null,
            r.comentario || null,
            r.peso       ?? null,
            id_listado,
            usuario,
          ]
        );
        pmtInsertados++;
      }
    }

    if (componentes.length > 0) {
      const id_listado = await getOrCreateListado('componente');
      const { rows: existentes } = await client.query(
        `SELECT LOWER(TRIM(COALESCE(pieza,''))) || '||' || LOWER(TRIM(COALESCE(conjunto,''))) as clave
         FROM componente WHERE id_listado = $1`,
        [id_listado]
      );
      const claves = new Set(existentes.map(e => e.clave));

      for (const r of componentes) {
        const clave = `${(r.pieza||'').trim().toLowerCase()}||${(r.conjunto||'').trim().toLowerCase()}`;
        if (claves.has(clave)) { compOmitidos++; continue; }

        await client.query(
          `INSERT INTO componente (pieza, categoria, uso, cantidad, unidad, material,
              conjunto, marca, tipo_componente, plano, id_listado, ingresa)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            r.pieza      || null,
            r.categoria  || null,
            r.uso        || null,
            r.cantidad   ?? null,
            r.unidad     || 'c/u',
            r.material   || null,
            r.conjunto   || null,
            r.marca      || null,
            'material',
            r.plano      || null,
            id_listado,
            usuario,
          ]
        );
        compInsertados++;
      }
    }

    if (pernos.length > 0) {
      const id_listado = await getOrCreateListado('perno');
      const { rows: existentes } = await client.query(
        `SELECT LOWER(TRIM(COALESCE(descripcion,''))) || '||' || LOWER(TRIM(COALESCE(tipo,''))) || '||' || LOWER(TRIM(COALESCE(calidad,''))) as clave
         FROM pernos WHERE id_listado = $1`,
        [id_listado]
      );
      const claves = new Set(existentes.map(e => e.clave));

      for (const r of pernos) {
        const clave = `${(r.descripcion||'').trim().toLowerCase()}||${(r.tipo||'').trim().toLowerCase()}||${(r.calidad||'').trim().toLowerCase()}`;
        if (claves.has(clave)) { perOmitidos++; continue; }

        await client.query(
          `INSERT INTO pernos (descripcion, tipo, longitud, cantidad, calidad, conjunto, id_listado, ingresa)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            r.descripcion || null,
            r.tipo        || null,
            r.longitud    || null,
            r.cantidad    ?? null,
            r.calidad     || null,
            r.conjunto    || null,
            id_listado,
            usuario,
          ]
        );
        perInsertados++;
      }
    }

    if (planos.length > 0) {
      const id_listado = await getOrCreateListado('plano');
      const { rows: existentes } = await client.query(
        `SELECT LOWER(TRIM(COALESCE(plano,''))) || '||' || LOWER(TRIM(COALESCE(area,''))) as clave
         FROM planos WHERE id_listado = $1`,
        [id_listado]
      );
      const claves = new Set(existentes.map(e => e.clave));

      for (const r of planos) {
        const clave = `${(r.plano||'').trim().toLowerCase()}||${(r.area||'').trim().toLowerCase()}`;
        if (claves.has(clave)) { plaOmitidos++; continue; }

        await client.query(
          `INSERT INTO planos (plano, area, componente, conjunto, descripcion, id_listado, ingresa)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            r.plano      || null,
            r.area       || null,
            r.componente || null,
            r.conjunto   || null,
            r.descripcion|| null,
            id_listado,
            usuario,
          ]
        );
        plaInsertados++;
      }
    }

    if (arbol) {
      await client.query(
        `UPDATE equipo SET arbol = $1 WHERE id_equipo = $2`,
        [JSON.stringify(arbol), id_equipo]
      );
    }
    await reconstruirArbol(client, id_equipo);

    await client.query("COMMIT");

    const totalOmitidos = pmtOmitidos + compOmitidos + perOmitidos + plaOmitidos;
    const resumen = {
      insertados: { pmt: pmtInsertados, componentes: compInsertados, pernos: perInsertados, planos: plaInsertados },
      omitidos:   { pmt: pmtOmitidos,   componentes: compOmitidos,   pernos: perOmitidos,   planos: plaOmitidos   },
      totalOmitidos,
    };
    res.status(200).json(resumen);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Error import_ldm:", err.message, err.detail || '');
    res.status(500).send("Error al importar LDM: " + (err.message || "Error interno"));
  } finally {
    client.release();
  }
};


export const get_arbol_equipo = async (req, res) => {
  const { id_equipo } = req.params;
  try {
    const result = await pool.query(
      `SELECT arbol, nombre_equipo, nro_equipo FROM equipo WHERE id_equipo = $1`,
      [id_equipo]
    );
    if (result.rows.length === 0) return res.status(404).send("Equipo no encontrado");
    const row = result.rows[0];
    if (row.arbol && !Array.isArray(row.arbol) && row.arbol.nodos) {
      row.arbol = row.arbol.nodos;
    }
    res.status(200).json(row);
  } catch (err) {
    console.error("Error get_arbol_equipo:", err);
    res.status(500).send("Error al obtener árbol");
  }
};

const ESTADOS_BLOQUEADOS = ['compra incompleta', 'comprado', 'recibido parcial', 'recibido completo'];
const ESTADO_COTIZACION  = 'en cotización';

export const bulk_delete_preview = async (req, res) => {
  const { tipo, id_equipo } = req.params;

  const config = {
    pmt:        { table: 'pmt',        listTipo: 'pmt',        hasEstado: true  },
    componente: { table: 'componente', listTipo: 'componente', hasEstado: true,  extraWhere: "AND COALESCE(tipo_componente, 'material') = 'material'" },
    electrico:  { table: 'componente', listTipo: 'electrico',  hasEstado: true,  extraWhere: "AND tipo_componente = 'electrico'" },
    perno:      { table: 'pernos',     listTipo: 'perno',      hasEstado: true  },
    plano:      { table: 'planos',     listTipo: 'plano',      hasEstado: false },
  };

  const cfg = config[tipo];
  if (!cfg) return res.status(400).send("Tipo inválido");

  try {
    const listResult = await pool.query(
      `SELECT id_listado FROM listado WHERE id_equipo = $1 AND tipo = $2 LIMIT 1`,
      [id_equipo, cfg.listTipo]
    );
    if (listResult.rows.length === 0) {
      return res.status(200).json({ enCotizacion: 0 });
    }
    const id_listado = listResult.rows[0].id_listado;

    let enCotizacion = 0;
    if (cfg.hasEstado) {
      const countCotiz = await pool.query(
        `SELECT COUNT(*) as n FROM ${cfg.table}
         WHERE id_listado = $1
         AND LOWER(TRIM(COALESCE(estado_compra, ''))) = $2
         ${cfg.extraWhere || ''}`,
        [id_listado, ESTADO_COTIZACION]
      );
      enCotizacion = parseInt(countCotiz.rows[0].n);
    }

    res.status(200).json({ enCotizacion });
  } catch (err) {
    console.error("Error bulk_delete_preview:", err);
    res.status(500).send("Error al consultar preview");
  }
};


export const bulk_delete = async (req, res) => {
  const { tipo, id_equipo } = req.params;
  const incluirCotizacion = req.query.incluirCotizacion === 'true';

  const config = {
    pmt:        { table: 'pmt',        idCol: 'id_pmt',        listTipo: 'pmt',        hasEstado: true  },
    componente: { table: 'componente', idCol: 'id_componente', listTipo: 'componente', hasEstado: true,  extraWhere: "AND COALESCE(tipo_componente, 'material') = 'material'" },
    electrico:  { table: 'componente', idCol: 'id_componente', listTipo: 'electrico',  hasEstado: true,  extraWhere: "AND tipo_componente = 'electrico'" },
    perno:      { table: 'pernos',     idCol: 'id_pernos',     listTipo: 'perno',      hasEstado: true  },
    plano:      { table: 'planos',     idCol: 'id_plano',      listTipo: 'plano',      hasEstado: false },
  };

  const cfg = config[tipo];
  if (!cfg) return res.status(400).send("Tipo inválido");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const listResult = await client.query(
      `SELECT id_listado FROM listado WHERE id_equipo = $1 AND tipo = $2 LIMIT 1`,
      [id_equipo, cfg.listTipo]
    );
    if (listResult.rows.length === 0) {
      await client.query("COMMIT");
      return res.status(200).json({ eliminados: 0, bloqueados: 0, enCotizacion: 0 });
    }
    const id_listado = listResult.rows[0].id_listado;

    let eliminados = 0;
    let bloqueados = 0;
    let enCotizacion = 0;

    if (cfg.hasEstado) {
      const countBlocked = await client.query(
        `SELECT COUNT(*) as n FROM ${cfg.table}
         WHERE id_listado = $1
         AND LOWER(TRIM(COALESCE(estado_compra, 'sin cotizar'))) IN ($2,$3,$4,$5)
         ${cfg.extraWhere || ''}`,
        [id_listado, ...ESTADOS_BLOQUEADOS]
      );
      bloqueados = parseInt(countBlocked.rows[0].n);

      const countCotiz = await client.query(
        `SELECT COUNT(*) as n FROM ${cfg.table}
         WHERE id_listado = $1
         AND LOWER(TRIM(COALESCE(estado_compra, ''))) = $2
         ${cfg.extraWhere || ''}`,
        [id_listado, ESTADO_COTIZACION]
      );
      enCotizacion = parseInt(countCotiz.rows[0].n);

      const delResult = await client.query(
        `DELETE FROM ${cfg.table}
         WHERE id_listado = $1
         AND (estado_compra IS NULL OR LOWER(TRIM(estado_compra)) NOT IN ($2,$3,$4,$5,$6))
         ${cfg.extraWhere || ''}`,
        [id_listado, ...ESTADOS_BLOQUEADOS, ESTADO_COTIZACION]
      );
      eliminados = delResult.rowCount;

      if (incluirCotizacion && enCotizacion > 0) {
        const delCotiz = await client.query(
          `DELETE FROM ${cfg.table}
           WHERE id_listado = $1
           AND LOWER(TRIM(COALESCE(estado_compra, ''))) = $2
           ${cfg.extraWhere || ''}`,
          [id_listado, ESTADO_COTIZACION]
        );
        eliminados += delCotiz.rowCount;
        enCotizacion = 0;
      }
    } else {
      const delResult = await client.query(
        `DELETE FROM ${cfg.table} WHERE id_listado = $1`,
        [id_listado]
      );
      eliminados = delResult.rowCount;
    }

    await reconstruirArbol(client, id_equipo);

    await client.query("COMMIT");
    res.status(200).json({ eliminados, bloqueados, enCotizacion });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Error bulk_delete:", err);
    res.status(500).send("Error al eliminar registros");
  } finally {
    client.release();
  }
};


export const delete_arbol_preview = async (req, res) => {
  const { id_equipo } = req.params;

  try {
    const { rows: listados } = await pool.query(
      `SELECT id_listado, tipo FROM listado WHERE id_equipo = $1`,
      [id_equipo]
    );

    let totalEnCotizacion = 0;
    const tablas = {
      pmt:        { table: 'pmt',        hasEstado: true  },
      componente: { table: 'componente', hasEstado: true  },
      electrico:  { table: 'componente', hasEstado: true  },
      perno:      { table: 'pernos',     hasEstado: true  },
      plano:      { table: 'planos',     hasEstado: false },
    };

    for (const { id_listado, tipo } of listados) {
      const cfg = tablas[tipo];
      if (!cfg || !cfg.hasEstado) continue;

      const countCotiz = await pool.query(
        `SELECT COUNT(*) as n FROM ${cfg.table}
         WHERE id_listado = $1
         AND LOWER(TRIM(COALESCE(estado_compra, ''))) = $2`,
        [id_listado, ESTADO_COTIZACION]
      );
      totalEnCotizacion += parseInt(countCotiz.rows[0].n);
    }

    res.status(200).json({ enCotizacion: totalEnCotizacion });
  } catch (err) {
    console.error("Error delete_arbol_preview:", err);
    res.status(500).send("Error al consultar preview");
  }
};


export const delete_arbol_y_listados = async (req, res) => {
  const { id_equipo } = req.params;
  const incluirCotizacion = req.query.incluirCotizacion === 'true';

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: listados } = await client.query(
      `SELECT id_listado, tipo FROM listado WHERE id_equipo = $1`,
      [id_equipo]
    );

    let totalEliminados = 0;
    let totalBloqueados = 0;
    let totalEnCotizacion = 0;

    for (const { id_listado, tipo } of listados) {
      const tablas = {
        pmt:        { table: 'pmt',        hasEstado: true  },
        componente: { table: 'componente', hasEstado: true  },
        electrico:  { table: 'componente', hasEstado: true  },
        perno:      { table: 'pernos',     hasEstado: true  },
        plano:      { table: 'planos',     hasEstado: false },
      };
      const cfg = tablas[tipo];
      if (!cfg) continue;

      if (cfg.hasEstado) {
        const countBlocked = await client.query(
          `SELECT COUNT(*) as n FROM ${cfg.table}
           WHERE id_listado = $1
           AND LOWER(TRIM(COALESCE(estado_compra, 'sin cotizar'))) IN ($2,$3,$4,$5)`,
          [id_listado, ...ESTADOS_BLOQUEADOS]
        );
        totalBloqueados += parseInt(countBlocked.rows[0].n);

        const countCotiz = await client.query(
          `SELECT COUNT(*) as n FROM ${cfg.table}
           WHERE id_listado = $1
           AND LOWER(TRIM(COALESCE(estado_compra, ''))) = $2`,
          [id_listado, ESTADO_COTIZACION]
        );
        totalEnCotizacion += parseInt(countCotiz.rows[0].n);

        const del = await client.query(
          `DELETE FROM ${cfg.table}
           WHERE id_listado = $1
           AND (estado_compra IS NULL OR LOWER(TRIM(estado_compra)) NOT IN ($2,$3,$4,$5,$6))`,
          [id_listado, ...ESTADOS_BLOQUEADOS, ESTADO_COTIZACION]
        );
        totalEliminados += del.rowCount;

        if (incluirCotizacion) {
          const delCotiz = await client.query(
            `DELETE FROM ${cfg.table}
             WHERE id_listado = $1
             AND LOWER(TRIM(COALESCE(estado_compra, ''))) = $2`,
            [id_listado, ESTADO_COTIZACION]
          );
          totalEliminados += delCotiz.rowCount;
        }
      } else {
        const del = await client.query(
          `DELETE FROM ${cfg.table} WHERE id_listado = $1`,
          [id_listado]
        );
        totalEliminados += del.rowCount;
      }

      const remaining = await client.query(
        `SELECT COUNT(*) as n FROM ${cfg.table} WHERE id_listado = $1`,
        [id_listado]
      );
      if (parseInt(remaining.rows[0].n) === 0) {
        await client.query(`DELETE FROM listado WHERE id_listado = $1`, [id_listado]);
      }
    }

    const { rows: remainingListados } = await client.query(
      `SELECT id_listado FROM listado WHERE id_equipo = $1 LIMIT 1`,
      [id_equipo]
    );
    if (remainingListados.length > 0) {
      await reconstruirArbol(client, id_equipo);
    } else {
      await client.query(
        `UPDATE equipo SET arbol = NULL WHERE id_equipo = $1`,
        [id_equipo]
      );
    }

    await client.query("COMMIT");

    const enCotizacion = incluirCotizacion ? 0 : totalEnCotizacion;
    res.status(200).json({ eliminados: totalEliminados, bloqueados: totalBloqueados, enCotizacion });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Error delete_arbol_y_listados:", err);
    res.status(500).send("Error al eliminar árbol y listados");
  } finally {
    client.release();
  }
};


function esEnsamblajeSufijo(sufijo) {
  if (!sufijo) return false;
  return /^[AaEe]\d+$/.test(sufijo);
}

function extraerEsqueleto(nodos) {
  if (!Array.isArray(nodos)) return [];
  const resultado = [];
  for (const nodo of nodos) {
    if (nodo.esEnsamblaje || esEnsamblajeSufijo(nodo.sufijo)) {
      resultado.push({
        label:         nodo.label,
        sufijo:        nodo.sufijo,
        marcaCompleta: nodo.marcaCompleta || nodo.sufijo,
        descripcion:   nodo.descripcion || `Conjunto ${nodo.sufijo}`,
        esEnsamblaje:  true,
        children:      extraerEsqueleto(nodo.children || []),
      });
    }
  }
  return resultado;
}

function agruparMaterialesPorConjunto(pmts, componentes, pernos) {
  const mapa = new Map();
  const getList = (conj) => {
    const key = conj || 'A0';
    if (!mapa.has(key)) mapa.set(key, []);
    return mapa.get(key);
  };

  for (const p of pmts) {
    const sufijo      = p.marca || '—';
    const descripcion = p.caracteristicas || p.material || '';
    getList(p.conjunto).push({
      label:         sufijo + (descripcion ? ' - ' + descripcion : ''),
      marcaCompleta: sufijo,
      sufijo,
      mat:           p.material,
      descripcion,
      tipo:          'pmt',
      children:      [],
    });
  }

  for (const c of componentes) {
    const tipo      = c.tipo_componente === 'electrico' ? 'electrico' : 'componente';
    const sufijo    = c.pieza || '—';
    const descripcion = c.material || c.pieza || '';
    getList(c.conjunto).push({
      label:         sufijo + (descripcion ? ' - ' + descripcion : ''),
      marcaCompleta: c.marca || c.pieza || '—',
      sufijo,
      mat:           c.categoria,
      descripcion,
      tipo,
      children:      [],
    });
  }

  for (const pe of pernos) {
    const sufijo      = pe.tipo || '—';
    const descripcion = `${pe.descripcion || ''} ${pe.tipo || ''}`.trim();
    getList(pe.conjunto || 'Pernería').push({
      label:         sufijo + (descripcion ? ' - ' + descripcion : ''),
      marcaCompleta: pe.descripcion || '—',
      sufijo,
      mat:           'Pernos',
      descripcion,
      tipo:          'perno',
      children:      [],
    });
  }

  return mapa;
}

function poblarEsqueleto(esqueleto, materialesPorConjunto) {
  const conjuntosUsados = new Set();

  function poblar(nodos) {
    for (const nodo of nodos) {
      const subEnsamblajes = (nodo.children || []).filter(
        c => c.esEnsamblaje || esEnsamblajeSufijo(c.sufijo)
      );
      poblar(subEnsamblajes);

      const materiales = materialesPorConjunto.get(nodo.sufijo) || [];
      conjuntosUsados.add(nodo.sufijo);

      nodo.children = [...subEnsamblajes, ...materiales];
    }
  }

  poblar(esqueleto);

  for (const [nombre, materiales] of materialesPorConjunto) {
    if (!conjuntosUsados.has(nombre) && materiales.length > 0) {
      if (nombre === 'A0') {
        esqueleto.push(...materiales);
      } else {
        esqueleto.push({
          label:         nombre,
          marcaCompleta: nombre,
          sufijo:        nombre,
          descripcion:   `Conjunto ${nombre}`,
          esEnsamblaje:  true,
          children:      materiales,
        });
      }
    }
  }

  return esqueleto;
}

export async function reconstruirArbol(clientOrPool, id_equipo) {
  const db = clientOrPool || pool;

  const { rows: [equipo] } = await db.query(
    `SELECT arbol FROM equipo WHERE id_equipo = $1`, [id_equipo]
  );
  let arbolExistente = equipo?.arbol || null;
  if (typeof arbolExistente === 'string') {
    try { arbolExistente = JSON.parse(arbolExistente); } catch { arbolExistente = null; }
  }

  let esqueleto = null;
  if (arbolExistente) {
    if (arbolExistente._esqueleto) {
      esqueleto = arbolExistente._esqueleto;
    } else if (!Array.isArray(arbolExistente) && arbolExistente.children) {
      esqueleto = extraerEsqueleto(arbolExistente.children);
    } else if (Array.isArray(arbolExistente)) {
      const extracted = extraerEsqueleto(arbolExistente);
      if (extracted.length > 0) esqueleto = extracted;
    }
  }

  const [pmtRows, compRows, pernoRows, planoRows] = await Promise.all([
    db.query(`
      SELECT p.marca, p.conjunto, p.material, p.caracteristicas, p.proceso
      FROM pmt p JOIN listado l ON p.id_listado = l.id_listado
      WHERE l.id_equipo = $1
    `, [id_equipo]),
    db.query(`
      SELECT c.pieza, c.conjunto, c.material, c.categoria, c.marca, c.tipo_componente
      FROM componente c JOIN listado l ON c.id_listado = l.id_listado
      WHERE l.id_equipo = $1
    `, [id_equipo]),
    db.query(`
      SELECT pe.descripcion, pe.tipo, pe.calidad, pe.cantidad, pe.conjunto
      FROM pernos pe JOIN listado l ON pe.id_listado = l.id_listado
      WHERE l.id_equipo = $1
    `, [id_equipo]),
    db.query(`
      SELECT pl.plano, pl.area, pl.conjunto, pl.descripcion
      FROM planos pl JOIN listado l ON pl.id_listado = l.id_listado
      WHERE l.id_equipo = $1
    `, [id_equipo]),
  ]);

  let nodos;
  if (esqueleto && esqueleto.length > 0) {
    const esqClone = JSON.parse(JSON.stringify(esqueleto));
    const materialesPorConjunto = agruparMaterialesPorConjunto(
      pmtRows.rows, compRows.rows, pernoRows.rows
    );
    nodos = poblarEsqueleto(esqClone, materialesPorConjunto);
  } else {
    nodos = construirArbolDesdeDB(
      pmtRows.rows, compRows.rows, pernoRows.rows, planoRows.rows
    );
  }

  const arbolGuardar = esqueleto && esqueleto.length > 0
    ? { _esqueleto: esqueleto, nodos }
    : nodos;

  await db.query(
    `UPDATE equipo SET arbol = $1 WHERE id_equipo = $2`,
    [JSON.stringify(arbolGuardar), id_equipo]
  );
  return nodos;
}

function construirArbolDesdeDB(pmts, componentes, pernos, planos) {
  const conjuntos = new Map();
  const getConjunto = (nombre) => {
    if (!conjuntos.has(nombre)) {
      conjuntos.set(nombre, {
        label: nombre,
        marcaCompleta: nombre,
        sufijo: nombre,
        descripcion: `Conjunto ${nombre}`,
        esEnsamblaje: true,
        children: [],
      });
    }
    return conjuntos.get(nombre);
  };

  for (const p of pmts) {
    const conj = getConjunto(p.conjunto || 'A0');
    const sufijo = p.marca || '—';
    const descripcion = p.caracteristicas || p.material || '';
    conj.children.push({
      label: sufijo + (descripcion ? ' - ' + descripcion : ''),
      marcaCompleta: sufijo,
      sufijo,
      mat: p.material,
      descripcion,
      tipo: 'pmt',
      children: [],
    });
  }

  for (const comp of componentes) {
    const tipo = comp.tipo_componente === 'electrico' ? 'electrico' : 'componente';
    const conj = getConjunto(comp.conjunto || 'A0');
    const sufijo = comp.pieza || '—';
    const descripcion = comp.material || comp.pieza || '';
    conj.children.push({
      label: sufijo + (descripcion ? ' - ' + descripcion : ''),
      marcaCompleta: comp.marca || comp.pieza || '—',
      sufijo,
      mat: comp.categoria,
      descripcion,
      tipo,
      children: [],
    });
  }

  for (const pe of pernos) {
    const conj = getConjunto(pe.conjunto || 'Pernería');
    const sufijo = pe.tipo || '—';
    const descripcion = `${pe.descripcion || ''} ${pe.tipo || ''}`.trim();
    conj.children.push({
      label: sufijo + (descripcion ? ' - ' + descripcion : ''),
      marcaCompleta: pe.descripcion || '—',
      sufijo,
      mat: 'Pernos',
      descripcion,
      tipo: 'perno',
      children: [],
    });
  }

  return Array.from(conjuntos.values());
}

function patchArbol(arbol, pmts, componentes, pernos, planos) {
  const marcasEnArbol = new Set();
  const recolectar = (nodos) => {
    for (const n of nodos) {
      if (n.marcaCompleta) marcasEnArbol.add(n.marcaCompleta);
      if (n.children?.length) recolectar(n.children);
    }
  };
  recolectar(arbol);

  const findOrCreateConjunto = (nombre) => {
    const buscar = (nodos) => {
      for (const n of nodos) {
        if (n.sufijo === nombre && n.esEnsamblaje) return n;
        if (n.children?.length) {
          const found = buscar(n.children);
          if (found) return found;
        }
      }
      return null;
    };
    let nodo = buscar(arbol);
    if (!nodo) {
      nodo = {
        label: nombre,
        marcaCompleta: nombre,
        sufijo: nombre,
        descripcion: `Conjunto ${nombre} (manual)`,
        esEnsamblaje: true,
        children: [],
      };
      arbol.push(nodo);
    }
    return nodo;
  };

  for (const p of pmts) {
    const marca = p.marca || '—';
    if (marcasEnArbol.has(marca)) continue;
    const conj = findOrCreateConjunto(p.conjunto || 'A0');
    const descripcion = p.caracteristicas || p.material || '';
    conj.children.push({
      label: marca + (descripcion ? ' - ' + descripcion : ''),
      marcaCompleta: marca,
      sufijo: marca,
      mat: p.material,
      descripcion,
      tipo: 'pmt',
      origen: 'manual',
      children: [],
    });
  }

  for (const comp of componentes) {
    const marca = comp.marca || comp.pieza || '—';
    if (marcasEnArbol.has(marca)) continue;
    const conj = findOrCreateConjunto(comp.conjunto || 'A0');
    const sufijo = comp.pieza || '—';
    const descripcion = comp.material || comp.pieza || '';
    conj.children.push({
      label: sufijo + (descripcion ? ' - ' + descripcion : ''),
      marcaCompleta: marca,
      sufijo,
      mat: comp.categoria,
      descripcion,
      tipo: comp.tipo_componente === 'electrico' ? 'electrico' : 'componente',
      origen: 'manual',
      children: [],
    });
  }

  for (const pe of pernos) {
    const desc = pe.descripcion || '—';
    if (marcasEnArbol.has(desc)) continue;
    const conj = findOrCreateConjunto(pe.conjunto || 'Pernería');
    const sufijo = pe.tipo || '—';
    const descripcion = `${pe.descripcion || ''} ${pe.tipo || ''}`.trim();
    conj.children.push({
      label: sufijo + (descripcion ? ' - ' + descripcion : ''),
      marcaCompleta: desc,
      sufijo,
      mat: 'Pernos',
      descripcion,
      tipo: 'perno',
      origen: 'manual',
      children: [],
    });
  }

  return arbol;
}