# Barbero Renda

Página con turnos para Cloudflare Workers (servidor), con base de datos D1. No depende de Claude.

- `/`: la página para los clientes.
- `/delio`: la agenda de Delio. Entra con su clave, confirma, cancela y anota turnos.

## Publicar

1. Subí esta carpeta a un repositorio privado de GitHub.
2. En Cloudflare: Workers y Pages, crear, importar el repositorio. Comando de publicación: `npx wrangler deploy`. La base de datos se crea sola la primera vez.
3. En el Worker, Configuración, Variables y secretos: agregá un secreto `CLAVE` con la clave de Delio (8 caracteres como mínimo, mejor 12 o más).
4. Probá un pedido, confirmalo en `/delio` y mirá que la hora desaparezca.
5. Dominio propio (opcional): Configuración, Dominios y rutas.

Desde una computadora también sirve: `npm install`, `npx wrangler login`, `npx wrangler deploy`, `npx wrangler secret put CLAVE`.

## Cambiar cosas

- Precios, servicios, horarios, días cerrados y número de WhatsApp: `public/reglas.js`. El número también está escrito en los botones de `public/index.html`.
- La clave: cambiando el secreto `CLAVE`. Eso cierra todas las sesiones abiertas.

## Datos

Se guardan nombre, celular, dirección y turno. Solo se ven con la clave, y se borran 30 días después del turno.

## Probar en la computadora

Copiá `.dev.vars.example` como `.dev.vars` y ejecutá `npm run dev`.
