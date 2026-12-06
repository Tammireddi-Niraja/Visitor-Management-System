const router = require('express').Router();
const Host = require('../models/Host');

router.get('/', async (req, res) => {
  try {
    const hosts = await Host.find({ role: { $ne: 'security' } }).sort('name');
    res.json(hosts);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

module.exports = router;
