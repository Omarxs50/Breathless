const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/huespedes.controller');
const { verificarSesion, esMaestro } = require('../middlewares/auth');

// Rutas de verificación y consulta - AHORA CON /huespedes
router.get('/huespedes', verificarSesion, esMaestro, ctrl.verificarHuesped);
router.get('/huespedes/todos', verificarSesion, esMaestro, ctrl.getHuespedesPorAnio);
router.get('/huespedes/listado', verificarSesion, esMaestro, ctrl.listadoHuespedes);

// CRUD
router.post('/huespedes', verificarSesion, esMaestro, ctrl.upsertHuesped);
router.delete('/huespedes/:id', verificarSesion, esMaestro, ctrl.deleteHuespedPorId);
router.delete('/huespedes/:anio/:mes/:periodo', verificarSesion, esMaestro, ctrl.deleteHuesped);

module.exports = router;