const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');
const { syncWithFilesystem } = require('./db');
const {
  ROOT_DIR,
  UPLOADS_DIR,
  RECITERS_UPLOADS_DIR,
  MUSHAF_UPLOADS_DIR,
  TEMP_UPLOADS_DIR,
} = require('./utils');

// Ensure upload directories exist on startup
fs.mkdirSync(RECITERS_UPLOADS_DIR, { recursive: true });
fs.mkdirSync(MUSHAF_UPLOADS_DIR, { recursive: true });
fs.mkdirSync(TEMP_UPLOADS_DIR, { recursive: true });

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Serve uploaded audio files cleanly with HTTP Range support for audio scrubbing
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    acceptRanges: true,
    setHeaders(res, filePath) {
      if (filePath.toLowerCase().endsWith('.mp3')) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    },
  })
);

app.use('/api', publicRoutes);
app.use('/api/admin', adminRoutes);

// Production static serving when client/dist exists
const clientDist = path.join(ROOT_DIR, 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Express error handler (including Multer upload validation errors)
app.use((err, _req, res, _next) => {
  const status = err.name === 'MulterError' ? 400 : err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal server error',
  });
});

syncWithFilesystem()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Quran Audio API & Static server listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
