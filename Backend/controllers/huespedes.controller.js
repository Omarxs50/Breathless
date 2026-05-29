const db = require('../db');

// ─────────────────────────────────────────────
// GET /api/huespedes?anio=2026&mes=5&periodo=quincena1
// ─────────────────────────────────────────────
exports.verificarHuesped = async (req, res) => {

  try {

    const anio = Number(req.query.anio);
    const mes = Number(req.query.mes);
    const periodo = req.query.periodo || 'mes_completo';

    if (!anio || !mes || mes < 1 || mes > 12) {

      return res.status(400).json({
        ok: false,
        mensaje: 'Parámetros inválidos'
      });

    }

    const [rows] = await db.query(
      `
      SELECT 
        id_huesped,
        total_huespedes,
        temporada,
        noches_promedio,
        periodo,
        notas
      FROM huespedes
      WHERE anio = ?
        AND mes = ?
        AND periodo = ?
      LIMIT 1
      `,
      [anio, mes, periodo]
    );

    if (rows.length > 0) {

      return res.json({
        existe: true,
        datos: rows[0]
      });

    }

    return res.json({
      existe: false
    });

  } catch (err) {

    console.error('❌ Error verificarHuesped:', err);

    res.status(500).json({
      ok: false,
      mensaje: 'Error al verificar período',
      error: err.message
    });

  }

};

