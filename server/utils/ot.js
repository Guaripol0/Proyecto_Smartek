const pool = require('../db');

async function actualizarPresupuestoOt(id_ot) {
  try {
    const result = await pool.query(
      "SELECT COALESCE(SUM(presupuesto), 0) AS total FROM equipo WHERE id_ot = $1",
      [id_ot]
    );
    const total = result.rows[0].total;

    await pool.query(
      "UPDATE ot SET presupuesto = $1 WHERE id_ot = $2",
      [total, id_ot]
    );
  } catch (err) {
    console.error("Error al actualizar presupuesto de la OT:", err);
    throw err;
  }
}

module.exports = {
  actualizarPresupuestoOt,
};

