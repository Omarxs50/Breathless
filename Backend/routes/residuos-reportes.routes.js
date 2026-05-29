const express = require('express');
const router = express.Router();
const reportesController = require('../controllers/residuos-reportes.controller');

router.get('/residuos', reportesController.getReporteResiduos);

module.exports = router;