const express = require('express');
const router = express.Router();
const residuosController = require('../controllers/residuos.controller');

router.get('/',       residuosController.obtenerResiduos);
router.post('/',      residuosController.agregarResiduo);
router.get('/:id',    residuosController.obtenerResiduoPorId);
router.put('/:id',    residuosController.actualizarResiduo);
router.delete('/:id', residuosController.eliminarResiduo);

module.exports = router;
