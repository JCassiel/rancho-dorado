# 🌻 Rancho Bravío

Juego de mesa en español para móvil y escritorio. El tablero de Three.js reúne 40 casillas, 8 zonas de color, 4 transportes, 2 servicios, el Correo de la Feria y el Pregón del Rancho. Los edificios y personajes están modelados con geometría propia. Las fuentes Fredoka y Nunito se sirven localmente desde los paquetes de Fontsource.

## Versión 3.7.0 · Cartas coleccionables, dados persistentes, música original y tablero despejado

- **Eliminada la franja superior `#route`** en celular y escritorio para que el tablero gane espacio.
- **Tarjetas de propiedad coleccionables:** ilustraciones SVG originales distintas por cada uno de los 8 grupos, transportes y servicios ([`postcard.ts`](src/client/ui/postcard.ts)), cuadrícula de rentas completa de 2 columnas + hipoteca **sin scroll vertical en `390×844`**, estado visual (`Tuya`/`De X`/`Disponible`/`Hipotecada`), acciones directas y cierre deslizando hacia abajo (*swipe-down*).
- **Cartas reales de Gaceta / Pregón / Correo y Eventos del Valle:** tarjeta protagonista con icono grande, efecto destacado (`+$`, `−$`, avance, cárcel), texto completo en letra legible y cierre con botón **Continuar** o tocando fuera.
- **Tarjetita de dados persistente:** muestra «`<Nombre> sacó N`» con las dos caras (y `¡Dobles!`) arriba durante todo el recorrido y resolución de la casilla antes de desvanecerse sola.
- **Música procedural 100 % original (sin pistas con copyright):** se amplió la partitura Web Audio original con 3 nuevas voces (`marimba`, `arpa`, `campana`), estado `event` (*Feria del Valle*) y temas diferenciados por mapa y fase (`valsecito_menu`, `son_del_valle`, `cumbia_del_barrio`, `feria_del_valle`, `trato_de_plaza`, `pulso_subasta`, `celda_menor`, `tension_deuda`, `recta_final`, `diana_victoria`, `despedida_suave`). Licencia: código y composición propios del proyecto Rancho Bravío, sin muestras externas.

## Versión 3.6.0 · Dados arriba y cuadros ultra-compactos

- **Dados arriba estilo Monopoly:** se eliminó la barra inferior `.moving-dice-bar`; los dados aparecen brevemente arriba (`.roll-result`) con caída, giro y doble rebote, total compacto y desvanecimiento automático para no tapar el tablero ni tu ficha.
- **Compra compacta:** muestra solo nombre (tocable para abrir la ficha completa con `Hip.` y región), precio, renta, saldo en una línea y los dos botones grandes **Comprar / Subastar**.
- **Otros cuadros compactos en celular:** **Cárcel**, **Deuda/Renta** y **Carta** reducen texto redundante y usan fondo más ligero para mantener visible el tablero.

## Versión 3.5.1 · Tabla final móvil sin scroll horizontal

- La tabla final de estadísticas (`.winner-stats-table`) compacta encabezados y celdas en pantallas `≤440px` (`Pat.`, `Vta.`, `F/O`) para mostrar las 7 columnas incluyendo **Cárcel** sin desplazamiento horizontal en `390×844`.
- Estabilizada la verificación E2E del recibo de compra en `e2e-330.mjs`.

## Versión 3.5.0 · IA con personalidades, eventos y Cempasúchil

- **IA más lista con 4 personalidades** (`Ahorrador`, `Inversionista`, `Constructor`, `Negociador`): bloqueo de monopolios rivales, sinergia de transportes, levantamiento automático de hipotecas y estrategia de cárcel tardía, visibles junto a la etiqueta `IA` en **Vecinos**.
- **3 nuevos eventos del valle:** *Caravana de Viajeros*, *Tormenta de Temporal* y *Tianguis Dominical*.
- **Nuevos cosméticos ganables:** dado **Barro Negro** (30 semillas) y tema 3D **Flor de Cempasúchil** (45 semillas, 8 temas en total).
- **Música dinámica con estado `finale`:** en las últimas rondas de partidas con límite la partitura entra en modo festivo/urgente.
- **Pruebas de balance económico simuladas** (`tests/balance.test.ts`) en ambos mapas y modos `classic`, `quick` y `fiesta`.
- **Pulido visual detectado en v3.4.0:** tabla final compacta en móvil `390×844` (sin recorte de columnas) y toast de racha diaria en escritorio centrado bajo la barra superior.

