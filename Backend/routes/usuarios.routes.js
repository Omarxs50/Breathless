const express = require('express');
const bcrypt  = require('bcrypt');
const router  = express.Router();
const db      = require('../db');

// ── Middleware: verificar sesión y que sea Maestro ────────────────────
function soloMaestro(req, res, next) {
  if (!req.session?.usuario) {
    return res.status(401).json({ mensaje: 'No autenticado' });
  }
  if (req.session.usuario.rol !== 'Maestro') {
    return res.status(403).json({ mensaje: 'Acceso denegado' });
  }
  next();
}

// ── GET /api/usuarios — listar todos ─────────────────────────────────
router.get('/', soloMaestro, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id_usuario, nombre, correo, rol, activo, departamento, created_at
       FROM usuarios
       ORDER BY created_at DESC`
    );
    return res.json(rows);
  } catch (err) {
    console.error('Error al listar usuarios:', err);
    return res.status(500).json({ mensaje: 'Error interno del servidor' });
  }
});

// ── POST /api/usuarios — crear usuario ───────────────────────────────
router.post('/', soloMaestro, async (req, res) => {
  const { nombre, correo, contrasena_usuario, rol, activo, departamento } = req.body;

  if (!nombre || !correo || !contrasena_usuario || !rol) {
    return res.status(400).json({ mensaje: 'Nombre, correo, contraseña y rol son requeridos' });
  }

  if (!['Maestro', 'Colaborador'].includes(rol)) {
    return res.status(400).json({ mensaje: 'Rol inválido. Solo Maestro o Colaborador' });
  }

  try {
    const [existe] = await db.query(
      'SELECT id_usuario FROM usuarios WHERE correo = ?',
      [correo.trim().toLowerCase()]
    );
    if (existe.length > 0) {
      return res.status(409).json({ mensaje: 'Ya existe un usuario con ese correo' });
    }

    const hash = await bcrypt.hash(contrasena_usuario, 10);

    const [result] = await db.query(
      `INSERT INTO usuarios (nombre, correo, password_hash, rol, activo, departamento)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        nombre.trim(),
        correo.trim().toLowerCase(),
        hash,
        rol,
        activo ?? 1,
        departamento || null,
      ]
    );

    return res.status(201).json({
      message:    'Usuario creado correctamente',
      id_usuario: result.insertId,
    });
  } catch (err) {
    console.error('Error al crear usuario:', err);
    return res.status(500).json({ mensaje: 'Error interno del servidor' });
  }
});

// ── PUT /api/usuarios/habilitar/:id — activar/desactivar ─────────────
// ⚠️ Debe ir ANTES de /:id para que Express no confunda "habilitar" con un ID
router.put('/habilitar/:id', soloMaestro, async (req, res) => {
  const { id }     = req.params;
  const { activo } = req.body;

  try {
    await db.query(
      'UPDATE usuarios SET activo = ? WHERE id_usuario = ?',
      [activo, id]
    );
    return res.json({ message: activo ? 'Usuario activado' : 'Usuario desactivado' });
  } catch (err) {
    console.error('Error al cambiar estado:', err);
    return res.status(500).json({ mensaje: 'Error interno del servidor' });
  }
});

// ── PUT /api/usuarios/:id — editar usuario ────────────────────────────
router.put('/:id', soloMaestro, async (req, res) => {
  const { id } = req.params;
  const { nombre, correo, contrasena_usuario, rol, activo, departamento } = req.body;

  if (!nombre || !correo || !rol) {
    return res.status(400).json({ mensaje: 'Nombre, correo y rol son requeridos' });
  }

  if (!['Maestro', 'Colaborador'].includes(rol)) {
    return res.status(400).json({ mensaje: 'Rol inválido. Solo Maestro o Colaborador' });
  }

  try {
    const [existe] = await db.query(
      'SELECT id_usuario FROM usuarios WHERE correo = ? AND id_usuario != ?',
      [correo.trim().toLowerCase(), id]
    );
    if (existe.length > 0) {
      return res.status(409).json({ mensaje: 'Ya existe otro usuario con ese correo' });
    }

    if (contrasena_usuario) {
      const hash = await bcrypt.hash(contrasena_usuario, 10);
      await db.query(
        `UPDATE usuarios
         SET nombre = ?, correo = ?, password_hash = ?, rol = ?, activo = ?, departamento = ?
         WHERE id_usuario = ?`,
        [nombre.trim(), correo.trim().toLowerCase(), hash, rol, activo ?? 1, departamento || null, id]
      );
    } else {
      await db.query(
        `UPDATE usuarios
         SET nombre = ?, correo = ?, rol = ?, activo = ?, departamento = ?
         WHERE id_usuario = ?`,
        [nombre.trim(), correo.trim().toLowerCase(), rol, activo ?? 1, departamento || null, id]
      );
    }

    return res.json({ message: 'Usuario actualizado correctamente' });
  } catch (err) {
    console.error('Error al editar usuario:', err);
    return res.status(500).json({ mensaje: 'Error interno del servidor' });
  }
});

module.exports = router;