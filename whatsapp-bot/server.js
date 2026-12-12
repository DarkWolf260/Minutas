// Desactivar avisos de deprecación internos de Node (ej. punycode)
process.noDeprecation = true;

const express = require('express');
const { PORT } = require('./src/config');
const { initWhatsAppClient, destroyClient } = require('./src/client');
const { cleanupEnvironment } = require('./src/cleanup');
const {
  corsMiddleware,
  authTokenMiddleware,
  workspaceGuardMiddleware,
} = require('./src/middleware/security');

const statusRoutes = require('./src/routes/status.routes');
const chatsRoutes = require('./src/routes/chats.routes');
const messagesRoutes = require('./src/routes/messages.routes');
const scheduleRoutes = require('./src/routes/schedule.routes');

const app = express();

process.on('unhandledRejection', (reason) => {
  console.warn('[Server] Promesa rechazada no controlada:', reason?.message || reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Server] Excepción no capturada:', err?.message || err);
});

// Middleware CORS estricto, token opcional y aislamiento por área de trabajo
app.use(corsMiddleware);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use('/api/whatsapp', authTokenMiddleware, workspaceGuardMiddleware);

// Montar rutas de la API
app.use('/api/whatsapp/chats', chatsRoutes);
app.use('/api/whatsapp', statusRoutes);
app.use('/api/whatsapp', messagesRoutes);
app.use('/api/whatsapp', scheduleRoutes);

// Limpiar procesos huérfanos previos y archivos de bloqueo antes de escuchar
cleanupEnvironment();

let server = null;
let servicesStarted = false;

function startServicesOnce() {
  if (servicesStarted) return;
  servicesStarted = true;
  initWhatsAppClient();
}

const BIND_HOST = process.env.BIND_HOST || '127.0.0.1';

function listenWithRetry(attemptsLeft = 2) {
  server = app.listen(PORT, BIND_HOST, () => {
    console.log(`\n==================================================`);
    console.log(`📡 Servidor WhatsApp Bot escuchando en http://${BIND_HOST}:${PORT}`);
    console.log(`==================================================\n`);
    startServicesOnce();
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
      console.warn(`[Server] Puerto ${PORT} ocupado. Liberando y reintentando (${attemptsLeft} restante)...`);
      cleanupEnvironment();
      setTimeout(() => {
        listenWithRetry(attemptsLeft - 1);
      }, 1000);
    } else {
      console.error('[Server] Error fatal al iniciar servidor HTTP:', err?.message || err);
    }
  });
}

listenWithRetry();

// Manejo de cierre gracioso para evitar archivos bloqueados en Windows
const handleShutdown = async () => {
  await destroyClient();
  if (server) {
    server.close(() => {
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGINT', handleShutdown);
process.on('SIGTERM', handleShutdown);

module.exports = { app, server };