## Versión 3.4.0 · Banca, Turista y 3D vivo

Edición con estética inspirada en el Turista mexicano y Monopoly clásico sin marcas registradas: **La Banca** visible con desglose de billetes ($1 a $500) y patrimonio siempre a la vista (`Pat. $X`), **selección de personaje con vista 3D giratoria**, código de sala grande con copiar/compartir, **panel de propiedades agrupado por región** con renta actual, hipoteca clara y botón directo **Negociar**, **animaciones rápidas ×2**, **eventos del valle opcionales**, **Temporada de Lluvias** (7 temas visuales de tablero) y **tabla final de estadísticas por jugador** con revancha.

En 3D: bordes con veta de madera, relieve y medallón de icono por casilla, 4 esquinas protagonistas (Salida, Cárcel con `SOLO VISITA` legible, Kiosco/Feria y Ve a la Cárcel), banderita del dueño que baja a media asta al hipotecar, dados 3D con 3 rebotes físicos, billetes volando entre jugadores y banco, estela de pasos, zoom suave de foco, nuevos sonidos de evento y **4 nuevos logros + 3 misiones**.

## Versión 3.2.1 · Propiedades con nombre propio

Los dos mapas muestran nombres completos en el tablero, los letreros 3D del Barrio y las fichas de compra, trueque y subasta.

## Versión 3.2.0 · Trato de palabra

Al crear una sala privada, el anfitrión elige 12, 20 o 30 rondas o una partida sin límite. Las nuevas salas de la interfaz arrancan con 20. En la última ronda gana quien tenga el mayor patrimonio. Las salas guardadas conservan su configuración.

Abre **Trueque** antes de tirar o al terminar tu jugada. Elige dinero, pases y escrituras de zonas sin mejoras. Las hipotecas siguen con la propiedad. Para responder, pulsa **Negociar**, revisa tu saldo y ajusta la oferta. Al aceptar, el servidor vuelve a comprobar bienes y saldos. El logro **Trato de palabra** otorga 110 XP por terminar con una zona completa después de hacer un trueque.

La tarjeta de compra incluye el bono del Barrio y la renta actual. Para servicios muestra el intervalo de tiradas de 2 a 12. El descuento personal de Nina Nimbo depende de quién caiga. La tira superior conserva precio y dueño después de comprar.

Consulta [las decisiones técnicas y los pendientes de 3.2.0](docs/3.2.0.md).

## Versión 3.0.0 · Rancho Bravío

En el Valle del Agave y el Barrio del Comal, la tira de casillas empieza en la ficha activa. Deslízala o usa Tab, las flechas y Enter para consultar cualquier destino. N indica el nivel e Hip. señala una hipoteca. Los precios se expresan en soles ($). La vista de escritorio reserva el lateral para la ruta, los patrimonios, las últimas jugadas y los controles.

Fiesta del Valle comienza con un evento elegido por la semilla y continúa en orden desde ese punto. La renta combina el factor del mercado, el del evento y un 25 % adicional en la zona destacada. Noche de palenque favorece el mercado y Vendimia al amanecer reduce las rentas generales un 10 % y favorece las milpas.

## Versión 2.8.0

Pico Picoso se elige en **Barrio del Comal** y cobra $20 extra al pasar por Plaza del Gallo. Nina Nimbo se elige en **Valle del Agave** y paga 10 % menos de renta, con un mínimo de $1. Ambos aparecen también como fichas procedurales en el tablero.

En **Fiesta del Valle** rotan eventos agrícolas con clima y bonificaciones de renta. Se suman Lluvia de Semillas, Trueque de Faroles y Brisa de la Sierra. Explora la Ribera para encontrar el Arroyo Cantor; en las Cumbres Altas, la niebla o el atardecer pueden revelar luciérnagas. Cada hallazgo da $25 durante la partida, XP la primera vez y queda guardado en la vitrina junto con nuevos logros. El perfil conserva la clave de almacenamiento anterior para mantener los datos existentes.

