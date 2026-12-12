const { MessageMedia } = require('whatsapp-web.js');
const state = require('../state');

function assertReadyAndWorkspace(requestedWorkspace) {
  if (!state.isReady || !state.client || !state.client.pupPage) {
    const error = new Error('El cliente de WhatsApp no está listo');
    error.status = 400;
    throw error;
  }

  if (state.activeWorkspace && requestedWorkspace && requestedWorkspace !== state.activeWorkspace) {
    const error = new Error(
      `El bot está asignado exclusivamente al área de trabajo "${state.activeWorkspace}". No disponible en "${requestedWorkspace}".`
    );
    error.status = 403;
    error.activeWorkspace = state.activeWorkspace;
    throw error;
  }
}

const MAX_SCHEDULE_MEDIA = 10;
const MAX_MEDIA_BASE64_LENGTH = 25 * 1024 * 1024; // ~18MB binary ceiling

function normalizeChatId(chatId) {
  if (!chatId || typeof chatId !== 'string') return '';
  const trimmed = chatId.trim();
  if (!trimmed) return '';
  if (!trimmed.includes('@')) {
    const digits = trimmed.replace(/\D/g, '');
    return digits ? `${digits}@c.us` : '';
  }
  return trimmed;
}

/**
 * Validates that a remote media URL is safe to fetch (prevents SSRF against loopback/LAN/metadata).
 */
function isSafeRemoteMediaUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') ||
    host.startsWith('fd')
  ) {
    return false;
  }

  // Block IPv4 loopback, private RFC1918 and link-local/cloud metadata ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Consulta si la cuenta actual tiene habilitada la función nativa de mensajes programados
 * en WhatsApp Web y cuáles son sus límites (ventana mínima/máxima y límite por chat).
 */
async function getNativeScheduleCapabilities(requestedWorkspace) {
  assertReadyAndWorkspace(requestedWorkspace);

  return await state.client.pupPage.evaluate(async () => {
    const loadMod = async (name) => {
      try {
        const m = window.require(name);
        if (m) return m;
      } catch (_) {}
      try {
        const bl = window.require('Bootloader');
        if (bl && typeof bl.loadModules === 'function') {
          return await new Promise((resolve) => {
            const t = setTimeout(() => resolve(null), 6000);
            bl.loadModules([name], (mod) => {
              clearTimeout(t);
              resolve(mod || null);
            }, 'minutas');
          });
        }
      } catch (_) {}
      return null;
    };

    const gating = await loadMod('WAWebScheduledMessagesGatingUtils');
    const constants = await loadMod('WAWebScheduledMsgConstants');
    const abProps = await loadMod('WAWebABProps');

    const enabled = Boolean(gating?.isScheduledMessagesSenderEnabled?.());
    const mediaEnabled = Boolean(
      enabled && abProps?.getABPropConfigValue?.('scheduled_messages_photo_video_sender_enabled')
    );
    const minDurationSeconds = gating?.getScheduledMessagesMinDurationSeconds?.() ?? 600;
    const maxDurationSeconds = gating?.getScheduledMessagesMaxDurationSeconds?.() ?? 14 * 24 * 3600;
    const maxPerChat = constants?.SCHEDULED_MSG_MAX_PER_CHAT ?? 30;

    return {
      enabled,
      mediaEnabled,
      minDurationSeconds,
      maxDurationSeconds,
      maxPerChat
    };
  });
}

/**
 * Programa un mensaje (texto y/o imágenes/videos) usando la función nativa de WhatsApp Web.
 */
