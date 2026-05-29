# 🌱 Proyecto Residuos

Sistema de registro y reporte de residuos para hotel.

## Estructura

```
Residuos/
├── Backend/
│   ├── controllers/
│   │   ├── residuos.controller.js         # CRUD de residuos
│   │   └── residuos-reportes.controller.js # Reportes y KPIs
│   ├── routes/
│   │   ├── residuos.routes.js
│   │   └── residuos-reportes.routes.js
│   ├── app.js          # Servidor Express
│   ├── db.js           # Conexión MySQL
│   ├── package.json
│   └── .env            # Variables de entorno (no subir a git)
├── Frontend/
│   ├── colaborador.html         # Panel del operador (menú principal)
│   ├── registro-residuos.html   # Formulario de registro paso a paso
│   ├── Reportes-residuos.html   # Dashboard de reportes
│   └── js/
│       └── Residuos.js          # Lógica de tabla de administración
├── database.sql   # Script para crear la base de datos
└── README.md
```

## Instalación

### 1. Base de datos
```sql
-- Ejecutar en MySQL:
source database.sql
```

### 2. Backend
```bash
cd Backend
npm install
```

Editar `.env` con tus credenciales:
```
DB_HOST=localhost
DB_USER=tu_usuario
DB_PASSWORD=tu_password
DB_NAME=residuos_db
PORT=4000
```

### 3. Arrancar servidor
```bash
npm run dev    # desarrollo (nodemon)
npm start      # producción
```

El servidor sirve el Frontend automáticamente en **http://localhost:4000**

## Rutas API

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /api/residuos | Listar todos los residuos |
| POST | /api/residuos | Agregar residuo |
| GET | /api/residuos/:id | Obtener residuo por ID |
| PUT | /api/residuos/:id | Editar residuo |
| DELETE | /api/residuos/:id | Eliminar residuo |
| GET | /api/reportes-residuos/residuos | Reportes y KPIs |

## Notas

- El campo `nombre` en la tabla `residuos` almacena el nombre que el operador ingresa en el formulario.
- La columna `id_usuario` fue eliminada: ya no se usan usuarios individuales por operador.
- El sistema no requiere autenticación; todos acceden con un único usuario compartido.