// ─────────────────────────────────────────────
// POST /api/huespedes
// ─────────────────────────────────────────────
exports.upsertHuesped = async (req, res) => {

  try {

    const {
      id,
      anio,
      mes,
      periodo = 'mes_completo',
      total_huespedes,
      noches_promedio,
      temporada,
      notas
    } = req.body;

    // ─────────────────────────
    // VALIDACIONES
    // ─────────────────────────

    if (!anio || anio < 2020 || anio > 2099) {

      return res.status(400).json({
        ok: false,
        mensaje: 'Año inválido'
      });

    }

    if (!mes || mes < 1 || mes > 12) {

      return res.status(400).json({
        ok: false,
        mensaje: 'Mes inválido'
      });

    }

    if (total_huespedes == null || total_huespedes < 0) {

      return res.status(400).json({
        ok: false,
        mensaje: 'Total de huéspedes inválido'
      });

    }

    const temporadasValidas = [
      'alta',
      'media',
      'baja'
    ];

    if (!temporadasValidas.includes(temporada)) {

      return res.status(400).json({
        ok: false,
        mensaje: 'Temporada inválida'
      });

    }

    const periodosValidos = [
      'mes_completo',
      'quincena1',
      'quincena2',
      'semana1',
      'semana2',
      'semana3',
      'semana4'
    ];

    if (!periodosValidos.includes(periodo)) {

      return res.status(400).json({
        ok: false,
        mensaje: 'Período inválido'
      });

    }

    const usuarioId = req.session.usuario?.id || null;

    // ─────────────────────────
    // CASO 1: EDICIÓN DIRECTA
    // ─────────────────────────

    if (id) {

      const [registroExiste] = await db.query(`
        SELECT id_huesped
        FROM huespedes
        WHERE id_huesped = ?
        LIMIT 1
      `, [id]);

      if (registroExiste.length === 0) {

        return res.status(404).json({
          ok: false,
          mensaje: 'Registro no encontrado'
        });

      }

      const [duplicados] = await db.query(`
        SELECT id_huesped
        FROM huespedes
        WHERE anio = ?
        AND mes = ?
        AND periodo = ?
        AND id_huesped != ?
      `, [anio, mes, periodo, id]);

      if (duplicados.length > 0) {

        return res.status(400).json({
          ok: false,
          mensaje: '⚠️ Ya existe otro registro con ese período'
        });

      }

      await db.query(`
        UPDATE huespedes
        SET
          anio = ?,
          mes = ?,
          periodo = ?,
          total_huespedes = ?,
          noches_promedio = ?,
          temporada = ?,
          notas = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id_huesped = ?
      `, [
        anio,
        mes,
        periodo,
        total_huespedes,
        noches_promedio ?? null,
        temporada,
        notas || null,
        id
      ]);

      const [actualizado] = await db.query(`
        SELECT
          h.id_huesped,
          h.anio,
          h.mes,
          h.periodo,
          h.total_huespedes,
          ROUND(h.noches_promedio,2) AS noches_promedio,
          h.temporada,
          h.notas,
          DATE_FORMAT(h.created_at,'%d/%m/%Y %H:%i') AS fecha_registro,
          u.nombre AS registrado_por_nombre
        FROM huespedes h
        LEFT JOIN usuarios u
          ON h.registrado_por = u.id_usuario
        WHERE h.id_huesped = ?
        LIMIT 1
      `, [id]);

      return res.json({
        ok: true,
        mensaje: '✅ Registro actualizado correctamente',
        registro: actualizado[0]
      });

    }

    // ─────────────────────────
    // VERIFICAR MES COMPLETO
    // ─────────────────────────

    const [existeMesCompleto] = await db.query(`
      SELECT id_huesped
      FROM huespedes
      WHERE anio = ?
      AND mes = ?
      AND periodo = 'mes_completo'
    `, [anio, mes]);

    if (
      existeMesCompleto.length > 0 &&
      periodo !== 'mes_completo'
    ) {

      return res.status(400).json({
        ok: false,
        mensaje:
          '⚠️ El mes ' + mes + '/' + anio +
          ' ya tiene un registro de MES COMPLETO.\n\n' +
          '❌ No puedes agregar "' + periodo + '"\n\n' +
          '✅ Edita el mes completo desde el listado'
      });

    }

    // ─────────────────────────
    // CASO 2: MES COMPLETO
    // ─────────────────────────

    if (periodo === 'mes_completo') {

      try {

        await db.query(`
          DELETE FROM huespedes
          WHERE anio = ?
          AND mes = ?
        `, [anio, mes]);

        const [insertResult] = await db.query(`
          INSERT INTO huespedes (
            anio,
            mes,
            periodo,
            total_huespedes,
            noches_promedio,
            temporada,
            notas,
            registrado_por
          )
          VALUES (?,?,?,?,?,?,?,?)
        `, [
          anio,
          mes,
          periodo,
          total_huespedes,
          noches_promedio ?? null,
          temporada,
          notas || null,
          usuarioId
        ]);

        return res.json({
          ok: true,
          mensaje: '✅ Mes completo guardado correctamente',
          id: insertResult.insertId
        });

      } catch (err) {

        if (
          err.code === 'ER_DUP_ENTRY' ||
          err.message.includes('Duplicate entry')
        ) {

          return res.status(400).json({
            ok: false,
            mensaje: '⚠️ Ya existe un registro para este período'
          });

        }

        throw err;

      }

    }

    // ─────────────────────────
    // CASO 3: REGISTRO PARCIAL
    // ─────────────────────────

    const [existing] = await db.query(`
      SELECT
        id_huesped,
        total_huespedes
      FROM huespedes
      WHERE anio = ?
      AND mes = ?
      AND periodo = ?
    `, [anio, mes, periodo]);

    try {

      if (existing.length > 0) {

        const nuevoTotal =
          Number(existing[0].total_huespedes) +
          Number(total_huespedes);

        await db.query(`
          UPDATE huespedes
          SET
            total_huespedes = ?,
            noches_promedio = ?,
            temporada = ?,
            notas = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id_huesped = ?
        `, [
          nuevoTotal,
          noches_promedio ?? null,
          temporada,
          notas || null,
          existing[0].id_huesped
        ]);

        return res.json({
          ok: true,
          mensaje: `✅ Se sumaron ${total_huespedes} huéspedes. Total ahora: ${nuevoTotal}`
        });

      }

      const [insertResult] = await db.query(`
        INSERT INTO huespedes (
          anio,
          mes,
          periodo,
          total_huespedes,
          noches_promedio,
          temporada,
          notas,
          registrado_por
        )
        VALUES (?,?,?,?,?,?,?,?)
      `, [
        anio,
        mes,
        periodo,
        total_huespedes,
        noches_promedio ?? null,
        temporada,
        notas || null,
        usuarioId
      ]);

      return res.json({
        ok: true,
        mensaje: '✅ Registro parcial guardado correctamente',
        id: insertResult.insertId
      });

    } catch (err) {

      if (
        err.code === 'ER_DUP_ENTRY' ||
        err.message.includes('Duplicate entry')
      ) {

        return res.status(400).json({
          ok: false,
          mensaje: '⚠️ Ya existe un registro para este período'
        });

      }

      throw err;

    }

  } catch (err) {

    console.error('❌ Error upsertHuesped:', err);

    if (
      err.code === 'ER_DUP_ENTRY' ||
      err.message.includes('Duplicate entry')
    ) {

      return res.status(400).json({
        ok: false,
        mensaje: '⚠️ Ya existe un registro para este período'
      });

    }

    res.status(500).json({
      ok: false,
      mensaje: 'Error al guardar',
      error: err.message
    });

  }

};

