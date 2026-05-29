const db = require('../db');


// ─────────────────────────────────────────────
// GET /api/residuos
// ─────────────────────────────────────────────
exports.obtenerResiduos = async (req, res) => {
  try {
    const [residuos] = await db.query(`
      SELECT
        id_residuo,
        nombre,
        departamento,
        area,
        tipo_residuo,
        peso_kg,
        DATE_FORMAT(fecha_registro, '%d/%m/%Y %H:%i:%s') AS fecha_registro
      FROM residuos
      ORDER BY fecha_registro DESC
    `);
    res.json(residuos);
  } catch (err) {
    console.warn('⚠️ Error:', err.message);
    try {
      const [residuos] = await db.query(`
        SELECT 
          *, 
          DATE_FORMAT(fecha_registro, '%d/%m/%Y %H:%i:%s') AS fecha_registro_formateada 
        FROM residuos 
        ORDER BY fecha_registro DESC
      `);
      res.json(residuos);
    } catch (err2) {
      console.error('❌ Error al obtener residuos:', err2);
      res.status(500).json({ mensaje: 'Error al obtener residuos', error: err2.message });
    }
  }
};

// ─────────────────────────────────────────────
// GET /api/residuos/:id
// ─────────────────────────────────────────────
exports.obtenerResiduoPorId = async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await db.query(`
      SELECT 
        *,
        DATE_FORMAT(fecha_registro, '%d/%m/%Y %H:%i:%s') AS fecha_registro_formateada
      FROM residuos 
      WHERE id_residuo = ?
    `, [id]);
    if (result.length === 0) {
      return res.status(404).json({ mensaje: 'Residuo no encontrado' });
    }
    res.json(result[0]);
  } catch (err) {
    console.error('❌ Error al obtener residuo:', err);
    res.status(500).json({ mensaje: 'Error al obtener residuo', error: err.message });
  }
};

// ─────────────────────────────────────────────
// POST /api/residuos
// ─────────────────────────────────────────────
exports.agregarResiduo = async (req, res) => {
  const { nombre, departamento, area, tipo_residuo, peso_kg } = req.body;

  if (!departamento || !area || !tipo_residuo || !peso_kg) {
    return res.status(400).json({ mensaje: 'Faltan campos obligatorios' });
  }

  try {
    const [result] = await db.query(`
      INSERT INTO residuos (nombre, departamento, area, tipo_residuo, peso_kg)
      VALUES (?, ?, ?, ?, ?)
    `, [nombre || null, departamento, area, tipo_residuo.toLowerCase(), peso_kg]);

    res.status(201).json({ id_residuo: result.insertId });
  } catch (err) {
    console.error('❌ Error al agregar residuo:', err);
    res.status(500).json({ mensaje: 'Error al agregar residuo', error: err.message });
  }
};

// ─────────────────────────────────────────────
// PUT /api/residuos/:id
// ─────────────────────────────────────────────
exports.actualizarResiduo = async (req, res) => {
  const { id } = req.params;
  const { nombre, departamento, area, tipo_residuo, peso_kg } = req.body;

  try {
    const [result] = await db.query(`
      UPDATE residuos
      SET nombre = ?, departamento = ?, area = ?, tipo_residuo = ?, peso_kg = ?
      WHERE id_residuo = ?
    `, [nombre || null, departamento, area, tipo_residuo.toLowerCase(), peso_kg, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'Residuo no encontrado' });
    }

    const [updated] = await db.query(
      'SELECT * FROM residuos WHERE id_residuo = ?',
      [id]
    );
    res.json(updated[0]);
  } catch (err) {
    console.error('❌ Error al actualizar residuo:', err);
    res.status(500).json({ mensaje: 'Error al actualizar residuo', error: err.message });
  }
};

// ─────────────────────────────────────────────
// DELETE /api/residuos/:id
// ─────────────────────────────────────────────
exports.eliminarResiduo = async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await db.query('DELETE FROM residuos WHERE id_residuo = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'Residuo no encontrado' });
    }
    res.json({ mensaje: 'Residuo eliminado correctamente' });
  } catch (err) {
    console.error('❌ Error al eliminar residuo:', err);
    res.status(500).json({ mensaje: 'Error al eliminar residuo', error: err.message });
  }
};