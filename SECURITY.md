# Política de Seguridad — Minutas

## Versiones con Soporte

Solo la serie actual recibe actualizaciones y correcciones de seguridad:

| Versión | Soporte |
| ------- | ------- |
| 1.9.x   | :white_check_mark: Soportada |
| < 1.9   | :x: Sin soporte |

## Reportar una Vulnerabilidad

Si detectas una vulnerabilidad de seguridad en **Minutas** (frontend, migraciones/RLS de Supabase o bot local de WhatsApp):

1. **No** publiques detalles ni pruebas de concepto en issues públicos.
2. Utiliza la pestaña **Security → Advisories → Report a vulnerability** (GitHub Private Vulnerability Reporting) en el repositorio o contacta directamente al administrador del sistema.
3. Incluye pasos mínimos para reproducir el problema, el componente afectado y el impacto estimado.

Nos comprometemos a acusar recibo en menos de **72 horas** y coordinar una corrección antes de cualquier divulgación pública.

## Buenas Prácticas de Despliegue

- Utiliza exclusivamente variables con prefijo `VITE_` para claves públicas en el cliente (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). Nunca expongas `service_role` ni credenciales privadas.
- Aplica todas las migraciones en `supabase/migrations/` y verifica periódicamente los asesores de seguridad de Supabase (`supabase db advisors`).
- Mantén el bot local de WhatsApp vinculado a `127.0.0.1` con el token obligatorio (`whatsapp-bot/.bot-token` o `BOT_AUTH_TOKEN`) y una lista cerrada de orígenes (`BOT_ALLOWED_ORIGINS`).
