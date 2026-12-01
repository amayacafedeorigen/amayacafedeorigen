# Configurar pedidos, Supabase y Resend (Amaya Café de Origen)

Flujo: el cliente paga por Nequi, envía la captura por WhatsApp; el pedido queda en Supabase; Resend le avisa a Amaya; Amaya aprueba en `admin.html` y Resend envía el recibo al cliente.

**Importante:** este backend está escrito pero NO fue probado contra un Supabase ni un Resend reales. Pruébalo con un pedido de verdad (tú mismo) antes de publicar.

## 1. Supabase
1. Crea un proyecto en supabase.com.
2. SQL Editor: pega `backend/schema.sql` y ejecuta (cambia el correo de admin si es otro).
3. Authentication > Users > Add user: correo y contraseña de Amaya (el mismo correo del schema).
4. Project Settings > API: copia la *Project URL* y la clave *anon public* en `js/config.js`. Nunca pongas la `service_role` en la web.

## 2. Resend
1. Crea cuenta en resend.com y una API key.
2. Para enviar recibos a CUALQUIER cliente debes verificar un dominio propio (Domains). Sin dominio, Resend solo envía a tu propio correo (`onboarding@resend.dev`). Ej.: `MAIL_FROM = Amaya Café <pedidos@tudominio.com>`.

## 3. Funciones (necesitas la CLI de Supabase)
```
supabase login
supabase link --project-ref TU_REF
supabase secrets set RESEND_API_KEY=re_xxx MAIL_FROM="Amaya Café <pedidos@tudominio.com>" ADMIN_EMAIL=amayacafedeorigen@gmail.com
supabase functions deploy create-order --no-verify-jwt
supabase functions deploy approve-order
```
Las claves viven solo en los secretos de Supabase, nunca en el navegador.

## 4. Lo que falta poner
- `img/nequi-qr.png`: la imagen del QR de Nequi (si no está, la web muestra solo el número).
- Abre `admin.html` en tu sitio publicado, entra con el usuario de Amaya y usa "Aprobar pago y enviar recibo".
- Enlaza `admin.html` solo para ti; no aparece en la web pública.

## Seguridad
- El total se recalcula en el servidor; el navegador no puede cambiar precios.
- Los pedidos solo los lee el correo admin (RLS).
- Sin `config.js` configurado, la web igual funciona: el pedido llega por WhatsApp, pero no se guarda ni se envía correo.