Capturas locales de la versión 2.7.0 · [Inicio](docs/capturas/2.7/titulo.png) · [Tablero](docs/capturas/2.7/movil.png) · [Paseo](docs/capturas/2.7/camara.png) · [Compra](docs/capturas/2.7/compra.png) · [Escritorio](docs/capturas/2.7/escritorio.png)

## Cómo jugar

Elige un aldeano y un modo en **Jugar ahora**. Selecciona entre uno y cinco rivales de IA y su dificultad, o activa **Pasar el móvil** para jugar con vecinos en el mismo dispositivo. En esa mesa no hay subastas cronometradas. La pantalla indica quién debe tomar el móvil al cambiar de turno o responder a un trueque. El progreso corresponde al primer jugador.

| Modo | Reglas |
| --- | --- |
| Solo contra IA y clásico | Último vecino solvente. El clásico admite también turnos compartidos. |
| Relámpago | Cinco rondas, $800, renta doble y sin subastas. |
| Bonanza | Doce rondas con $2000. La renta aumenta un 10 % de la base por ronda. |
| Rápido | Dos fincas de salida, rentas un 15 % mayores y clasificación por patrimonio a las 20 rondas. |
| Equipos | Cuatro o seis jugadores. Sol y Río suman patrimonios y eximen de renta a sus aliados. |
| Cooperativo | Restaura la Casa del Pueblo con $2500 de fondo común u ocho haciendas en 25 rondas. |
| Fiesta del Valle | Eventos, clima y cambios en las rentas durante 24 rondas. |
| Desafío diario | Semilla por día UTC, 18 rondas y récord de patrimonio. |

Tira los dados, compra fincas y reúne zonas para construir de forma pareja. Toca una casilla o abre **Fincas** para consultar precios, mejorar, vender mejoras e hipotecar. La cámara sigue la ficha. Arrastra para explorar, pellizca para acercarte y gira con dos dedos. **Centrar** muestra el tablero entero y **Seguir** vuelve al personaje. **Paseo** coloca la cámara detrás de la ficha activa. Tócalo de nuevo para salir. En la Valle del Agave cada nivel añade un girasol y produce $10 por vuelta. En **Vecinos** puedes inspeccionar las propiedades y negociar con su dueño. **Diario** conserva los últimos movimientos de dinero.

En partidas locales, cada acción guarda la mesa en el navegador. **Ajustes** pausa el juego y permite salir. **Continuar** recupera también el estado de los dados y los turnos de IA. Solo hay una ranura local. La vitrina guarda trofeos, estadísticas, XP, misiones y dados desbloqueados. Las semillas se ganan comprando, construyendo y ganando partidas. Borrar los datos del sitio elimina este progreso.

Para jugar en red, abre **Sala online**, crea una sala y comparte el código. El Worker y su Durable Object gestionan la partida y la reconexión mediante WebSocket.

## Desarrollo y pruebas

Usa la versión de Node indicada en `.nvmrc`.

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run dev:worker
```

El Worker local sirve `dist` en el puerto 8787. En otra terminal puedes ejecutar las pruebas de integración o abrir Vite con recarga automática.

```bash
npm run test:e2e
npm run test:room
npm run test:deals
npm run test:invite
CHROMIUM_PATH=/usr/bin/chromium npm run test:mobile
npm run test:release
npm run test:grid
npm run dev
```

La prueba móvil usa Playwright Core con un Chromium instalado y una semilla fija de partida rápida. Verifica la cámara de paseo, el acceso a negociación desde Vecinos, compra, mejora, alquiler, pase del móvil, carta, progreso, cosméticos y reanudación. Guarda capturas de 390 × 844 en `test-results/`. Las variables `CAPTURES` y `DPR` permiten cambiar destino y densidad.

## Cloudflare

`wrangler.toml` conserva el Worker, los recursos estáticos y el Durable Object. Cloudflare Workers Builds publica los cambios al fusionar una rama a `main`; no se despliega desde este entorno.

```bash
npm ci
npm run build
```

Después de fusionar, verifica `/api/health` y la etiqueta `app-version` en `https://rancho.cassielrom.com/`. El dominio anterior `juego.cassielrom.com` conserva su redirección (301) a `rancho.cassielrom.com`.

