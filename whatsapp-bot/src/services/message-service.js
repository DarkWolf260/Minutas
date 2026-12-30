const { Location, MessageMedia } = require('whatsapp-web.js');
const state = require('../state');
const { MAX_RECENT_MESSAGES } = require('../config');
const { extractWidString } = require('../utils/formatters');
const { extractThumbnail, isRawBase64Image } = require('../utils/media');
const { extractLocation } = require('../utils/location');
const { fetchSafeRemoteMedia } = require('../utils/url-security');

const MAX_MEDIA_CACHE = 100;

  async function resolveQuotedMsg(msg, isGroupChat, knownContactMap, allChatMessages = []) {
    try {
      let qData = msg._data?.quotedMsg;
      let quotedMessageInstance = null;

      if (typeof msg.getQuotedMessage === 'function') {
        try {
          quotedMessageInstance = await msg.getQuotedMessage();
        } catch (getQuotedErr) {
          // Fallback silencioso a msg._data.quotedMsg
        }
      }

      if (!qData && !quotedMessageInstance) {
        return null;
      }

      const qIsRevoked = Boolean(
        quotedMessageInstance?.type === 'revoked' ||
        qData?.type === 'revoked' ||
        quotedMessageInstance?._data?.type === 'revoked' ||
        quotedMessageInstance?._data?.isRevoked === true ||
        quotedMessageInstance?._data?.subtype === 'sender_revoke' ||
        quotedMessageInstance?._data?.subtype === 'admin_revoke' ||
        qData?.subtype === 'sender_revoke' ||
        qData?.subtype === 'admin_revoke'
      );

      const qType = quotedMessageInstance?.type || qData?.type || 'chat';
      const qFromMe = Boolean(quotedMessageInstance?.fromMe ?? (qData?.id?.fromMe || qData?.fromMe));

      // Remitente del mensaje citado
      let qSenderName = null;
      const rawAuthor = quotedMessageInstance?.author || qData?.author || qData?.from || quotedMessageInstance?.from;
      const qAuthorId = extractWidString(rawAuthor);

      if (qFromMe) {
        qSenderName = 'Tú';
      } else {
        if (qAuthorId) {
          if (knownContactMap && knownContactMap.has(qAuthorId)) {
            qSenderName = knownContactMap.get(qAuthorId);
          } else if (state.contactNameCache.has(qAuthorId)) {
            qSenderName = state.contactNameCache.get(qAuthorId);
          } else if (typeof qAuthorId === 'string' && qAuthorId.includes('@')) {
            const u = qAuthorId.split('@')[0];
            qSenderName = (knownContactMap && (knownContactMap.get(`${u}@c.us`) || knownContactMap.get(`${u}@lid`) || knownContactMap.get(u)))
              || state.contactNameCache.get(`${u}@c.us`)
              || state.contactNameCache.get(`${u}@lid`);
          }
        }

        const explicitName = qData?.notifyName || quotedMessageInstance?._data?.notifyName || quotedMessageInstance?._data?.name;
        if (!qSenderName && explicitName && typeof explicitName === 'string' && explicitName.trim()) {
          const clean = explicitName.trim();
          if (!/^\+?\d{7,}$/.test(clean.replace(/[\s\-\(\)]/g, ''))) {
            qSenderName = clean;
          }
        }

        if (!qSenderName && qAuthorId && typeof qAuthorId === 'string' && qAuthorId.includes('@')) {
          const raw = qAuthorId.split('@')[0];
          if (qAuthorId.endsWith('@lid')) {
            qSenderName = explicitName || 'Contacto';
          } else {
            qSenderName = /^\d{7,15}$/.test(raw) ? `+${raw}` : raw;
          }
        } else if (qAuthorId) {
          if (typeof qAuthorId === 'string' && qAuthorId.includes('@lid')) {
            qSenderName = explicitName || 'Contacto';
          } else {
            qSenderName = String(qAuthorId);
          }
        } else {
          qSenderName = 'Contacto';
        }
      }

      const qLocation = extractLocation(quotedMessageInstance) || extractLocation(qData);

      let albumCount = 0;
      let albumFirstMediaMsg = null;

      if (qType === 'album') {
        const qTimestamp = quotedMessageInstance?.timestamp ? quotedMessageInstance.timestamp * 1000 : null;

        // Buscar las imágenes asociadas a este álbum en los mensajes del chat
        const matchingImages = (allChatMessages || []).filter(m => {
          if (!m) return false;
          const mType = m.type || m._data?.type;
          if (mType !== 'image') return false;

          const mAuthor = extractWidString(m.author || m.from);
          if (qAuthorId && mAuthor && mAuthor !== qAuthorId) return false;

          if (qTimestamp && m.timestamp) {
            const mTs = m.timestamp * 1000;
            if (Math.abs(mTs - qTimestamp) <= 3500) return true;
          }

          return false;
        });

        albumCount = matchingImages.length;
        if (matchingImages.length > 0) {
          albumFirstMediaMsg = matchingImages[0];
        }
      }

      const isMediaMsg = Boolean(
        quotedMessageInstance?.hasMedia ||
        qData?.isMedia ||
        qData?.hasMedia ||
        ['image', 'video', 'document', 'audio', 'ptt', 'sticker', 'album'].includes(qType)
      );

      let qThumbnail = null;
      if (isMediaMsg || qLocation || qType === 'location' || qType === 'live_location') {
        const rawCandidate = qData?.body || quotedMessageInstance?._data?.body || quotedMessageInstance?.body;
        if (rawCandidate && typeof rawCandidate === 'string') {
          qThumbnail = extractThumbnail(rawCandidate);
        }
        if (!qThumbnail && (qData?.thumbnail || quotedMessageInstance?._data?.thumbnail)) {
          qThumbnail = extractThumbnail(qData?.thumbnail || quotedMessageInstance?._data?.thumbnail);
        }
        if (!qThumbnail && (qData?.mediaData?.preview || quotedMessageInstance?._data?.mediaData?.preview)) {
          qThumbnail = extractThumbnail(qData?.mediaData?.preview || quotedMessageInstance?._data?.mediaData?.preview);
        }
        if (!qThumbnail && albumFirstMediaMsg) {
          qThumbnail = extractThumbnail(
            albumFirstMediaMsg._data?.body ||
            albumFirstMediaMsg._data?.thumbnail ||
            albumFirstMediaMsg._data?.mediaData?.preview ||
            albumFirstMediaMsg.body
          );
        }
      }

      const candidateBody = qData?.caption || quotedMessageInstance?.body || qData?.body || '';
      let qBody = '';
      if (qIsRevoked) {
        qBody = 'Este mensaje fue eliminado';
      } else if (candidateBody && typeof candidateBody === 'string' && !isRawBase64Image(candidateBody)) {
        qBody = candidateBody.trim();
      }

      const qHasMedia = Boolean((isMediaMsg || qLocation) && (qThumbnail || quotedMessageInstance?.hasMedia || qData?.isMedia || qType === 'album'));

      if (!qBody && !qIsRevoked) {
        if (qType === 'album') {
          qBody = albumCount > 1 ? `${albumCount} fotos` : '3 fotos';
        } else if (qType === 'image') qBody = 'Foto';
        else if (qType === 'video') qBody = 'Video';
        else if (qType === 'audio' || qType === 'ptt') qBody = 'Nota de voz';
        else if (qType === 'document') qBody = 'Documento';
        else if (qType === 'sticker') qBody = 'Sticker';
        else if (qLocation || qType === 'location' || qType === 'live_location') {
          qBody = qLocation?.name || qLocation?.description || (qLocation?.isLive ? 'Ubicación en tiempo real' : 'Ubicación');
        }
      }

      let qMsgId = quotedMessageInstance?.id?._serialized || qData?.id?._serialized || null;
      if (!qMsgId && typeof qData?.id === 'string' && qData.id.includes('_')) {
        qMsgId = qData.id;
      }
      if (!qMsgId && msg._data?.quotedStanzaID) {
        const stanzaId = msg._data.quotedStanzaID;
        const remote = msg.id?.remote || msg.to || msg.from;
        const remoteStr = extractWidString(remote);
        if (remoteStr) {
          qMsgId = `${qFromMe ? 'true' : 'false'}_${remoteStr}_${stanzaId}`;
        }
      }

      if (quotedMessageInstance && quotedMessageInstance.id?._serialized) {
        state.recentMessagesCache.set(quotedMessageInstance.id._serialized, quotedMessageInstance);
        if (msg._data?.quotedStanzaID) {
          state.recentMessagesCache.set(msg._data.quotedStanzaID, quotedMessageInstance);
        }
      }

      let qMediaUrl = (qHasMedia && qMsgId && qMsgId.includes('_')) ? `/api/whatsapp/messages/${encodeURIComponent(qMsgId)}/media` : null;
      if (qType === 'album' && !qMediaUrl && albumFirstMediaMsg) {
        const firstId = albumFirstMediaMsg.id?._serialized || albumFirstMediaMsg.id?.$1 || (typeof albumFirstMediaMsg.id === 'string' ? albumFirstMediaMsg.id : albumFirstMediaMsg.id?.id);
        if (firstId && firstId.includes('_')) {
          qMediaUrl = `/api/whatsapp/messages/${encodeURIComponent(firstId)}/media`;
        }
      }

      let qAuthorAvatar = null;
      if (!qFromMe && qAuthorId) {
        if (state.avatarCache.has(qAuthorId)) {
          qAuthorAvatar = state.avatarCache.get(qAuthorId);
        } else if (typeof qAuthorId === 'string' && qAuthorId.includes('@')) {
          const u = qAuthorId.split('@')[0];
          qAuthorAvatar = state.avatarCache.get(`${u}@c.us`) || state.avatarCache.get(`${u}@lid`) || state.avatarCache.get(u) || null;
        }
      }

      return {
        id: qMsgId,
        body: qBody,
        type: qType,
        fromMe: qFromMe,
        author: qAuthorId || null,
        from: qAuthorId || null,
        senderName: qSenderName || (qFromMe ? 'Tú' : 'Contacto'),
        authorAvatar: qAuthorAvatar,
        hasMedia: qHasMedia,
        thumbnail: qThumbnail,
        location: qLocation,
        mediaUrl: qMediaUrl,
        isRevoked: qIsRevoked,
        albumCount: albumCount || (qType === 'album' ? 3 : undefined)
      };
    } catch (err) {
      console.warn('[QuotedMsg] Error resolviendo mensaje citado:', err?.message || err);
      return null;
    }
  }

  async function fetchChatMessages(targetChatId, limit = 50) {
    if (!state.isReady || !state.client) {
      const error = new Error('WhatsApp client is not ready');
      error.status = 400;
      throw error;
    }

    let chat;
    try {
      chat = await state.client.getChatById(targetChatId);
    } catch (chatErr) {
      if (chatErr?.message?.includes("reading 'getChat'") || chatErr?.message?.includes('Execution context was destroyed')) {
        const error = new Error('WhatsApp se está sincronizando con el teléfono. Por favor espera unos momentos.');
        error.status = 503;
        throw error;
      }
      throw chatErr;
    }
    if (!chat) {
      const error = new Error('Chat no encontrado');
      error.status = 404;
      throw error;
    }

    const rawMessages = await chat.fetchMessages({ limit });

    // 0. Deduplicación por ID único (whatsapp-web.js loadEarlierMsgs concatena sin deduplicar al cargar historial)
    const seenRawIds = new Set();
    const messages = [];
    for (const m of (rawMessages || [])) {
      const id = m?.id?._serialized || m?.id?.$1 || (typeof m?.id === 'string' ? m.id : m?.id?.id);
      if (id) {
        if (seenRawIds.has(id)) continue;
        seenRawIds.add(id);
      }
      messages.push(m);
    }
    const isGroupChat = Boolean(chat.isGroup || (typeof targetChatId === 'string' && targetChatId.endsWith('@g.us')));

    // 1. Mapa de nombres de contactos conocidos desde la libreta de contactos cargada en chat-service
    const knownContactMap = new Map();
    if (state.cachedChats && state.cachedChats.length > 0) {
      state.cachedChats.forEach(c => {
        if (c.id && c.name && !/^\+?\d{7,}$/.test(c.name.replace(/[\s\-\(\)]/g, ''))) {
          const clean = c.name.trim();
          knownContactMap.set(c.id, clean);
          if (typeof c.id === 'string' && c.id.includes('@')) {
            const u = c.id.split('@')[0];
            knownContactMap.set(`${u}@c.us`, clean);
            knownContactMap.set(`${u}@lid`, clean);
            knownContactMap.set(u, clean);
          }
        }
      });
    }

    // Si es un chat individual (1-on-1), el nombre del interlocutor es el nombre asignado al chat
    if (!isGroupChat && chat.name && !/^\+?\d{7,}$/.test(chat.name.replace(/[\s\-\(\)]/g, ''))) {
      const directName = chat.name.trim();
      const directId = extractWidString(targetChatId);
      if (directId) {
        knownContactMap.set(directId, directName);
        if (directId.includes('@')) {
          const u = directId.split('@')[0];
          knownContactMap.set(`${u}@c.us`, directName);
          knownContactMap.set(`${u}@lid`, directName);
          knownContactMap.set(u, directName);
        }
      }
    }

    // 2. Extraer todos los autores de los mensajes (incluyendo citados) para resolver sus nombres de agenda
    const directAuthorIds = messages
      .filter(m => !m.fromMe)
      .map(m => extractWidString(m.author || m.from))
      .filter(Boolean);

    const quotedAuthorIds = messages
      .map(m => {
        const q = m._data?.quotedMsg;
        if (!q) return null;
        if (q.fromMe || q.id?.fromMe) return null;
        return extractWidString(q.author || q.from);
      })
      .filter(Boolean);

    const allAuthorIds = [...new Set([...directAuthorIds, ...quotedAuthorIds])];

    // Autores que aún no están en knownContactMap ni en state.contactNameCache con nombre de agenda
    const authorsToResolve = allAuthorIds.filter(id => {
      if (knownContactMap.has(id)) return false;
      const cached = state.contactNameCache.get(id);
      return !cached || /^\+?\d{7,}$/.test(cached.replace(/[\s\-\(\)]/g, ''));
    });

    // 3. Resolución prioritaria en memoria de WhatsApp Web (Store.Contact de Puppeteer)
    if (authorsToResolve.length > 0 && state.client.pupPage) {
      try {
        const resolvedMap = await state.client.pupPage.evaluate((ids) => {
          const res = {};
          const collections = window.require?.('WAWebCollections') || window.Store;
          const contactCollection = collections?.Contact || window.Store?.Contact;
          const ContactGetters = window.require?.('WAWebContactGetters');

          ids.forEach(id => {
            try {
              let contact = null;
              if (contactCollection) {
                contact = contactCollection.get(id);
                if (!contact && typeof id === 'string' && id.includes('@')) {
                  const user = id.split('@')[0];
                  contact = contactCollection.get(`${user}@c.us`) || contactCollection.get(`${user}@lid`);
                }
                if (!contact && typeof id === 'string' && id.endsWith('@lid') && contactCollection.getModelsArray) {
                  contact = contactCollection.getModelsArray().find(c => {
                    const cLid = c.lid?._serialized || (typeof c.lid === 'string' ? c.lid : '');
                    return cLid === id;
                  });
                }
              }
              if (contact) {
                // PRIORIDAD 1: Nombre guardado en la libreta de contactos (contact.name o ContactGetters.getName)
                const addressBookName = (ContactGetters && ContactGetters.getName ? ContactGetters.getName(contact) : null)
                  || contact.name
                  || contact.formattedName
                  || contact.displayName;

                // PRIORIDAD 2: Pushname configurado por el remitente
                const pushName = (ContactGetters && ContactGetters.getPushname ? ContactGetters.getPushname(contact) : null)
                  || contact.pushname
                  || contact.notifyName
                  || (ContactGetters && ContactGetters.getVerifiedName ? ContactGetters.getVerifiedName(contact) : null)
                  || contact.verifiedName;

                const chosen = addressBookName || pushName;
                if (chosen && typeof chosen === 'string' && chosen.trim()) {
                  res[id] = chosen.trim();
                } else if (contact.id?._serialized || contact.id?.user) {
                  const rawUser = contact.id?.user || contact.id?._serialized?.split('@')[0];
                  if (rawUser && /^\d{7,15}$/.test(rawUser)) {
                    res[id] = `+${rawUser}`;
                  }
                }
              } else if (typeof id === 'string' && id.endsWith('@lid')) {
                // Intento de resolución de LID a través de WWebJS
                try {
                  const lidRes = window.WWebJS?.enforceLidAndPnRetrieval?.(id);
                  const phone = lidRes?.phone?._serialized || (lidRes?.phone?.user ? `${lidRes.phone.user}@c.us` : null);
                  if (phone) {
                    const phoneUser = phone.split('@')[0];
                    const phoneContact = contactCollection?.get?.(phone);
                    const pnName = phoneContact?.name || phoneContact?.pushname;
                    if (pnName) {
                      res[id] = pnName;
                    } else if (phoneUser && /^\d{7,15}$/.test(phoneUser)) {
                      res[id] = `+${phoneUser}`;
                    }
                  }
                } catch (_) { }
              }
            } catch (e) { }
          });
          return res;
        }, authorsToResolve);

        if (resolvedMap && typeof resolvedMap === 'object') {
          for (const [id, name] of Object.entries(resolvedMap)) {
            if (name && !/^\+?\d{7,}$/.test(name.replace(/[\s\-\(\)]/g, ''))) {
              state.contactNameCache.set(id, name);
              if (typeof id === 'string' && id.includes('@')) {
                const u = id.split('@')[0];
                state.contactNameCache.set(`${u}@c.us`, name);
                state.contactNameCache.set(`${u}@lid`, name);
              }
            }
          }
        }
      } catch (evalErr) {
        // Fallback silencioso
      }
    }

    // 4. Fallback con client.getContactById para contactos que sigan sin nombre
    const stillUnresolved = authorsToResolve.filter(id => {
      if (knownContactMap.has(id)) return false;
      const cached = state.contactNameCache.get(id);
      return !cached || /^\+?\d{7,}$/.test(cached.replace(/[\s\-\(\)]/g, ''));
    });

    if (stillUnresolved.length > 0) {
      await Promise.all(stillUnresolved.slice(0, 50).map(async (id) => {
        try {
          const contact = await state.client.getContactById(id);
          const name = contact?.name || contact?.shortName || contact?.pushname || contact?.verifiedName;
          if (name && typeof name === 'string' && name.trim() && !/^\+?\d{7,}$/.test(name.replace(/[\s\-\(\)]/g, ''))) {
            state.contactNameCache.set(id, name.trim());
            if (typeof id === 'string' && id.includes('@')) {
              const u = id.split('@')[0];
              state.contactNameCache.set(`${u}@c.us`, name.trim());
              state.contactNameCache.set(`${u}@lid`, name.trim());
            }
          }
        } catch (err) { }
      }));
    }

    const formatted = await Promise.all(messages.map(async (msg) => {
      const msgId = msg.id?._serialized || msg.id?.$1 || (typeof msg.id === 'string' ? msg.id : msg.id?.id) || String(Date.now());

      if (state.recentMessagesCache.size >= MAX_RECENT_MESSAGES) {
        const firstKey = state.recentMessagesCache.keys().next().value;
        state.recentMessagesCache.delete(firstKey);
      }
      state.recentMessagesCache.set(msgId, msg);
      if (msg.id?.id) {
        state.recentMessagesCache.set(msg.id.id, msg);
      }

      const isRevoked = Boolean(
        msg.type === 'revoked' ||
        msg._data?.type === 'revoked' ||
        msg._data?.subtype === 'sender_revoke' ||
        msg._data?.subtype === 'admin_revoke' ||
        msg._data?.isRevoked === true ||
        state.revokedMessageIds.has(msgId)
      );

      const isSystemMessage = Boolean(
        msg.type === 'gp2' ||
        msg.type === 'notification' ||
        msg.type === 'notification_template' ||
        msg.type === 'group_notification' ||
        msg.type === 'e2e_notification' ||
        msg.type === 'broadcast_notification' ||
        msg.type === 'protocol' ||
        msg._data?.type === 'gp2' ||
        msg._data?.type === 'notification' ||
        msg._data?.type === 'group_notification' ||
        msg._data?.subtype === 'invite' ||
        msg._data?.subtype === 'add' ||
        msg._data?.subtype === 'leave' ||
        msg._data?.subtype === 'remove'
      );

      const location = !isRevoked ? extractLocation(msg) : null;
      const isLocationMsg = Boolean(location || msg.type === 'location' || msg.type === 'live_location');

      let thumbnail = null;
      if (!isRevoked && (msg.hasMedia || isLocationMsg)) {
        thumbnail = extractThumbnail(msg._data?.body || msg._data?.thumbnail || msg._data?.mediaData?.preview || msg.body);
      }

      let rawBody = isRevoked ? '' : (msg.body || '');
      let bodyText = '';
      if (!isRevoked) {
        if (isSystemMessage) {
          const subtype = msg.subtype || msg._data?.subtype;
          const rawRecipients = Array.isArray(msg.recipients)
            ? msg.recipients
            : (Array.isArray(msg._data?.recipients) ? msg._data.recipients : []);

          const formatContactId = (rawId) => {
            if (!rawId) return '';
            const cleanId = extractWidString(rawId);
            let name = knownContactMap?.get(cleanId);
            if (!name && cleanId.includes('@')) {
              const u = cleanId.split('@')[0];
              name = knownContactMap?.get(`${u}@c.us`) || knownContactMap?.get(`${u}@lid`) || knownContactMap?.get(u);
            }
            if (!name) {
              name = state.contactNameCache?.get(cleanId);
              if (!name && cleanId.includes('@')) {
                const u = cleanId.split('@')[0];
                name = state.contactNameCache?.get(`${u}@c.us`) || state.contactNameCache?.get(`${u}@lid`);
              }
            }
            const rawNum = cleanId.includes('@') ? cleanId.split('@')[0] : cleanId;
            if (!name || /^\+?\d{7,}$/.test(name.replace(/[\s\-\(\)]/g, ''))) {
              const phoneMatch = rawNum.match(/^(\+?58)?(4\d{2})(\d{3})(\d{4})$/);
              if (phoneMatch) {
                return `+58 ${phoneMatch[2]}-${phoneMatch[3]}-${phoneMatch[4]}`;
              }
              if (/^\d{7,15}$/.test(rawNum)) {
                return `+${rawNum}`;
              }
            }
            return name || rawNum;
          };

          const formattedRecipients = rawRecipients.map(formatContactId).filter(Boolean);
          const authorId = extractWidString(msg.author || msg._data?.author);
          const formattedAuthor = authorId ? formatContactId(authorId) : '';

          // Si recipients está vacío pero el ID tiene un @lid o teléfono al final
          if (formattedRecipients.length === 0 && msgId.includes('_')) {
            const parts = msgId.split('_');
            const lastPart = parts[parts.length - 1];
            if (lastPart && (lastPart.endsWith('@lid') || lastPart.endsWith('@c.us') || /^\d{7,}$/.test(lastPart))) {
              const resolved = formatContactId(lastPart);
              if (resolved) formattedRecipients.push(resolved);
            }
          }

          const who = formattedRecipients.length > 0 ? formattedRecipients.join(', ') : (formattedAuthor || 'Un usuario');

          if (subtype === 'invite') {
            bodyText = `${who} se unió a través de un enlace de invitación.`;
          } else if (subtype === 'add' || subtype === 'linked_group_join') {
            if (formattedAuthor && !msg.fromMe && formattedRecipients.length > 0 && formattedAuthor !== who) {
              bodyText = `${formattedAuthor} añadió a ${who}.`;
            } else {
              bodyText = `${who} se unió al grupo.`;
            }
          } else if (subtype === 'remove') {
            if (formattedAuthor && !msg.fromMe && formattedRecipients.length > 0 && formattedAuthor !== who) {
              bodyText = `${formattedAuthor} eliminó a ${who}.`;
            } else {
              bodyText = `${who} fue eliminado del grupo.`;
            }
          } else if (subtype === 'leave') {
            bodyText = `${who} salió del grupo.`;
          } else if (subtype === 'promote') {
            bodyText = `${who} ahora es administrador.`;
          } else if (subtype === 'demote') {
            bodyText = `${who} ya no es administrador.`;
          } else if (subtype === 'description') {
            bodyText = `${formattedAuthor || 'Se'} cambió la descripción del grupo.`;
          } else if (subtype === 'subject') {
            bodyText = `${formattedAuthor || 'Se'} cambió el nombre del grupo.`;
          } else if (subtype === 'picture') {
            bodyText = `${formattedAuthor || 'Se'} cambió el ícono del grupo.`;
          } else if (subtype === 'ephemeral') {
            bodyText = `Se cambiaron los mensajes temporales.`;
          } else if (rawBody) {
            bodyText = rawBody;
          } else {
            bodyText = `${who} se unió a través de un enlace de invitación.`;
          }
        } else if (isRawBase64Image(rawBody)) {
          const comment = msg._data?.comment || msg._data?.loc || location?.description;
          if (comment && typeof comment === 'string' && !isRawBase64Image(comment)) {
            bodyText = comment.trim();
          } else {
            bodyText = '';
          }
        } else if (isLocationMsg && /^(-?\d+(\.\d+)?),\s*(-?\d+(\.\d+)?)$/.test(rawBody.trim())) {
          bodyText = location?.description || location?.name || '';
        } else {
          bodyText = rawBody;
        }
      }

      let senderName = null;
      if (isSystemMessage) {
        senderName = null;
      } else if (msg.fromMe) {
        senderName = 'Tú';
      } else {
        const authorId = extractWidString(msg.author || msg.from);
        let foundName = null;

        // 1. Primero consultar knownContactMap (libreta de contactos de chat-service)
        if (authorId) {
          foundName = knownContactMap.get(authorId);
          if (!foundName && authorId.includes('@')) {
            const u = authorId.split('@')[0];
            foundName = knownContactMap.get(`${u}@c.us`) || knownContactMap.get(`${u}@lid`) || knownContactMap.get(u);
          }
        }

        // 2. Si no, consultar contactNameCache (Store.Contact de Puppeteer / getContactById)
        if (!foundName && authorId) {
          foundName = state.contactNameCache.get(authorId);
          if (!foundName && authorId.includes('@')) {
            const u = authorId.split('@')[0];
            foundName = state.contactNameCache.get(`${u}@c.us`) || state.contactNameCache.get(`${u}@lid`);
          }
        }

        // 3. Si no, usar pushname del mensaje (notifyName)
        const notify = msg._data?.notifyName || msg._data?.name;
        if (!foundName && notify && typeof notify === 'string' && notify.trim() && !/^\+?\d{7,}$/.test(notify.replace(/[\s\-\(\)]/g, ''))) {
          foundName = notify.trim();
        }

        // 4. Formatear
        if (foundName && !/^\+?\d{7,}$/.test(foundName.replace(/[\s\-\(\)]/g, ''))) {
          senderName = foundName;
        } else if (authorId && authorId.endsWith('@lid')) {
          senderName = notify || 'Contacto';
        } else if (authorId && authorId.includes('@')) {
          const raw = authorId.split('@')[0];
          senderName = /^\d{7,15}$/.test(raw) ? `+${raw}` : raw;
        } else {
          senderName = authorId || null;
        }
      }

      let quotedMsg = null;
      const hasQuotedMsg = Boolean(msg.hasQuotedMsg || msg._data?.quotedMsg);
      if (!isRevoked && hasQuotedMsg) {
        quotedMsg = await resolveQuotedMsg(msg, isGroupChat, knownContactMap, messages);
      }

      const hasMedia = !isRevoked && (msg.hasMedia || ['image', 'video', 'document', 'audio', 'ptt', 'sticker', 'album'].includes(msg.type));
      const mediaUrl = (hasMedia && msgId && msgId.includes('_')) ? `/api/whatsapp/messages/${encodeURIComponent(msgId)}/media` : null;

      let authorAvatar = null;
      if (!isSystemMessage && !msg.fromMe) {
        const authorId = extractWidString(msg.author || msg.from);
        if (authorId) {
          if (state.avatarCache.has(authorId)) {
            authorAvatar = state.avatarCache.get(authorId);
          } else if (typeof authorId === 'string' && authorId.includes('@')) {
            const u = authorId.split('@')[0];
            authorAvatar = state.avatarCache.get(`${u}@c.us`) || state.avatarCache.get(`${u}@lid`) || state.avatarCache.get(u) || null;
          }
        }
      }

      return {
        id: msgId,
        body: bodyText,
        type: isSystemMessage ? 'system' : (isRevoked ? 'revoked' : (msg.type || 'chat')),
        timestamp: (msg.timestamp ? msg.timestamp * 1000 : Date.now()),
        fromMe: Boolean(msg.fromMe),
        from: extractWidString(msg.from) || msg.from,
        to: extractWidString(msg.to) || msg.to,
        author: isSystemMessage ? null : (extractWidString(msg.author) || null),
        senderName: isSystemMessage ? null : senderName,
        authorAvatar,
        hasMedia,
        mediaUrl,
        thumbnail,
        location,
        ack: typeof msg.ack === 'number' ? msg.ack : (typeof msg._data?.ack === 'number' ? msg._data.ack : 0),
        isRevoked,
        hasQuotedMsg: Boolean(quotedMsg),
        quotedMsg
      };
    }));

    // Deduplicación secundaria defensiva (por ID y por huella remitente + timestamp + contenido)
    const finalSeenIds = new Set();
    const finalSeenFingerprints = new Set();
    const finalUniqueFormatted = [];

    for (const msg of formatted) {
      if (!msg || !msg.id) continue;
      if (finalSeenIds.has(msg.id)) continue;
      finalSeenIds.add(msg.id);

      const cleanBody = (msg.body || '').trim();
      const sender = msg.fromMe ? 'me' : (msg.author || msg.from || 'unknown');
      const roundedTs = Math.round(msg.timestamp / 3000); // Bloques de 3s
      const mediaSignature = msg.thumbnail || msg.mediaUrl || '';
      const fingerprint = cleanBody
        ? `${sender}_${roundedTs}_${cleanBody}`
        : `${sender}_${roundedTs}_${msg.type}_${mediaSignature}`;

      if (fingerprint && finalSeenFingerprints.has(fingerprint)) {
        continue;
      }
      if (fingerprint) {
        finalSeenFingerprints.add(fingerprint);
      }

      finalUniqueFormatted.push(msg);
    }

    return finalUniqueFormatted;
  }

  async function getMessageMedia(decodedMsgId) {
    if (!state.isReady || !state.client) {
      // Si el cliente está en proceso de arranque o sincronización inicial, esperar unos segundos antes de fallar
      if (state.isInitializing) {
        let waited = 0;
        while (state.isInitializing && !state.isReady && waited < 12000) {
          await new Promise(r => setTimeout(r, 600));
          waited += 600;
        }
      }
      if (!state.isReady || !state.client) {
        const error = new Error('WhatsApp client is not ready');
        error.status = 503;
        throw error;
      }
    }

    // 1. Revisar caché en memoria
    if (state.mediaCache.has(decodedMsgId)) {
      return state.mediaCache.get(decodedMsgId);
    }

    let media = null;
    let msgObj = state.recentMessagesCache.get(decodedMsgId) || null;

    // Si no se encontró por ID serializado exacto, buscar por stanza ID
    if (!msgObj && decodedMsgId.includes('_')) {
      const parts = decodedMsgId.split('_');
      const stanzaId = parts[parts.length - 1];
      if (stanzaId) {
        msgObj = state.recentMessagesCache.get(stanzaId) || null;
      }
    }

    // 2. Si no estaba en recentMessagesCache y el ID es serializado, consultar mediante client.getMessageById
    if (!msgObj && decodedMsgId.includes('_')) {
      try {
        msgObj = await state.client.getMessageById(decodedMsgId);
      } catch (getErr) {
        console.warn(`[Media] getMessageById aviso para ${decodedMsgId}:`, getErr?.message || getErr);
      }
    }

    // Si msgObj es un álbum de fotos, buscar una de sus imágenes hijas en recentMessagesCache
    if (msgObj && (msgObj.type === 'album' || msgObj._data?.type === 'album')) {
      const targetTs = msgObj.timestamp ? msgObj.timestamp * 1000 : null;
      const targetAuthor = extractWidString(msgObj.author || msgObj.from);
      for (const cached of state.recentMessagesCache.values()) {
        if (cached && (cached.type === 'image' || cached._data?.type === 'image')) {
          const cAuthor = extractWidString(cached.author || cached.from);
          if (targetAuthor && cAuthor && cAuthor !== targetAuthor) continue;
          if (targetTs && cached.timestamp && Math.abs(cached.timestamp * 1000 - targetTs) <= 3500) {
            msgObj = cached;
            break;
          }
        }
      }
    }

    // 3. Descargar media si tenemos instancia msgObj
    if (msgObj && typeof msgObj.downloadMedia === 'function') {
      try {
        media = await msgObj.downloadMedia();
      } catch (dlErr) {
        console.warn(`[Media] downloadMedia aviso para ${decodedMsgId}:`, dlErr?.message || dlErr);
      }
    }

    // 4. Fallback: evaluar directamente en pupPage con resolveMediaBlob o miniatura incrustada
    if ((!media || !media.data) && state.client.pupPage) {
      try {
        const resolved = await state.client.pupPage.evaluate(async (msgId) => {
          try {
            const { Msg } = window.require('WAWebCollections');
            let msg = Msg.get(msgId);
            if (!msg) {
              const parts = msgId.split('_');
              const stanzaId = parts[parts.length - 1];
              msg = Msg.models.find(m => m.id?._serialized === msgId || m.id?.id === stanzaId);
            }

            if (msg) {
              try {
                const res = await window.WWebJS.resolveMediaBlob(msg.id?._serialized || msgId);
                if (res && res.blob) {
                  const data = await window.WWebJS.arrayBufferToBase64Async(await res.blob.arrayBuffer());
                  return {
                    data,
                    mimetype: res.mimetype || 'image/jpeg',
                    filename: res.filename
                  };
                }
              } catch (e) { }

              // Si falló la resolución completa, retornar miniatura incrustada
              const thumbRaw = msg._data?.body || msg._data?.thumbnail || msg._data?.mediaData?.preview;
              if (thumbRaw && typeof thumbRaw === 'string') {
                let clean = thumbRaw;
                let mimetype = 'image/jpeg';
                if (clean.includes('base64,')) {
                  const parts = clean.split('base64,');
                  if (parts[0].includes('image/webp')) mimetype = 'image/webp';
                  else if (parts[0].includes('image/png')) mimetype = 'image/png';
                  clean = parts[1];
                } else if (clean.startsWith('UklGR')) {
                  mimetype = 'image/webp';
                }
                if (clean && clean.length > 20) {
                  return { data: clean.trim(), mimetype };
                }
              }
            }
            return null;
          } catch (e) {
            return null;
          }
        }, decodedMsgId);
        if (resolved && resolved.data) {
          media = resolved;
        }
      } catch (pupErr) {
        console.warn(`[Media] pupPage evaluate aviso para ${decodedMsgId}:`, pupErr?.message || pupErr);
      }
    }

    // 5. Fallback 2: usar thumbnail de _data.body o mediaData normalizado
    if (!media || !media.data) {
      const rawThumb = extractThumbnail(
        msgObj?._data?.body ||
        msgObj?._data?.thumbnail ||
        msgObj?._data?.mediaData?.preview ||
        msgObj?.body ||
        msgObj?._data?.preview
      );
      if (rawThumb && typeof rawThumb === 'string') {
        let rawBase64 = rawThumb;
        let mimetype = 'image/jpeg';
        if (rawBase64.startsWith('data:')) {
          const parts = rawBase64.split(';base64,');
          mimetype = parts[0].replace('data:', '') || 'image/jpeg';
          rawBase64 = parts[1] || '';
        }
        if (rawBase64.length > 20) {
          const buffer = Buffer.from(rawBase64, 'base64');
          return { mimetype, buffer };
        }
      }
    }

    if (!media || !media.data) {
      const error = new Error('Media no disponible o expirada en WhatsApp');
      error.status = 404;
      throw error;
    }

    const buffer = Buffer.from(media.data, 'base64');
    const mimetype = media.mimetype || 'image/jpeg';

    if (state.mediaCache.size >= MAX_MEDIA_CACHE) {
      const firstKey = state.mediaCache.keys().next().value;
      state.mediaCache.delete(firstKey);
    }
    const result = { mimetype, buffer, timestamp: Date.now() };
    state.mediaCache.set(decodedMsgId, result);

    return result;
  }

  const recentSendsMap = new Map(); // key: chatId_body -> timestamp

  function isDuplicateSend(chatId, body) {
    if (!body) return false;
    const now = Date.now();
    for (const [k, t] of recentSendsMap.entries()) {
      if (now - t > 10000) recentSendsMap.delete(k);
    }
    const key = `${chatId}_${body.trim()}`;
    const lastTime = recentSendsMap.get(key);
    if (lastTime && now - lastTime < 3500) {
      return true;
    }
    recentSendsMap.set(key, now);
    return false;
  }

  async function sendMessage({ chatId, message, media, location, workspaceId, requestedWorkspace }) {
    if (!state.isReady || !state.client) {
      const error = new Error('WhatsApp client is not ready');
      error.status = 400;
      throw error;
    }

    if (state.activeWorkspace && (!requestedWorkspace || requestedWorkspace !== state.activeWorkspace)) {
      console.warn(`[Send] Envío rechazado: el bot está activo en "${state.activeWorkspace}", se solicitó desde "${requestedWorkspace || 'ninguno'}".`);
      const error = new Error(`El bot está asignado exclusivamente al área de trabajo "${state.activeWorkspace}". No disponible en "${requestedWorkspace || 'sin especificar'}".`);
      error.status = 403;
      error.activeWorkspace = state.activeWorkspace;
      throw error;
    }

    const hasMedia = media && Array.isArray(media) && media.length > 0;
    const hasLocation = location && !isNaN(Number(location.latitude)) && !isNaN(Number(location.longitude));

    if (!chatId || (!message && !hasMedia && !hasLocation)) {
      const error = new Error('Faltan parámetros: chatId y al menos message, media o location son requeridos');
      error.status = 400;
      throw error;
    }

    let targetChatId = chatId;
    if (typeof targetChatId === 'string' && !targetChatId.includes('@')) {
      targetChatId = `${targetChatId.replace(/\D/g, '')}@c.us`;
    }

    let textMsgId = null;

    // Enviar ubicación si se solicitó
    if (hasLocation) {
      console.log(`[Send] Enviando ubicación a ${targetChatId}: ${location.latitude}, ${location.longitude}...`);
      const locInstance = new Location(Number(location.latitude), Number(location.longitude), location.description || location.name || '');
      const locResponse = await state.client.sendMessage(targetChatId, locInstance);
      textMsgId = locResponse?.id?._serialized || locResponse?.id || `loc_${Date.now()}`;
      console.log(`[Send] Ubicación enviada exitosamente. ID: ${textMsgId}`);
    }

    // Enviar texto si hay contenido
    if (message && message.trim()) {
      if (isDuplicateSend(targetChatId, message)) {
        console.log(`[Send] Mensaje duplicado omitido para ${targetChatId} (enviado hace menos de 3.5s)`);
        return {
          success: true,
          messageId: `dedup_${Date.now()}`,
          mediaCount: hasMedia ? media.length : 0,
          deduped: true
        };
      }

      console.log(`[Send] Enviando texto a ${targetChatId}...`);
      const response = await state.client.sendMessage(targetChatId, message);
      textMsgId = response?.id?._serialized || response?.id || `msg_${Date.now()}`;
      console.log(`[Send] Texto enviado exitosamente. ID: ${textMsgId}`);
    }

    // Enviar fotos en background
    if (hasMedia) {
      (async () => {
        for (const item of media) {
          if (!item.url) continue;
          try {
            const matches = item.url.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
            if (matches) {
              const messageMedia = new MessageMedia(matches[1], matches[2], item.name || 'foto.jpg');
              console.log(`[Media] Enviando adjunto a ${targetChatId}: ${item.name || 'foto.jpg'}`);
              await state.client.sendMessage(targetChatId, messageMedia, { caption: item.description || '' });
            } else {
              console.log(`[Media] Descargando adjunto remoto validado para ${targetChatId}...`);
              const fetched = await fetchSafeRemoteMedia(item.url);
              const messageMedia = new MessageMedia(
                fetched.mimetype,
                fetched.data,
                item.name || fetched.filename || 'foto.jpg'
              );
              await state.client.sendMessage(targetChatId, messageMedia, { caption: item.description || '' });
            }
          } catch (mediaErr) {
            console.error(`[Media] Error enviando adjunto "${item.name || 'foto'}" a ${targetChatId}:`, mediaErr.message || mediaErr);
          }
        }
      })();
    }

    return {
      success: true,
      messageId: textMsgId,
      mediaCount: hasMedia ? media.length : 0
    };
  }

  module.exports = {
    resolveQuotedMsg,
    fetchChatMessages,
    getMessageMedia,
    sendMessage
  };
