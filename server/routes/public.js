const express = require('express');
const { getPublicRecitersData } = require('../db');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

router.get('/reciters', async (_req, res, next) => {
  try {
    const data = await getPublicRecitersData();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
