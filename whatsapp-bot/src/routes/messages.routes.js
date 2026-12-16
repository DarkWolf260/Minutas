const express = require('express');
const router = express.Router();
const { sendMessage, getMessageMedia } = require('../services/message-service');

router.post('/send', async (req, res) => {
  const { chatId, message, media, location, workspaceId } = req.body;
  const requestedWorkspace = workspaceId || req.query.workspace || req.headers['x-workspace-id'];

  try {
    const result = await sendMessage({
      chatId,
      message,
      media,
      location,
      workspaceId,
      requestedWorkspace
    });
    res.json(result);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: error.message, activeWorkspace: error.activeWorkspace });
    }
    if (error.status === 400) {
      return res.status(400).json({ error: error.message });
    }
    console.error('Error enviando mensaje:', error);
    res.status(500).json({ error: error.toString() });
  }
});

router.get('/messages/:messageId/media', async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const { messageId } = req.params;
  let decodedMsgId;
  try {
    decodedMsgId = decodeURIComponent(messageId);
  } catch {
    return res.status(400).json({ error: 'messageId con formato inválido' });
  }

  try {
    const { mimetype, buffer } = await getMessageMedia(decodedMsgId);

    // Soporte para streaming de video y audio con HTTP Range (206) con validación estricta de límites
    const range = req.headers.range;
    if (range && (mimetype.startsWith('video/') || mimetype.startsWith('audio/'))) {
      const total = buffer.length;
      const match = /^bytes=(\d*)-(\d*)$/i.exec(String(range).trim());
      if (!match) {
        res.setHeader('Content-Range', `bytes */${total}`);
        return res.status(416).end();
      }
      const start = match[1] === '' ? 0 : Number.parseInt(match[1], 10);
      const end = match[2] === '' ? total - 1 : Math.min(Number.parseInt(match[2], 10), total - 1);

      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= total) {
        res.setHeader('Content-Range', `bytes */${total}`);
        return res.status(416).end();
      }

      const chunksize = (end - start) + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Length', chunksize);
      res.setHeader('Content-Type', mimetype);
      return res.send(buffer.subarray(start, end + 1));
    }

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Content-Type', mimetype);
    return res.send(buffer);
  } catch (err) {
    if (err.status === 503) {
      return res.status(503).json({ error: err.message });
    }
    if (err.status === 404) {
      return res.status(404).json({ error: err.message });
    }
    console.error(`[Media] Error descargando media para ${decodedMsgId}:`, err?.message || err);
    res.status(500).json({ error: err.message || 'Error al descargar archivo multimedia' });
  }
});

module.exports = router;
