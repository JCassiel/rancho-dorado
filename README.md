# 🌻 Rancho Dorado

Juego de mesa web móvil multijugador en tiempo real, 100% original, con temática cálida y colorida de granja. Diseñado para jugarse desde el celular en modo vertical (pantallas desde 360px) con amigos mediante un código de invitación corto.

## ✨ Características y mecánicas

- **Multijugador en tiempo real (2 a 6 jugadores)** sincronizado por WebSockets sobre **Cloudflare Workers + Durable Objects** con persistencia de sala y reconexión automática.
- **Tablero original de 28 casillas** en circuito cuadrado con vista 3D/2D intercambiable, zoom y paneo táctil:
  - **6 grupos de color** (*Huerta, Prado, Frutal, Miel, Bosque, Hacienda*).
  - **4 Carretas** (estaciones) y **2 Servicios** (*Molino de Viento* y *Pozo Artesiano*).
  - **Plaza del Sol** (premio de `$200` al pasar o caer), **El Corral**, **¡Al Corral!**, **Pradera Calma** e impuestos (*Diezmo de Cosecha*, *Tributo de Feria*).
  - **Cartas originales**: *Brisa de Suerte* y *Canasta Vecinal* (12 cartas cada una, incluyendo *Pase de Salida Libre*).
- **Motor servidor-autoritativo** (anti-trampa):
  - Tirada de 2 dados con animación, **dobles** para turno extra y **3 dobles seguidos** a *El Corral*.
  - Movimiento animado casilla por casilla con saltos.
  - Compra de propiedades o **subasta rápida** automática (15s con alarma de Durable Object).
  - Renta por grupo completo (`×2`), graneros (`1-4`), **Hacienda** (`nivel 5`), carretas y servicios.
  - Construcción y venta **pareja** de mejoras, hipotecas y deshipotecas.
  - Gestión de deudas, bancarrota con transferencia al acreedor o al banco, y pantalla de ganador.
  - Historial de eventos, chat rápido con reacciones e **instrucciones completas en español (es-MX)** dentro del juego.

## 🚀 Cómo jugar

1. Escribe tu nombre y elige tu personaje (*Zorrito, Vaquita, Pollito, Conejito, Cerdito, Ovejita, Ranita o Abejita*).
2. Toca **Crear Partida Nueva** para obtener un código corto de 5 letras, o **Entrar** con el código que te compartieron.
3. Comparte el enlace (`/?codigo=ABCDE`) con tus amigos. Cuando haya entre 2 y 6 jugadores, el anfitrión toca **Iniciar Partida**.
4. Si recargas la página o pierdes señal, el juego se **reconecta automáticamente** conservando tu dinero, fincas y turno.

## 🏗️ Arquitectura

- `src/shared/` — Tipos, datos del tablero/cartas y motor puro servidor-autoritativo (`engine.ts`).
- `src/worker/` — Cloudflare Worker (`index.ts`) + Durable Object `GameRoom` (`GameRoom.ts`) con WebSocket Hibernation API, almacenamiento persistente y alarmas para cierre de subastas.
- `src/client/` — Interfaz móvil en TypeScript + Vanilla CSS (`style.css`, `ui/lobby.ts`, `ui/board.ts`, `ui/controls.ts`).
- `tests/` — Pruebas unitarias (`Vitest`) y prueba E2E con 2 clientes WebSocket (`e2e-multiplayer.mjs`).

## 🛠️ Desarrollo local

```bash
npm install
npm run test          # Pruebas unitarias del motor
npm run build         # Verificación TypeScript + build de Vite
npm run dev:worker    # Cloudflare Worker + Durable Object en :8787
npm run dev           # Frontend Vite con proxy en :5173
npm run test:e2e      # Prueba multijugador con 2 clientes WebSocket
```

## ☁️ Despliegue en Cloudflare

1. Configura tu `CLOUDFLARE_API_TOKEN` (con permisos de Workers Scripts Edit y DNS Edit para tu zona).
2. En `wrangler.toml`, agrega la ruta de tu dominio personalizado (por ejemplo `juego.cassielrom.com`).
3. Ejecuta:

```bash
npm run deploy
```

## 📝 Notas

Este proyecto no utiliza arte, nombres, textos ni marcas de terceros. Todo el diseño visual, casillas, cartas y lógica son originales.
