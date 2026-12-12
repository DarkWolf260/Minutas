const express = require('express');
const router = express.Router();
const {
  getNativeScheduleCapabilities,
  scheduleNativeMessage,
  listNativeScheduledMessages,
  cancelNativeScheduledMessage
} = require('../services/native-schedule-service');

router.get('/scheduled/capabilities', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const requestedWorkspace = req.query.workspace || req.headers['x-workspace-id'];

  try {
    const capabilities = await getNativeScheduleCapabilities(requestedWorkspace);
    res.json(capabilities);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: error.message, activeWorkspace: error.activeWorkspace });
    }
    if (error.status === 400) {
      return res.status(400).json({ error: error.message });
    }
    console.error('[NativeSchedule] Error consultando capacidades:', error?.message || error);
    res.status(500).json({ error: error.message || 'Error consultando capacidades de programación' });
  }
});

router.get('/scheduled', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const requestedWorkspace = req.query.workspace || req.headers['x-workspace-id'];
  const chatId = req.query.chatId ? String(req.query.chatId) : undefined;

  try {
    const messages = await listNativeScheduledMessages({ chatId, requestedWorkspace });
    res.json(messages);
  } catch (error) {
    if (error.status === 403) {
      return res.status(403).json({ error: error.message, activeWorkspace: error.activeWorkspace });
    }
    if (error.status === 400) {
      return res.status(400).json({ error: error.message });
    }
    console.error('[NativeSchedule] Error listando mensajes programados:', error?.message || error);
    res.status(500).json({ error: error.message || 'Error listando mensajes programados' });
  }
});

router.post('/schedule', async (req, res) => {
  const { chatId, message, media, scheduledTime, workspaceId } = req.body || {};
  const requestedWorkspace = workspaceId || req.query.workspace || req.headers['x-workspace-id'];

  try {
    const result = await scheduleNativeMessage({
      chatId,
      message,
      media,
      scheduledTime,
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
    console.error('[NativeSchedule] Error programando mensaje:', error?.message || error);
    res.status(500).json({ error: error.message || 'Error programando mensaje en WhatsApp' });
  }
});

router.delete('/schedule/:messageId', async (req, res) => {
  let messageId = req.params.messageId;
  try {
    messageId = decodeURIComponent(messageId);
  } catch {
    return res.status(400).json({ error: 'messageId con formato inválido' });
  }
  const chatId = (req.query.chatId && String(req.query.chatId)) || req.body?.chatId;
  const requestedWorkspace = req.body?.workspaceId || req.query.workspace || req.headers['x-workspace-id'];

  try {
    const result = await cancelNativeScheduledMessage({
      chatId,
      messageId,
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
    console.error('[NativeSchedule] Error cancelando mensaje programado:', error?.message || error);
    res.status(500).json({ error: error.message || 'Error cancelando mensaje programado' });
  }
});

module.exports = router;