// ─────────────────────────────────────────────
// GET /api/huespedes/todos?anio=2026
// ─────────────────────────────────────────────
exports.getHuespedesPorAnio = async (req, res) => {

  try {

    const anio =
      Number(req.query.anio) ||
      new Date().getFullYear();

    const [detalle] = await db.query(`
      SELECT
        id_huesped,
        anio,
        mes,
        periodo,
        total_huespedes,
        ROUND(noches_promedio,2) AS noches_promedio,
        temporada,
        notas,
        DATE_FORMAT(created_at,'%d/%m/%Y') AS fecha_registro
      FROM huespedes
      WHERE anio = ?
      ORDER BY
        mes ASC,
        FIELD(
          periodo,
          'mes_completo',
          'quincena1',
          'quincena2',
          'semana1',
          'semana2',
          'semana3',
          'semana4'
        )
    `, [anio]);

    const [resumen] = await db.query(`
      SELECT
        mes,
        SUM(total_huespedes) AS total_huespedes,
        ROUND(AVG(noches_promedio),2) AS noches_promedio
      FROM huespedes
      WHERE anio = ?
      GROUP BY mes
      ORDER BY mes
    `, [anio]);

    return res.json({
      ok: true,
      anio,
      detalle,
      resumen
    });

  } catch (err) {

    console.error('❌ Error getHuespedesPorAnio:', err);

    res.status(500).json({
      ok: false,
      mensaje: 'Error al obtener huéspedes',
      error: err.message
    });

  }

};

// ─────────────────────────────────────────────
// GET /api/huespedes/listado
// ─────────────────────────────────────────────
exports.listadoHuespedes = async (req, res) => {

  try {

    const anio =
      req.query.anio
        ? Number(req.query.anio)
        : null;

    let query = `
      SELECT
        h.id_huesped,
        h.anio,
        h.mes,
        h.periodo,
        h.total_huespedes,
        ROUND(h.noches_promedio,2) AS noches_promedio,
        h.temporada,
        h.notas,
        DATE_FORMAT(
          COALESCE(h.updated_at,h.created_at),
          '%d/%m/%Y %H:%i'
        ) AS fecha_registro,
        u.nombre AS registrado_por_nombre
      FROM huespedes h
      LEFT JOIN usuarios u
        ON h.registrado_por = u.id_usuario
    `;

    const params = [];

    if (anio) {

      query += ` WHERE h.anio = ?`;

      params.push(anio);

    }

    query += `
      ORDER BY
        h.anio DESC,
        h.mes ASC,
        FIELD(
          h.periodo,
          'mes_completo',
          'quincena1',
          'quincena2',
          'semana1',
          'semana2',
          'semana3',
          'semana4'
        )
    `;

    const [rows] = await db.query(query, params);

    const [anios] = await db.query(`
      SELECT DISTINCT anio
      FROM huespedes
      ORDER BY anio DESC
    `);

    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private'
    );

    return res.json({
      ok: true,
      registros: rows,
      aniosDisponibles:
        anios.map(a => a.anio)
    });

  } catch (err) {

    console.error('❌ Error listadoHuespedes:', err);

    res.status(500).json({
      ok: false,
      mensaje: 'Error al obtener listado'
    });

  }

};

// ─────────────────────────────────────────────
// DELETE /api/huespedes/:id
// ─────────────────────────────────────────────
exports.deleteHuespedPorId = async (req, res) => {

  try {

    const id = Number(req.params.id);

    const [result] = await db.query(`
      DELETE FROM huespedes
      WHERE id_huesped = ?
    `, [id]);

    if (result.affectedRows === 0) {

      return res.status(404).json({
        ok: false,
        mensaje: 'Registro no encontrado'
      });

    }

    return res.json({
      ok: true,
      mensaje: '✅ Registro eliminado correctamente'
    });

  } catch (err) {

    console.error('❌ Error deleteHuespedPorId:', err);

    res.status(500).json({
      ok: false,
      mensaje: 'Error al eliminar'
    });

  }

};

// ─────────────────────────────────────────────
// DELETE /api/huespedes/:anio/:mes/:periodo
// ─────────────────────────────────────────────
exports.deleteHuesped = async (req, res) => {

  try {

    const anio = Number(req.params.anio);
    const mes = Number(req.params.mes);
    const periodo =
      req.params.periodo || 'mes_completo';

    if (!anio || !mes || mes < 1 || mes > 12) {

      return res.status(400).json({
        ok: false,
        mensaje: 'Parámetros inválidos'
      });

    }

    const [result] = await db.query(`
      DELETE FROM huespedes
      WHERE anio = ?
      AND mes = ?
      AND periodo = ?
    `, [anio, mes, periodo]);

    if (result.affectedRows === 0) {

      return res.status(404).json({
        ok: false,
        mensaje: 'Registro no encontrado'
      });

    }

    return res.json({
      ok: true,
      mensaje: '✅ Registro eliminado'
    });

  } catch (err) {

    console.error('❌ Error deleteHuesped:', err);

    res.status(500).json({
      ok: false,
      mensaje: 'Error al eliminar huéspedes',
      error: err.message
    });

  }

};