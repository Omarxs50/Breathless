const express      = require('express');
const cors         = require('cors');
const dotenv       = require('dotenv');
const path         = require('path');
const session      = require('express-session');
const db           = require('./db');

dotenv.config();

const app = express();

/* ==============================
   CORS — credentials: true es
   obligatorio para que las cookies
   de sesión funcionen con el frontend
============================== */
const allowedOrigins = [
  'http://localhost:4000',
  'http://127.0.0.1:4000',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('CORS no permitido: ' + origin));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,   // ← necesario para cookies de sesión
}));

app.options('*', cors());

/* ==============================
   MIDDLEWARES
============================== */
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 🔥 Desactivar caché TOTAL
app.disable('etag');

app.use((req, res, next) => {

  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, private'
  );

  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  next();

});

/* ==============================
   SESIONES
   Instala: npm install express-session
============================== */
app.use(session({
  secret:            process.env.SESSION_SECRET || 'cambia_esto_en_produccion',
  resave:            false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,      // la cookie no es accesible desde JS
    secure:   false,     // cambiar a true cuando uses HTTPS en producción
    maxAge:   8 * 60 * 60 * 1000,  // 8 horas
    sameSite: 'lax',
  },
}));

/* ==============================
   SIN CACHÉ PARA /api
============================== */
app.use('/api', (req, res, next) => {

  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, private'
  );

  res.setHeader(
    'Pragma',
    'no-cache'
  );

  res.setHeader(
    'Expires',
    '0'
  );

  next();

});

/* ==============================
   CONEXIÓN DB
============================== */
db.getConnection()
  .then(conn => { console.log('✅ DB conectada'); conn.release(); })
  .catch(err  => { console.error('❌ Error DB:', err); });

/* ==============================
   RUTAS API
============================== */
console.log('🔵 Registrando rutas API...');

const authRoutes = require('./routes/auth.routes');
const usuariosRoutes = require('./routes/usuarios.routes');
const residuosRoutes = require('./routes/residuos.routes');
const reportesResiduosRoutes = require('./routes/residuos-reportes.routes');

console.log('🔵 Antes de cargar huespedesRoutes');
const huespedesRoutes = require('./routes/huespedes.routes');
console.log('🔵 Después de cargar huespedesRoutes');

app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/residuos', residuosRoutes);
app.use('/api/reportes-residuos', reportesResiduosRoutes);
app.use('/api', huespedesRoutes);

console.log('✅ Todas las rutas API registradas');


/* ==============================
   ARCHIVOS ESTÁTICOS (Frontend)
============================== */
app.use(express.static(path.join(__dirname, '../Frontend')));

app.use((req,res,next)=>{

  if(req.url.endsWith('.js') ||
     req.url.endsWith('.html') ||
     req.url.endsWith('.css')){

    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private'
    );

  }

  next();

});

/* ==============================
   RUTAS HTML
   Cualquier ruta que no sea /api
   devuelve el archivo correspondiente.
   El frontend maneja la redirección
   según el rol.
============================== */
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../Frontend', 'login.html'));
});

app.get('/login.html', (req, res) => {
  res.sendFile(path.join(__dirname, '../Frontend', 'login.html'));
});

app.get('/index.html', (req, res) => {
  res.sendFile(path.join(__dirname, '../Frontend', 'index.html'));
});

app.get('/colaborador.html', (req, res) => {
  res.sendFile(path.join(__dirname, '../Frontend', 'colaborador.html'));
});

/* ==============================
   MANEJO DE ERRORES
============================== */
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Algo salió mal', error: err.message });
});

/* ==============================
   SERVIDOR
============================== */
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});