Comprueba que el campo `version` del Worker y la etiqueta `app-version` del HTML coincidan con `src/shared/version.ts`.

## Versión 2.7.1 · Tablero cenital

La cuadrícula ocupa 385 × 385 píxeles en la [captura local de 390 × 844](docs/capturas/2.7.1/tablero.png). Cada casilla incluye su mitad del separador compartido. La banda mide 35 píxeles y el centro 315 × 315.

Con el Worker activo, `npm run test:grid` comprueba las [cajas en coordenadas de mundo](docs/capturas/2.7.1/mallas.json) después de renderizar y mide los [separadores del PNG](docs/capturas/2.7.1/pixeles.json) por separado. La prueba abre el mapa de México en Chromium a escala 1. Usa `E2E_HTTP` para seleccionar el servidor y `CAPTURES` para guardar los resultados.

## Versión 2.7.0 · Rancho Bravío

Los dos mapas comparten una cuadrícula de 11 × 11 con cuarenta casillas cuadradas y un centro de 9 × 9. Centrar muestra todo el tablero. Al tirar los dados, la cámara pasa a Paseo salvo que esté activado el movimiento reducido. Arrastra para girar alrededor del personaje y pellizca para cambiar la distancia.

Brisa vuela papalotes en el valle y Pico baila en el barrio. Gana en Relámpago para obtener Rayo de oro (+125 XP). Construye y cobra renta en la misma partida para obtener Doble oficio (+85 XP). El dado Coral se desbloquea con 15 semillas.

Con el Worker local activo, `npm run test:plaza` verifica la selección en ambos mapas y guarda vistas de Centrar, Seguir y Paseo en `test-results/` a 360, 390 y 1280 px.

## Versión 2.6 · Casillas y recibos

Cada zona tiene un símbolo que se repite junto al precio, en la compra y en las fichas de propiedad. La cámara de seguimiento adapta la distancia al pasar por los costados en móvil. Activa Paseo desde la barra de cámara o desde Ajustes.

Si una compra también da un bono, verás los dos recibos en orden, cada uno con el saldo de ese momento. Pulsa × para avanzar al siguiente. Puedes volver a consultar los movimientos recientes en Diario.

## Versión 2.4 · Barrio del Comal

En el selector de mapa puedes jugar en el valle o elegir el barrio y uno de sus nueve personajes. El anfitrión elige el mapa al crear una sala. Las partidas anteriores siguen usando el valle. Cada tercera adquisición del barrio otorga $75, incluidas subastas y las dos propiedades del reparto rápido. Cada mapa conserva sus propias cartas, nombres y etapas de mejora.

**Hora pico** dura ocho rondas, con $1000 de salida y sin subastas. Desde la quinta ronda se duplican las rentas. Se puede jugar en los dos mapas. En Ajustes se controlan el movimiento reducido y los volúmenes general, de música y de efectos. Pulsa M o toca el altavoz para silenciar o recuperar la mezcla. El perfil guarda los niveles en este navegador.

### Música de la plaza

El tema original en 6/8 parte de la historia de Son y su primera guitarra. El Valle del Agave alterna punteos y rasgueos. El Barrio del Comal acelera el paso y responde con acordeón y piano. Cada tramo de cinco casillas sigue a la ficha activa y cambia el arreglo al siguiente compás. Las ofertas dejan más espacio, la subasta acentúa el pulso y la deuda lleva el tema a la menor. El resultado de la partida determina la despedida.

La partitura se genera en `src/client/score.ts`. El motor de `src/client/audio.ts` sintetiza instrumentos, ambiente y efectos con Web Audio tras la primera interacción. La lluvia y la brisa se regulan con Efectos. Al ocultar la pestaña se suspende el audio.

Con el Worker local activo, `npm run test:barrio` prueba móvil y escritorio, mide las señales de Web Audio y verifica cada apoyo en el recorrido hasta la Taquería, la compra y el bono. Las capturas se guardan en `test-results/`. Usa `E2E_HTTP` para probar otra URL con la misma versión. El evento DOM `rancho:step` indica la casilla y la distancia en píxeles entre el pie de la ficha y el centro proyectado de la cara superior antes de separar ocupantes.
