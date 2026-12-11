const express = require('express');
const controller = require('../controllers/splitmateController');
const router = express.Router();

router.get('/', controller.dashboard);
router.post('/sessions', controller.createSession);
router.post('/sessions/:sessionId/delete', controller.deleteSession);
router.get('/sessions/:sessionId', controller.sessionPage);
router.post('/sessions/:sessionId/members', controller.addMember);
router.post('/sessions/:sessionId/members/:memberId/delete', controller.deleteMember);
router.post('/sessions/:sessionId/orders', controller.createOrder);
router.post('/sessions/:sessionId/orders/:orderId/edit', controller.updateOrder);
router.post('/sessions/:sessionId/orders/:orderId/delete', controller.deleteOrder);
router.post('/sessions/:sessionId/settings', controller.saveSettings);
router.get('/sessions/:sessionId/result', controller.resultPage);
router.get('/sessions/:sessionId/export.csv', controller.exportCsv);

module.exports = router;
