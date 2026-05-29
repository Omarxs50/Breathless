// Backend/middlewares/auth.js

// Middleware para verificar que el usuario tiene sesión activa
const verificarSesion = (req, res, next) => {
  // Verificar si existe la sesión y el usuario
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ 
      ok: false, 
      mensaje: 'No autorizado. Debes iniciar sesión primero.' 
    });
  }
  next();
};

// Middleware para verificar que el usuario es MAESTRO
const esMaestro = (req, res, next) => {
  // Primero verificar que hay sesión
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({ 
      ok: false, 
      mensaje: 'No autorizado. Debes iniciar sesión primero.' 
    });
  }
  
  // Verificar el rol - debe ser exactamente 'Maestro' (con M mayúscula)
  const rolUsuario = req.session.usuario.rol;
  
  if (rolUsuario !== 'Maestro') {
    return res.status(403).json({ 
      ok: false, 
      mensaje: `Acceso denegado. Se requieren permisos de Maestro. Tu rol actual: ${rolUsuario}` 
    });
  }
  
  next();
};

module.exports = {
  verificarSesion,
  esMaestro
};