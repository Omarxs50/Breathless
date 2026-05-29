const express = require('express');
const bcrypt  = require('bcrypt');
const router  = express.Router();
const db      = require('../db');

// ─────────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { correo, password } = req.body;

  if (!correo || !password) {
    return res.status(400).json({ mensaje: 'Correo y contraseña requeridos' });
  }

  try {
    const [rows] = await db.query(
      'SELECT * FROM usuarios WHERE correo = ? AND activo = 1 LIMIT 1',
      [correo.trim().toLowerCase()]
    );

    const usuario = rows[0];

    if (!usuario) {
      return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos' });
    }

    // Verificar bloqueo por intentos fallidos
    if (usuario.bloqueado_hasta && new Date(usuario.bloqueado_hasta) > new Date()) {
      return res.status(403).json({
        mensaje: 'Cuenta bloqueada temporalmente. Intenta en unos minutos.'
      });
    }

    // ✅ Usar password_hash (nombre real de la columna)
    const passwordOk = await bcrypt.compare(password, usuario.password_hash);

    if (!passwordOk) {
      const intentos = (usuario.intentos || 0) + 1;
      const bloquear = intentos >= 5
        ? new Date(Date.now() + 15 * 60 * 1000)
        : null;

      await db.query(
  'UPDATE usuarios SET intentos = 0, bloqueado_hasta = NULL WHERE id_usuario = ?',
  [usuario.id_usuario]
);

      return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos' });
    }

    // ✅ Sin ultimo_login para evitar error si la columna no existe aún
    await db.query(
      'UPDATE usuarios SET intentos = 0, bloqueado_hasta = NULL WHERE id_usuario = ?',
      [usuario.id_usuario]
    );

    req.session.usuario = {
      id:     usuario.id_usuario,
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol:    usuario.rol,
    };

    return res.json({
      mensaje: 'Login exitoso',
      usuario: req.session.usuario,
    });

  } catch (err) {
    console.error('Error en login:', err);
    return res.status(500).json({ mensaje: 'Error interno del servidor' });
  }
});

// ─────────────────────────────────────────────
// GET /api/auth/verificar
// ─────────────────────────────────────────────
router.get('/verificar', (req, res) => {
  if (!req.session?.usuario) {
    return res.status(401).json({ mensaje: 'No autenticado' });
  }
  return res.json({ usuario: req.session.usuario });
});

// ─────────────────────────────────────────────
// POST /api/auth/logout
// ─────────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ mensaje: 'Error al cerrar sesión' });
    }
    res.clearCookie('connect.sid');
    return res.json({ mensaje: 'Sesión cerrada' });
  });
});

module.exports = router;