const db = require('../db');

exports.getReporteResiduos = async (req, res) => {
  try {
    const año = req.query.año ? Number(req.query.año) : null;
    const mes = Number(req.query.mes) || 0;

    // Construir WHERE dinámico para residuos
    let whereResiduos = '';
    let paramsResiduos = [];

    if (año) {
      whereResiduos = `WHERE YEAR(fecha_registro) = ?`;
      paramsResiduos.push(año);
      if (mes > 0) {
        whereResiduos += ` AND MONTH(fecha_registro) = ?`;
        paramsResiduos.push(mes);
      }
    } else {
      if (mes > 0) {
        whereResiduos = `WHERE MONTH(fecha_registro) = ?`;
        paramsResiduos.push(mes);
      }
    }

    // Construir WHERE para huéspedes
    let whereHuespedes = '';
    let paramsHuespedes = [];

    if (año) {
      whereHuespedes = `WHERE anio = ?`;
      paramsHuespedes.push(año);
      if (mes > 0) {
        whereHuespedes += ` AND mes = ?`;
        paramsHuespedes.push(mes);
      }
    } else {
      if (mes > 0) {
        whereHuespedes = `WHERE mes = ?`;
        paramsHuespedes.push(mes);
      }
    }

    // KPIs generales
    const [kpisRows] = await db.query(`
      SELECT
        ROUND(COALESCE(SUM(peso_kg),0), 2) AS total_kg,
        COUNT(*) AS total_registros,
        ROUND(COALESCE(SUM(CASE WHEN tipo_residuo IN ('organicos','reciclables') THEN peso_kg ELSE 0 END),0), 2) AS revalorizables_kg,
        ROUND(COALESCE(SUM(CASE WHEN tipo_residuo = 'inorganicos' THEN peso_kg ELSE 0 END),0), 2) AS inorganicos_kg,
        ROUND(COALESCE(SUM(CASE WHEN tipo_residuo = 'peligrosos' THEN peso_kg ELSE 0 END),0), 2) AS peligroso_kg,
        ROUND(COALESCE(SUM(CASE WHEN tipo_residuo NOT IN ('organicos','reciclables') THEN peso_kg ELSE 0 END),0), 2) AS no_revalorizables_kg,
        ROUND(COALESCE(SUM(CASE WHEN tipo_residuo = 'organicos' THEN peso_kg ELSE 0 END),0), 2) AS organicos_kg,
        COUNT(DISTINCT departamento) AS total_departamentos
      FROM residuos
      ${whereResiduos}
    `, paramsResiduos);

    const kpis = kpisRows[0] || {};

    // ✅ Huéspedes KPI — simple SUM, la BD garantiza que no hay mezcla
         // ✅ Nuevo código: respeta la lógica de que mes_completo reemplaza parciales
      // Reemplaza la consulta de huéspedes en tu getReporteResiduos por:

      const [huespedesRows] = await db.query(`
        SELECT
          COALESCE(SUM(
            -- Para cada mes, si existe mes_completo usamos ese, si no sumamos parciales
            h.total_huespedes
          ), 0) AS total_huespedes,
          ROUND(AVG(h.noches_promedio), 2) AS noches_promedio
        FROM (
          SELECT 
            anio,
            mes,
            CASE 
              WHEN EXISTS (
                SELECT 1 FROM huespedes h2 
                WHERE h2.anio = h1.anio 
                  AND h2.mes = h1.mes 
                  AND h2.periodo = 'mes_completo'
              ) AND h1.periodo != 'mes_completo' THEN 0
              ELSE total_huespedes
            END AS total_huespedes,
            CASE 
              WHEN EXISTS (
                SELECT 1 FROM huespedes h2 
                WHERE h2.anio = h1.anio 
                  AND h2.mes = h1.mes 
                  AND h2.periodo = 'mes_completo'
              ) AND h1.periodo != 'mes_completo' THEN NULL
              ELSE noches_promedio
            END AS noches_promedio
          FROM huespedes h1
          ${whereHuespedes}
        ) h
      `, paramsHuespedes);

    const huespedes = huespedesRows[0] || {};
    const totalHuespedes = Number(huespedes.total_huespedes) || 0;
    const totalKg = Number(kpis.total_kg) || 0;
    const kg_por_huesped = totalHuespedes > 0 ? Number((totalKg / totalHuespedes).toFixed(4)) : 0;

    // Distribución
    const [distribucion] = await db.query(`
      SELECT tipo_residuo, ROUND(COALESCE(SUM(peso_kg),0), 2) AS total_kg
      FROM residuos ${whereResiduos}
      GROUP BY tipo_residuo ORDER BY total_kg DESC
    `, paramsResiduos);

    // Tendencia mensual
    let tendencia = [];
    if (año) {
      const [rows] = await db.query(`
        SELECT
          MONTH(fecha_registro) AS mes,
          MONTHNAME(fecha_registro) AS nombre_mes,
          ROUND(COALESCE(SUM(CASE WHEN tipo_residuo IN ('organicos','reciclables') THEN peso_kg ELSE 0 END),0), 2) AS revalorizables,
          ROUND(COALESCE(SUM(CASE WHEN tipo_residuo NOT IN ('organicos','reciclables') THEN peso_kg ELSE 0 END),0), 2) AS no_revalorizables
        FROM residuos
        WHERE YEAR(fecha_registro) = ?
        ${mes > 0 ? 'AND MONTH(fecha_registro) = ?' : ''}
        GROUP BY MONTH(fecha_registro), MONTHNAME(fecha_registro)
        ORDER BY mes
      `, mes > 0 ? [año, mes] : [año]);
      tendencia = rows;
    } else {
      const [rows] = await db.query(`
        SELECT
          MONTH(fecha_registro) AS mes,
          MONTHNAME(fecha_registro) AS nombre_mes,
          ROUND(COALESCE(SUM(CASE WHEN tipo_residuo IN ('organicos','reciclables') THEN peso_kg ELSE 0 END),0), 2) AS revalorizables,
          ROUND(COALESCE(SUM(CASE WHEN tipo_residuo NOT IN ('organicos','reciclables') THEN peso_kg ELSE 0 END),0), 2) AS no_revalorizables
        FROM residuos
        ${mes > 0 ? 'WHERE MONTH(fecha_registro) = ?' : ''}
        GROUP BY MONTH(fecha_registro), MONTHNAME(fecha_registro)
        ORDER BY mes
      `, mes > 0 ? [mes] : []);
      tendencia = rows;
    }

    // Resumen tipo mes
    let resumenTipoMes = [];
    if (año) {
      const [rows] = await db.query(`
        SELECT
          MONTH(fecha_registro) AS mes,
          MONTHNAME(fecha_registro) AS nombre_mes,
          tipo_residuo,
          ROUND(COALESCE(SUM(peso_kg),0), 2) AS total_kg
        FROM residuos
        WHERE YEAR(fecha_registro) = ?
        ${mes > 0 ? 'AND MONTH(fecha_registro) = ?' : ''}
        GROUP BY MONTH(fecha_registro), MONTHNAME(fecha_registro), tipo_residuo
        ORDER BY mes
      `, mes > 0 ? [año, mes] : [año]);
      resumenTipoMes = rows;
    } else {
      const [rows] = await db.query(`
        SELECT
          MONTH(fecha_registro) AS mes,
          MONTHNAME(fecha_registro) AS nombre_mes,
          tipo_residuo,
          ROUND(COALESCE(SUM(peso_kg),0), 2) AS total_kg
        FROM residuos
        ${mes > 0 ? 'WHERE MONTH(fecha_registro) = ?' : ''}
        GROUP BY MONTH(fecha_registro), MONTHNAME(fecha_registro), tipo_residuo
        ORDER BY mes
      `, mes > 0 ? [mes] : []);
      resumenTipoMes = rows;
    }

    // Revalorizables vs No por departamento
    const [revalVsNoReval] = await db.query(`
      SELECT
        departamento,
        ROUND(COALESCE(SUM(CASE WHEN tipo_residuo IN ('organicos','reciclables') THEN peso_kg ELSE 0 END),0), 2) AS revalorizables,
        ROUND(COALESCE(SUM(CASE WHEN tipo_residuo NOT IN ('organicos','reciclables') THEN peso_kg ELSE 0 END),0), 2) AS no_revalorizables
      FROM residuos ${whereResiduos}
      GROUP BY departamento
      ORDER BY revalorizables DESC
    `, paramsResiduos);

    // Por departamento
    const [porDepartamento] = await db.query(`
      SELECT departamento, ROUND(COALESCE(SUM(peso_kg),0), 2) AS total_kg
      FROM residuos ${whereResiduos}
      GROUP BY departamento ORDER BY total_kg DESC
    `, paramsResiduos);

    // Tipo mes %
    let tipoMesPct = [];
    if (año) {
      const [rows] = await db.query(`
        SELECT
          MONTH(fecha_registro) AS mes,
          MONTHNAME(fecha_registro) AS nombre_mes,
          tipo_residuo,
          ROUND(COALESCE(SUM(peso_kg),0), 2) AS total_kg
        FROM residuos
        WHERE YEAR(fecha_registro) = ?
        ${mes > 0 ? 'AND MONTH(fecha_registro) = ?' : ''}
        GROUP BY MONTH(fecha_registro), MONTHNAME(fecha_registro), tipo_residuo
        ORDER BY mes
      `, mes > 0 ? [año, mes] : [año]);
      tipoMesPct = rows;
    } else {
      const [rows] = await db.query(`
        SELECT
          MONTH(fecha_registro) AS mes,
          MONTHNAME(fecha_registro) AS nombre_mes,
          tipo_residuo,
          ROUND(COALESCE(SUM(peso_kg),0), 2) AS total_kg
        FROM residuos
        ${mes > 0 ? 'WHERE MONTH(fecha_registro) = ?' : ''}
        GROUP BY MONTH(fecha_registro), MONTHNAME(fecha_registro), tipo_residuo
        ORDER BY mes
      `, mes > 0 ? [mes] : []);
      tipoMesPct = rows;
    }

    // Pirámides
    const [piramideTipo] = await db.query(`
      SELECT tipo_residuo, ROUND(COALESCE(SUM(peso_kg),0), 2) AS total_kg
      FROM residuos ${whereResiduos}
      GROUP BY tipo_residuo ORDER BY total_kg DESC
    `, paramsResiduos);

    const [piramideArea] = await db.query(`
      SELECT area, ROUND(COALESCE(SUM(peso_kg),0), 2) AS total_kg
      FROM residuos ${whereResiduos}
      GROUP BY area ORDER BY total_kg DESC
    `, paramsResiduos);

    // ✅ Pirámide por Mes — simple SUM
    let piramideMes = [];
    if (año) {
      const [rows] = await db.query(`
        SELECT
          r.mes_num,
          r.nombre_mes,
          ROUND(r.total_kg, 2) AS total_kg,
          COALESCE(h.total_huespedes, 0) AS total_huespedes,
          COALESCE(h.temporada, 'media') AS temporada
        FROM (
          SELECT
            MONTH(fecha_registro) AS mes_num,
            MONTHNAME(fecha_registro) AS nombre_mes,
            SUM(peso_kg) AS total_kg
          FROM residuos
          WHERE YEAR(fecha_registro) = ?
          ${mes > 0 ? 'AND MONTH(fecha_registro) = ?' : ''}
          GROUP BY MONTH(fecha_registro), MONTHNAME(fecha_registro)
        ) r
        LEFT JOIN (
          SELECT
            mes,
            SUM(total_huespedes) AS total_huespedes,
            MAX(temporada) AS temporada
          FROM huespedes
          WHERE anio = ?
          ${mes > 0 ? 'AND mes = ?' : ''}
          GROUP BY mes
        ) h ON r.mes_num = h.mes
        ORDER BY r.mes_num
      `, mes > 0 ? [año, mes, año, mes] : [año, año]);
      piramideMes = rows;
    } else {
      const [rows] = await db.query(`
        SELECT
          r.mes_num,
          r.nombre_mes,
          ROUND(r.total_kg, 2) AS total_kg,
          COALESCE(h.total_huespedes, 0) AS total_huespedes,
          COALESCE(h.temporada, 'media') AS temporada
        FROM (
          SELECT
            MONTH(fecha_registro) AS mes_num,
            MONTHNAME(fecha_registro) AS nombre_mes,
            SUM(peso_kg) AS total_kg
          FROM residuos
          ${mes > 0 ? 'WHERE MONTH(fecha_registro) = ?' : ''}
          GROUP BY MONTH(fecha_registro), MONTHNAME(fecha_registro)
        ) r
        LEFT JOIN (
          SELECT
            mes,
            SUM(total_huespedes) AS total_huespedes,
            MAX(temporada) AS temporada
          FROM huespedes
          GROUP BY mes
        ) h ON r.mes_num = h.mes
        ORDER BY r.mes_num
      `, mes > 0 ? [mes] : []);
      piramideMes = rows;
    }

    // Huéspedes por mes (detalle)
    const [huespedesMes] = await db.query(`
      SELECT
        mes,
        periodo,
        total_huespedes,
        noches_promedio,
        temporada,
        notas,
        DATE_FORMAT(created_at, '%d/%m/%Y') AS fecha_registro
      FROM huespedes
      ${whereHuespedes}
      ORDER BY mes ASC, FIELD(periodo, 'mes_completo', 'quincena1', 'quincena2', 'semana1', 'semana2', 'semana3', 'semana4')
    `, paramsHuespedes);

    // ✅ Huéspedes resumen por mes — simple SUM
    const [huespedesResumen] = await db.query(`
      SELECT
        mes,
        SUM(total_huespedes) AS total_huespedes,
        ROUND(AVG(noches_promedio), 2) AS noches_promedio
      FROM huespedes
      ${whereHuespedes}
      GROUP BY mes
      ORDER BY mes
    `, paramsHuespedes);

    // Años disponibles
    const [aniosDisponiblesRows] = await db.query(`
      SELECT DISTINCT anio FROM (
        SELECT YEAR(fecha_registro) AS anio FROM residuos
        UNION
        SELECT anio FROM huespedes
      ) AS años
      ORDER BY anio DESC
    `);
    const aniosDisponibles = aniosDisponiblesRows.map(a => a.anio);

    res.json({
      año: año || 'todos',
      mes,
      kpis,
      huespedes: { ...huespedes, kg_por_huesped },
      distribucion,
      tendencia,
      resumenTipoMes,
      revalVsNoReval,
      porDepartamento,
      tipoMesPct,
      piramideTipo,
      piramideArea,
      piramideMes,
      huespedesMes,
      huespedesResumen,
      aniosDisponibles,
    });

  } catch (err) {
    console.error('❌ ERROR EN REPORTE DE RESIDUOS');
    console.error(err);
    res.status(500).json({
      ok: false,
      mensaje: 'Error al generar reporte',
      error: err.message
    });
  }
};