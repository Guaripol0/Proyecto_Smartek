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

    if (pmt.length > 0) {
      const id_listado = await getOrCreateListado('pmt');
      for (const r of pmt) {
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
      }
    }

    if (componentes.length > 0) {
      const id_listado = await getOrCreateListado('componente');
      for (const r of componentes) {
        await client.query(
          `INSERT INTO componente (pieza, categoria, uso, cantidad, unidad, material,
              conjunto, marca, tipo_componente, id_listado, ingresa)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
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
            id_listado,
            usuario,
          ]
        );
      }
    }

    if (pernos.length > 0) {
      const id_listado = await getOrCreateListado('perno');
      for (const r of pernos) {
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
      }
    }

    if (planos.length > 0) {
      const id_listado = await getOrCreateListado('plano');
      for (const r of planos) {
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
      }
    }

    if (arbol) {
      await client.query(
        `UPDATE equipo SET arbol = $1 WHERE id_equipo = $2`,
        [JSON.stringify(arbol), id_equipo]
      );
    }

    await client.query("COMMIT");
    res.status(200).send(
      `Importación exitosa: ${pmt.length} PMT, ${componentes.length} componentes, ` +
      `${pernos.length} pernos, ${planos.length} planos.`
    );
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
    res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error("Error get_arbol_equipo:", err);
    res.status(500).send("Error al obtener árbol");
  }
};

const ESTADOS_BLOQUEADOS = ['compra incompleta', 'comprado', 'recibido parcial', 'recibido completo'];


export const bulk_delete = async (req, res) => {
  const { tipo, id_equipo } = req.params;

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
      return res.status(200).json({ eliminados: 0, bloqueados: 0 });
    }
    const id_listado = listResult.rows[0].id_listado;

    let eliminados = 0;
    let bloqueados = 0;

    if (cfg.hasEstado) {
      const countBlocked = await client.query(
        `SELECT COUNT(*) as n FROM ${cfg.table}
         WHERE id_listado = $1
         AND LOWER(TRIM(COALESCE(estado_compra, 'sin cotizar'))) IN ($2,$3,$4,$5)
         ${cfg.extraWhere || ''}`,
        [id_listado, ...ESTADOS_BLOQUEADOS]
      );
      bloqueados = parseInt(countBlocked.rows[0].n);

      const delResult = await client.query(
        `DELETE FROM ${cfg.table}
         WHERE id_listado = $1
         AND (estado_compra IS NULL OR LOWER(TRIM(estado_compra)) NOT IN ($2,$3,$4,$5))
         ${cfg.extraWhere || ''}`,
        [id_listado, ...ESTADOS_BLOQUEADOS]
      );
      eliminados = delResult.rowCount;
    } else {
      const delResult = await client.query(
        `DELETE FROM ${cfg.table} WHERE id_listado = $1`,
        [id_listado]
      );
      eliminados = delResult.rowCount;
    }

    await client.query("COMMIT");
    res.status(200).json({ eliminados, bloqueados });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Error bulk_delete:", err);
    res.status(500).send("Error al eliminar registros");
  } finally {
    client.release();
  }
};


export const delete_arbol_y_listados = async (req, res) => {
  const { id_equipo } = req.params;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: listados } = await client.query(
      `SELECT id_listado, tipo FROM listado WHERE id_equipo = $1`,
      [id_equipo]
    );

    let totalEliminados = 0;
    let totalBloqueados = 0;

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

        const del = await client.query(
          `DELETE FROM ${cfg.table}
           WHERE id_listado = $1
           AND (estado_compra IS NULL OR LOWER(TRIM(estado_compra)) NOT IN ($2,$3,$4,$5))`,
          [id_listado, ...ESTADOS_BLOQUEADOS]
        );
        totalEliminados += del.rowCount;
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

    await client.query(
      `UPDATE equipo SET arbol = NULL WHERE id_equipo = $1`,
      [id_equipo]
    );

    await client.query("COMMIT");

    let msg = `Árbol eliminado. ${totalEliminados} registros eliminados.`;
    if (totalBloqueados > 0) {
      msg += ` ${totalBloqueados} ítems comprados fueron conservados.`;
    }
    res.status(200).json({ message: msg, eliminados: totalEliminados, bloqueados: totalBloqueados });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Error delete_arbol_y_listados:", err);
    res.status(500).send("Error al eliminar árbol y listados");
  } finally {
    client.release();
  }
};



export async function reconstruirArbol(clientOrPool, id_equipo) {
  const db = clientOrPool || pool;

  const { rows: [equipo] } = await db.query(
    `SELECT arbol FROM equipo WHERE id_equipo = $1`, [id_equipo]
  );
  let arbolExistente = equipo?.arbol || null;
  if (typeof arbolExistente === 'string') {
    try { arbolExistente = JSON.parse(arbolExistente); } catch { arbolExistente = null; }
  }
  if (arbolExistente && !Array.isArray(arbolExistente)) arbolExistente = null;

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

  if (arbolExistente) {
    const arbolActualizado = patchArbol(
      arbolExistente,
      pmtRows.rows,
      compRows.rows,
      pernoRows.rows,
      planoRows.rows
    );
    await db.query(
      `UPDATE equipo SET arbol = $1 WHERE id_equipo = $2`,
      [JSON.stringify(arbolActualizado), id_equipo]
    );
    return arbolActualizado;
  }

  const arbol = construirArbolDesdeDB(
    pmtRows.rows, compRows.rows, pernoRows.rows, planoRows.rows
  );
  await db.query(
    `UPDATE equipo SET arbol = $1 WHERE id_equipo = $2`,
    [JSON.stringify(arbol), id_equipo]
  );
  return arbol;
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