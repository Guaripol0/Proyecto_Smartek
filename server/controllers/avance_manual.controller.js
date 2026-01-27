import pool from "../db.js";

// Obtener avance manual de un equipo específico
export const getAvanceManualByEquipo = async (req, res) => {
    const { id_equipo } = req.params;

    try {
        const result = await pool.query(
            `SELECT id_equipo, estructura, integracion, electrico, updated_at, updated_by
             FROM avance_manual
             WHERE id_equipo = $1`,
            [id_equipo]
        );

        if (result.rows.length === 0) {
            // Si no existe, devolver valores por defecto
            return res.json({
                id_equipo: parseInt(id_equipo),
                estructura: 0,
                integracion: 0,
                electrico: 0,
                updated_at: null,
                updated_by: null
            });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Error obteniendo avance manual:', error);
        res.status(500).json({ error: 'Error al obtener avance manual' });
    }
};

// Obtener avance manual de múltiples equipos (por IDs)
export const getAvanceManualByEquipos = async (req, res) => {
    const { equipos } = req.query;

    if (!equipos) {
        return res.status(400).json({ error: 'Debe proporcionar IDs de equipos' });
    }

    const equipoIds = equipos.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));

    if (equipoIds.length === 0) {
        return res.status(400).json({ error: 'IDs de equipos inválidos' });
    }

    try {
        const result = await pool.query(
            `SELECT id_equipo, estructura, integracion, electrico, updated_at, updated_by
             FROM avance_manual
             WHERE id_equipo = ANY($1)`,
            [equipoIds]
        );

        // Crear un mapa con los resultados
        const avanceMap = {};
        result.rows.forEach(row => {
            avanceMap[row.id_equipo] = row;
        });

        // Completar con valores por defecto para equipos sin registro
        equipoIds.forEach(id => {
            if (!avanceMap[id]) {
                avanceMap[id] = {
                    id_equipo: id,
                    estructura: 0,
                    integracion: 0,
                    electrico: 0,
                    updated_at: null,
                    updated_by: null
                };
            }
        });

        res.json(avanceMap);
    } catch (error) {
        console.error('Error obteniendo avances manuales:', error);
        res.status(500).json({ error: 'Error al obtener avances manuales' });
    }
};

// Obtener avance manual de todos los equipos de una OT
export const getAvanceManualByOT = async (req, res) => {
    const { id_ot } = req.params;

    try {
        const result = await pool.query(
            `SELECT am.id_equipo, am.estructura, am.integracion, am.electrico, 
                    am.updated_at, am.updated_by,
                    e.nro_equipo, e.nombre_equipo
             FROM equipo e
             LEFT JOIN avance_manual am ON am.id_equipo = e.id_equipo
             WHERE e.id_ot = $1
             ORDER BY e.nro_equipo`,
            [id_ot]
        );

        // Mapear resultados, usando valores por defecto si no hay registro
        const avances = result.rows.map(row => ({
            id_equipo: row.id_equipo,
            nro_equipo: row.nro_equipo,
            nombre_equipo: row.nombre_equipo,
            estructura: row.estructura ?? 0,
            integracion: row.integracion ?? 0,
            electrico: row.electrico ?? 0,
            updated_at: row.updated_at,
            updated_by: row.updated_by
        }));

        res.json(avances);
    } catch (error) {
        console.error('Error obteniendo avances manuales por OT:', error);
        res.status(500).json({ error: 'Error al obtener avances manuales' });
    }
};

// Guardar/Actualizar avance manual de un equipo (upsert)
export const upsertAvanceManual = async (req, res) => {
    const { id_equipo } = req.params;
    const { estructura, integracion, electrico } = req.body;
    const id_usuario = req.userId; // Viene del middleware de autenticación

    // Validar valores
    const validarPorcentaje = (valor) => {
        const num = parseFloat(valor);
        if (isNaN(num)) return 0;
        return Math.min(100, Math.max(0, num));
    };

    const estructuraVal = validarPorcentaje(estructura);
    const integracionVal = validarPorcentaje(integracion);
    const electricoVal = validarPorcentaje(electrico);

    try {
        // Verificar que el equipo existe
        const equipoCheck = await pool.query(
            'SELECT id_equipo FROM equipo WHERE id_equipo = $1',
            [id_equipo]
        );

        if (equipoCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Equipo no encontrado' });
        }

        // Upsert: insertar o actualizar
        const result = await pool.query(
            `INSERT INTO avance_manual (id_equipo, estructura, integracion, electrico, updated_by)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (id_equipo) 
             DO UPDATE SET 
                estructura = EXCLUDED.estructura,
                integracion = EXCLUDED.integracion,
                electrico = EXCLUDED.electrico,
                updated_by = EXCLUDED.updated_by,
                updated_at = CURRENT_TIMESTAMP
             RETURNING *`,
            [id_equipo, estructuraVal, integracionVal, electricoVal, id_usuario]
        );

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Error guardando avance manual:', error);
        res.status(500).json({ error: 'Error al guardar avance manual' });
    }
};

// Guardar/Actualizar avance manual de múltiples equipos a la vez
export const upsertAvanceManualBulk = async (req, res) => {
    const { avances } = req.body; // Array de { id_equipo, estructura, integracion, electrico }
    const id_usuario = req.userId;

    if (!Array.isArray(avances) || avances.length === 0) {
        return res.status(400).json({ error: 'Debe proporcionar un array de avances' });
    }

    const validarPorcentaje = (valor) => {
        const num = parseFloat(valor);
        if (isNaN(num)) return 0;
        return Math.min(100, Math.max(0, num));
    };

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const resultados = [];

        for (const avance of avances) {
            const { id_equipo, estructura, integracion, electrico } = avance;

            if (!id_equipo) continue;

            const result = await client.query(
                `INSERT INTO avance_manual (id_equipo, estructura, integracion, electrico, updated_by)
                 VALUES ($1, $2, $3, $4, $5)
                 ON CONFLICT (id_equipo) 
                 DO UPDATE SET 
                    estructura = EXCLUDED.estructura,
                    integracion = EXCLUDED.integracion,
                    electrico = EXCLUDED.electrico,
                    updated_by = EXCLUDED.updated_by,
                    updated_at = CURRENT_TIMESTAMP
                 RETURNING *`,
                [
                    id_equipo,
                    validarPorcentaje(estructura),
                    validarPorcentaje(integracion),
                    validarPorcentaje(electrico),
                    id_usuario
                ]
            );

            resultados.push(result.rows[0]);
        }

        await client.query('COMMIT');

        res.json({
            mensaje: `${resultados.length} registros actualizados`,
            avances: resultados
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error guardando avances manuales:', error);
        res.status(500).json({ error: 'Error al guardar avances manuales' });
    } finally {
        client.release();
    }
};

// Eliminar avance manual de un equipo (resetear a valores por defecto)
export const deleteAvanceManual = async (req, res) => {
    const { id_equipo } = req.params;

    try {
        const result = await pool.query(
            'DELETE FROM avance_manual WHERE id_equipo = $1 RETURNING *',
            [id_equipo]
        );

        if (result.rows.length === 0) {
            return res.json({ mensaje: 'No había registro para eliminar' });
        }

        res.json({ mensaje: 'Avance manual eliminado', eliminado: result.rows[0] });
    } catch (error) {
        console.error('Error eliminando avance manual:', error);
        res.status(500).json({ error: 'Error al eliminar avance manual' });
    }
};