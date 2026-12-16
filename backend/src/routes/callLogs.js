const express = require('express');
const router = express.Router();
const callLogsController = require('../controllers/callLogsController');
const authMiddleware = require('../middleware/auth');

// Apply authentication middleware to all routes
router.use(authMiddleware);

// List all call logs
router.get('/', callLogsController.listCallLogs);

// Get a single call log
router.get('/:id', callLogsController.getCallLog);

// Create a new call log
router.post('/', callLogsController.createCallLog);

// Update a call log
router.patch('/:id', callLogsController.updateCallLog);

// Delete a call log
router.delete('/:id', callLogsController.deleteCallLog);

module.exports = router;