async function scheduleNativeMessage({ chatId, message, media, scheduledTime, requestedWorkspace }) {
  assertReadyAndWorkspace(requestedWorkspace);

  const targetChatId = normalizeChatId(chatId);
  const text = typeof message === 'string' ? message.trim() : '';
  const hasMedia = Array.isArray(media) && media.length > 0;

  if (!targetChatId || (!text && !hasMedia) || !scheduledTime) {
    const error = new Error('Faltan parámetros requeridos (chatId, scheduledTime y mensaje o media)');
    error.status = 400;
    throw error;
  }

  const parsedDate = new Date(scheduledTime);
  if (Number.isNaN(parsedDate.getTime())) {
    const error = new Error('La fecha/hora programada no es válida');
    error.status = 400;
    throw error;
  }

  const scheduledTimestampS = Math.floor(parsedDate.getTime() / 1000);

  // Preparar adjuntos (convertir data URI o URL pública segura a base64 + mimetype para Puppeteer)
  const preparedMedia = [];
  if (hasMedia) {
    for (const item of media.slice(0, MAX_SCHEDULE_MEDIA)) {
      if (!item || typeof item.url !== 'string' || !item.url) continue;
      try {
        const matches = item.url.match(/^data:((?:image|video)\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
        if (matches) {
          if (matches[2].length > MAX_MEDIA_BASE64_LENGTH) {
            console.warn(`[NativeSchedule] Adjunto "${item.name || 'media'}" excede el límite de tamaño.`);
            continue;
          }
          preparedMedia.push({
            mimetype: matches[1],
            data: matches[2],
            filename: item.name || 'foto.jpg',
            caption: item.description || ''
          });
        } else if (isSafeRemoteMediaUrl(item.url)) {
          const downloaded = await MessageMedia.fromUrl(item.url, { unsafeMime: true });
          if (downloaded && downloaded.data && downloaded.data.length <= MAX_MEDIA_BASE64_LENGTH) {
            preparedMedia.push({
              mimetype: downloaded.mimetype || 'image/jpeg',
              data: downloaded.data,
              filename: item.name || downloaded.filename || 'foto.jpg',
              caption: item.description || ''
            });
          }
        } else {
          console.warn(`[NativeSchedule] URL de adjunto bloqueada por política de seguridad: ${item.url}`);
        }
      } catch (mediaErr) {
        console.warn(`[NativeSchedule] No se pudo preparar adjunto "${item.name || 'media'}":`, mediaErr?.message || mediaErr);
      }
    }
  }

  if (!text && preparedMedia.length === 0) {
    const error = new Error('No se pudo preparar ningún texto ni adjunto válido para programar.');
    error.status = 400;
    throw error;
  }

  const result = await state.client.pupPage.evaluate(
    async ({ targetChatId, text, preparedMedia, scheduledTimestampS }) => {
      const loadMod = async (name) => {
        try {
          const m = window.require(name);
          if (m) return m;
        } catch (_) {}
        try {
          const bl = window.require('Bootloader');
          if (bl && typeof bl.loadModules === 'function') {
            return await new Promise((resolve) => {
              const t = setTimeout(() => resolve(null), 8000);
              bl.loadModules([name], (mod) => {
                clearTimeout(t);
                resolve(mod || null);
              }, 'minutas');
            });
          }
        } catch (_) {}
        return null;
      };

      const gating = await loadMod('WAWebScheduledMessagesGatingUtils');
      const availMod = await loadMod('WAWebIsScheduledMessagesAvailableForChat');
      const sendAction = await loadMod('WAWebSendScheduledMsgAction');
      const storeMod = await loadMod('WAWebScheduledMsgStore');
      const widFactory = await loadMod('WAWebWidFactory');
      const widToJid = await loadMod('WAWebWidToJid');
      const viewModeMod = await loadMod('WAWebViewMode.flow');
      const collections = await loadMod('WAWebCollections');

      if (!sendAction || !widFactory) {
        return { ok: false, error: 'Tu versión de WhatsApp Web no cargó el módulo de mensajes programados.' };
      }

      if (gating && !gating.isScheduledMessagesSenderEnabled?.()) {
        return {
          ok: false,
          error: 'Tu cuenta de WhatsApp aún no tiene habilitada la función nativa de mensajes programados en WhatsApp Web.'
        };
      }

      // Validar ventana de tiempo nativa de WhatsApp
      const nowS = Math.floor(Date.now() / 1000);
      const minS = gating?.getScheduledMessagesMinDurationSeconds?.() ?? 600;
      const maxS = gating?.getScheduledMessagesMaxDurationSeconds?.() ?? 14 * 24 * 3600;
      const diffS = scheduledTimestampS - nowS;

      if (diffS < minS) {
        const minMins = Math.ceil(minS / 60);
        return {
          ok: false,
          error: `WhatsApp requiere programar con al menos ${minMins} minutos de anticipación.`
        };
      }
      if (diffS > maxS) {
        const maxDays = Math.floor(maxS / 86400);
        return {
          ok: false,
          error: `WhatsApp permite programar con un máximo de ${maxDays} días de anticipación.`
        };
      }

      // Resolver el modelo de Chat
      let chat = null;
      try {
        chat = await window.WWebJS?.getChat?.(targetChatId, { getAsModel: false });
      } catch (_) {}

      if (!chat) {
        try {
          const wid = widFactory.createWid(targetChatId);
          chat = collections?.Chat?.get?.(wid) || collections?.Chat?.get?.(targetChatId);
          if (!chat) {
            const findChat = await loadMod('WAWebFindChat');
            const found = await findChat?.findOrCreateLatestChat?.(wid, 'scheduledMsg');
            chat = found?.chat || null;
          }
        } catch (_) {}
      }

      if (!chat) {
        return { ok: false, error: 'No se encontró el chat destinatario en WhatsApp Web.' };
      }

      if (availMod && !availMod.isScheduledMessagesAvailableForChat?.(chat)) {
        return { ok: false, error: 'Este chat no admite mensajes programados en WhatsApp.' };
      }

      if (storeMod && widToJid) {
        const chatJid = widToJid.widToChatJid(chat.id);
        const atLimit = await storeMod.isChatAtScheduleLimit?.(chatJid);
        if (atLimit) {
          return { ok: false, error: 'Se alcanzó el límite de 30 mensajes programados en este chat.' };
        }
      }

      const scheduledIds = [];
      let mediaScheduledCount = 0;
      let mediaSkipped = false;

      // 1. Programar texto
      if (text) {
        let capturedId = null;
        const sent = await sendAction.sendScheduledTextMsgToChat({
          chat,
          text,
          scheduledTimestampS,
          addSystemBubble: true,
          allowPreflightRetry: false,
          onScheduled: (msgKey) => {
            capturedId = msgKey?.toString?.() || msgKey?._serialized || null;
          }
        });

        if (!sent) {
          return {
            ok: false,
            error: 'WhatsApp rechazó el mensaje programado (verifica permisos del grupo o límite de 30 mensajes).'
          };
        }
        if (capturedId) scheduledIds.push(capturedId);
      }

      // 2. Programar imágenes / videos nativamente
      if (preparedMedia && preparedMedia.length > 0) {
        const canSendMedia = !availMod?.isScheduledMediaAvailableForChat || availMod.isScheduledMediaAvailableForChat(chat);
        if (!canSendMedia) {
          mediaSkipped = true;
        } else {
          const OpaqueData = await loadMod('WAWebMediaOpaqueData');
          const PrepRawMedia = await loadMod('WAWebPrepRawMedia');
          const scheduledViewMode = viewModeMod?.ViewModeType?.SCHEDULED_MESSAGE;

          if (!OpaqueData || !PrepRawMedia || !window.WWebJS?.mediaInfoToFile) {
            mediaSkipped = true;
          } else {
            for (const item of preparedMedia) {
              const isSchedulable = item.mimetype.startsWith('image/') || item.mimetype.startsWith('video/');
              if (!isSchedulable) {
                mediaSkipped = true;
                continue;
              }
              try {
                const file = window.WWebJS.mediaInfoToFile({
                  data: item.data,
                  mimetype: item.mimetype,
                  filename: item.filename
                });
                const opaqueData = await OpaqueData.createFromData(file, item.mimetype);
                const mediaPrep = PrepRawMedia.prepRawMedia(opaqueData, {});
                const mediaData = await mediaPrep.waitForPrep();
                const res = await mediaPrep.sendToChat({
                  chat,
                  options: {
                    type: mediaData.type,
                    caption: item.caption || '',
                    isScheduledMsg: true,
                    scheduledTimestampS,
                    viewMode: scheduledViewMode
                  }
                });
                if (res?.msg?.id) {
                  scheduledIds.push(res.msg.id.toString());
                }
                mediaScheduledCount++;
              } catch (mediaErr) {
                console.warn('[NativeSchedule] Error programando adjunto:', mediaErr?.message || mediaErr);
                mediaSkipped = true;
              }
            }
          }
        }
      }

      if (!text && mediaScheduledCount === 0) {
        return {
          ok: false,
          error: 'No se pudo programar ningún adjunto multimedia en este chat de WhatsApp.'
        };
      }

      return {
        ok: true,
        messageIds: scheduledIds,
        scheduledTimestampS,
        mediaScheduledCount,
        mediaSkipped
      };
    },
    { targetChatId, text, preparedMedia, scheduledTimestampS }
  );

  if (!result || !result.ok) {
    const error = new Error(result?.error || 'No se pudo programar el mensaje en WhatsApp');
    error.status = 400;
    throw error;
  }

  console.log(
    `[NativeSchedule] Mensaje programado nativamente en ${targetChatId} para ${parsedDate.toLocaleString()} (IDs: ${result.messageIds.join(', ') || 'ok'})`
  );

  return {
    success: true,
    messageIds: result.messageIds,
    scheduledTimestampS: result.scheduledTimestampS,
    scheduledTime: new Date(result.scheduledTimestampS * 1000).toISOString(),
    mediaScheduledCount: result.mediaScheduledCount,
    mediaSkipped: result.mediaSkipped
  };
}

/**
 * Lista los mensajes programados nativos almacenados en WhatsApp Web
 * (todos los chats o filtrados por un chatId específico).
 */
async function listNativeScheduledMessages({ chatId, requestedWorkspace } = {}) {
  assertReadyAndWorkspace(requestedWorkspace);

  const normalizedFilterChatId = chatId ? normalizeChatId(chatId) : null;

  const rawItems = await state.client.pupPage.evaluate(async (filterChatId) => {
    const loadMod = async (name) => {
      try {
        const m = window.require(name);
        if (m) return m;
      } catch (_) {}
      try {
        const bl = window.require('Bootloader');
        if (bl && typeof bl.loadModules === 'function') {
          return await new Promise((resolve) => {
            const t = setTimeout(() => resolve(null), 8000);
            bl.loadModules([name], (mod) => {
              clearTimeout(t);
              resolve(mod || null);
            }, 'minutas');
          });
        }
      } catch (_) {}
      return null;
    };

    const schemaMod = await loadMod('WAWebSchemaScheduledMsgRevealKey');
    const decryptMod = await loadMod('WAWebScheduledMsgDecryptInnerProto');
    const extractTextMod = await loadMod('WAWebScheduledMsgExtractText');
    const collections = await loadMod('WAWebCollections');
    const contactGetters = await loadMod('WAWebContactGetters');
    const widFactory = await loadMod('WAWebWidFactory');
    const widToJid = await loadMod('WAWebWidToJid');

    if (!schemaMod?.getScheduledMsgRevealKeyTable) {
      return [];
    }

    const table = schemaMod.getScheduledMsgRevealKeyTable();
    let rows = [];

    if (filterChatId) {
      const candidateIds = new Set([filterChatId]);
      try {
        const wid = widFactory?.createWid?.(filterChatId);
        if (wid) {
          candidateIds.add(wid.toString());
          if (widToJid?.widToChatJid) candidateIds.add(widToJid.widToChatJid(wid));
        }
      } catch (_) {}

      const allRows = await table.all();
      rows = allRows.filter((r) => {
        if (!r || !r.chatId) return false;
        if (candidateIds.has(r.chatId)) return true;
        const rUser = r.chatId.split('@')[0];
        const fUser = filterChatId.split('@')[0];
        return Boolean(rUser && fUser && rUser === fUser);
      });
    } else {
      rows = await table.all();
    }

    // Solo mensajes salientes pendientes/fallidos (excluir mensajes entrantes con senderJid y sub-asociaciones HD)
    const activeRows = (rows || [])
      .filter(
        (r) =>
          r &&
          (r.status === 'PENDING' || r.status === 'FAILED') &&
          r.scheduledTimestampS > 0 &&
          r.isAssociationChild !== true &&
          r.senderJid == null
      )
      .sort((a, b) => a.scheduledTimestampS - b.scheduledTimestampS);

    const chatCol = collections?.Chat;
    const contactCol = collections?.Contact;

    const resolveChatMeta = (rawChatId) => {
      const isGroup = rawChatId.endsWith('@g.us');
      let chat = null;
      let contact = null;
      let serializedId = rawChatId;

      try {
        const wid = widFactory?.createWid?.(rawChatId);
        if (wid) {
          serializedId = wid._serialized || wid.toString() || rawChatId;
          chat = chatCol?.get?.(wid) || chatCol?.get?.(rawChatId);
          contact = contactCol?.get?.(wid) || contactCol?.get?.(rawChatId) || chat?.contact;
        }
      } catch (_) {}

      let name = null;
      if (isGroup) {
        name = chat?.formattedTitle || chat?.name || chat?.groupMetadata?.subject || contact?.name;
      } else {
        if (contact) {
          try {
            name =
              contactGetters?.getName?.(contact) ||
              contact.name ||
              contact.formattedName ||
              contact.pushname ||
              contact.notifyName ||
              contact.verifiedName;
          } catch (_) {}
        }
        if (!name) name = chat?.formattedTitle || chat?.name;
      }

      if (!name || typeof name !== 'string' || !name.trim() || name === rawChatId) {
        const userPart = rawChatId.split('@')[0];
        name = /^\d{7,15}$/.test(userPart) ? `+${userPart}` : userPart;
      } else {
        name = name.trim();
      }

      return { serializedId, name, isGroup };
    };

    const results = [];
    for (const row of activeRows) {
      let body = '';
      let hasMedia = false;
      let mediaType = null;

      if (row.revealKey && row.revealKey.byteLength > 0 && decryptMod?.decryptAndDecodeRevealPayload) {
        try {
          const proto = await decryptMod.decryptAndDecodeRevealPayload(
            row.encPayload,
            row.encIv,
            row.revealKey
          );
          if (proto) {
            if (proto.imageMessage) {
              hasMedia = true;
              mediaType = 'image';
              body = proto.imageMessage.caption || '';
            } else if (proto.videoMessage) {
              hasMedia = true;
              mediaType = 'video';
              body = proto.videoMessage.caption || '';
            } else if (extractTextMod?.extractScheduledMsgText) {
              body = extractTextMod.extractScheduledMsgText(proto) || '';
            } else {
              body = proto.conversation || proto.extendedTextMessage?.text || '';
            }
          }
        } catch (_) {}
      }

      const meta = resolveChatMeta(row.chatId);

      results.push({
        id: row.msgId,
        chatId: meta.serializedId,
        rawChatId: row.chatId,
        chatName: meta.name,
        isGroup: meta.isGroup,
        body: body || (mediaType === 'image' ? 'Foto' : mediaType === 'video' ? 'Video' : 'Mensaje programado'),
        hasMedia,
        mediaType,
        scheduledTimestampS: row.scheduledTimestampS,
        scheduledTime: new Date(row.scheduledTimestampS * 1000).toISOString(),
        status: row.status === 'FAILED' ? 'failed' : 'pending'
      });
    }

    return results;
  }, normalizedFilterChatId);

  // Enriquecer nombres con caché local de chats si alguno quedó como número/ID
  const cachedById = new Map((state.cachedChats || []).map((c) => [c.id, c.name]));

  return (rawItems || []).map((item) => {
    let chatName = item.chatName;
    const looksLikeRaw = /^\+?\d{7,}$/.test(String(chatName).replace(/[\s\-\(\)]/g, '')) || chatName === item.chatId;
    if (looksLikeRaw) {
      const fromCache =
        cachedById.get(item.chatId) ||
        cachedById.get(item.rawChatId) ||
        state.contactNameCache.get(item.chatId) ||
        state.contactNameCache.get(item.rawChatId);
      if (fromCache) chatName = fromCache;
    }

    return {
      id: item.id,
      chatId: item.chatId,
      chatName,
      isGroup: item.isGroup,
      body: item.body,
      hasMedia: item.hasMedia,
      mediaType: item.mediaType,
      scheduledTimestampS: item.scheduledTimestampS,
      scheduledTime: item.scheduledTime,
      status: item.status
    };
  });
}

/**
 * Cancela / desprograma un mensaje programado nativamente en WhatsApp.
 */
async function cancelNativeScheduledMessage({ chatId, messageId, requestedWorkspace }) {
  assertReadyAndWorkspace(requestedWorkspace);

  if (!messageId || typeof messageId !== 'string') {
    const error = new Error('Falta messageId para cancelar el mensaje programado');
    error.status = 400;
    throw error;
  }

  const normalizedChatId = chatId ? normalizeChatId(chatId) : null;

  const result = await state.client.pupPage.evaluate(
    async ({ chatId, messageId }) => {
      const loadMod = async (name) => {
        try {
          const m = window.require(name);
          if (m) return m;
        } catch (_) {}
        try {
          const bl = window.require('Bootloader');
          if (bl && typeof bl.loadModules === 'function') {
            return await new Promise((resolve) => {
              const t = setTimeout(() => resolve(null), 8000);
              bl.loadModules([name], (mod) => {
                clearTimeout(t);
                resolve(mod || null);
              }, 'minutas');
            });
          }
        } catch (_) {}
        return null;
      };

      const unscheduleMod = await loadMod('WAWebUnscheduleMsgAction');
      const revealStore = await loadMod('WAWebScheduledMsgRevealKeyStore');
      const widFactory = await loadMod('WAWebWidFactory');
      const collections = await loadMod('WAWebCollections');

      if (!unscheduleMod?.unscheduleMsgAction) {
        return { ok: false, error: 'Módulo WAWebUnscheduleMsgAction no disponible en WhatsApp Web.' };
      }

      // Si no vino chatId o para asegurar el exacto, consultar el registro local
      let targetChatId = chatId;
      let record = null;
      if (revealStore?.getRevealKeyByMsgId) {
        record = await revealStore.getRevealKeyByMsgId(messageId);
        if (record && record.chatId) {
          targetChatId = record.chatId;
        }
      }

      if (!targetChatId) {
        return { ok: false, error: 'No se encontró el chat asociado al mensaje programado.' };
      }

      // Resolver el ChatWid exacto que existe en ChatCollection
      let resolvedChatKey = targetChatId;
      try {
        const wid = widFactory?.createWid?.(targetChatId);
        if (wid) {
          if (collections?.Chat?.get?.(wid)) {
            resolvedChatKey = wid;
          } else {
            const findChat = await loadMod('WAWebFindChat');
            const found = await findChat?.findOrCreateLatestChat?.(wid, 'unscheduleMsg');
            if (found?.chat?.id) {
              resolvedChatKey = found.chat.id;
            }
          }
        }
      } catch (_) {}

      try {
        await unscheduleMod.unscheduleMsgAction(resolvedChatKey, messageId, { shouldLogTap: false });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err?.message || 'WhatsApp rechazó la cancelación del mensaje programado.' };
      }
    },
    { chatId: normalizedChatId, messageId }
  );

  if (!result || !result.ok) {
    const error = new Error(result?.error || 'No se pudo cancelar el mensaje programado en WhatsApp');
    error.status = 400;
    throw error;
  }

  console.log(`[NativeSchedule] Mensaje programado cancelado en WhatsApp: ${messageId}`);
  return { success: true };
}

module.exports = {
  getNativeScheduleCapabilities,
  scheduleNativeMessage,
  listNativeScheduledMessages,
  cancelNativeScheduledMessage,
  normalizeChatId,
  isSafeRemoteMediaUrl
};
