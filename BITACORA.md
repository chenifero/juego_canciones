# Bitácora · BarmaGames (La Barmacia)

Registro de todo lo que vamos haciendo, en orden. Lo más nuevo, abajo.

---

## 10/11/2026 · Planificación

**Qué es:** un juego web para que la gente de La Barmacia pida canciones desde el móvil. Las canciones compiten en un ranking en tiempo real, y la primera es la siguiente que suena en el Spotify del bar.

**Lo que decidimos:**
- **No hay tele.** Todo se ve en el móvil de los clientes, y la dueña lo controla desde el suyo. Se entra con un **QR fijo** en un cartel grande.
- **Horario:** de 23:00 a 03:00 aproximadamente. Cada noche es una sesión: la dueña la abre, y al cerrarla se borra todo (alias, ranking, puntos y fotos). Solo se guardan los bloqueos.
- **Registro:** alias y emoji, sin cuenta.
- **Límites:** 1 canción activa por persona, 15 minutos de espera desde que suena la tuya, máximo 3 por hora, la misma canción no se repite en 2 horas y nada de más de 7 minutos.
- **Ronda = la canción que suena:**
  - Mientras suena, el ranking está abierto.
  - En los **últimos ~60 s** hay **duelo #1 VS #2** con puntos dobles.
  - **~20 s antes del final** se cierran las votaciones y la #1 entra en la cola de Spotify.
  - La **perdedora del duelo conserva el 50 %** de sus puntos (configurable).
- **Para subir canciones:**
  - Pedir una canción le da 10 puntos de salida.
  - 1 voto gratis por ronda.
  - Minijuegos, con 3 partidas por ronda y puntos según dificultad y rendimiento.
  - **Equipos** que apoyan canciones.
  - **Duelo cara a cara** en directo.
  - **Consumición = dosis:** la dueña genera un QR de un solo uso y el cliente lo escanea.
  - **Eventos de la dueña:** happy hour y rondas temáticas.
- **Minijuegos solo visuales o táctiles**, porque en el bar la música está muy alta.
- **Foto en el VS:** quien pide sube un selfie como cara de su canción, y quienes la apoyan salen como burbujas. La dueña puede quitar fotos con un toque.
- **Descartado:** fichas y pujas.
- **Spotify:**
  - Suena desde el móvil de la dueña, conectado por bluetooth a un altavoz.
  - Las pruebas se hacen con la cuenta de Sergio.
  - El ranking vive en nuestra app, porque Spotify no deja reordenar su cola: solo le mandamos la ganadora.
- **Tecnología:** React, Vite, TypeScript, Tailwind y Motion en el frontend; Node y Socket.IO en el servidor. Se publicará en Fly.io.

---

## 10/11/2026 · Arranque del proyecto

- **Logo** (`logos/barmagames.png`). El juego se llama **BarmaGames**. Saqué versiones para fondo oscuro, con el negro pasado a blanco y el cian conservado:
  - `web/public/brand/logo-full.png`, `logo-mark.png` (solo el matraz).
  - Iconos: `icon-512.png`, `icon-192.png`, `apple-touch-icon.png` y `favicon.png`.
- **Paleta:** fondo casi negro, blanco y el **cian del logo** (#19C3FF), con **verde farmacia** (#3DFF8F) y **rosa** (#FF3D8B) para el equipo rival del duelo.
- **Repositorio git** iniciado en `main`.
- **`.env.example`** con las variables, y **`.env`** (no se sube a git), donde Sergio pega sus claves de Spotify.

## 10/11/2026 · Servidor y motor del juego

**Estructura:** un monorepo con npm workspaces.
- `server/`: Node 24, que ejecuta TypeScript directamente, sin paso de compilación.
- `web/`: React 19, Vite 8 y Tailwind 4.
- `shared/types.ts`: los tipos que comparten servidor y web.

**Archivos del servidor:**
- `server/src/engine.ts`, el **motor del juego**:
  - Ronda = la canción que suena. Fases: `idle`, `open`, `duel` y `locked`.
  - **Duelo:** en el último minuto, la #1 contra la #2. Solo suman esas dos, con puntos ×2, y el resto del ranking queda congelado.
  - **Cierre** 20 s antes del final: gana la que más puntos tenga del duelo y la perdedora se queda con el 50 %. Si Spotify rechaza la canción, el cierre se deshace (la perdedora recupera sus puntos) y se reintenta.
  - **Límites:** 1 canción activa, 15 min de espera desde que suena la tuya, 3 por hora, sin repetir la misma en 2 h, máximo 7 min de duración y filtro opcional de explícitas.
  - **Equipos:** apoyar una canción te mete en su equipo y gasta tu voto gratis (+1 por ronda). Quien pide una canción no puede cambiarse de equipo.
  - **Energía:** 3 partidas por ronda, que se recargan con cada canción.
  - **Minijuegos validados en el servidor**, para frenar trampas: `tap` (machaca el botón, hasta +3), `reflex` (reflejos, hasta +3) y `stopwatch` (para el crono en 10,00, hasta +10).
  - **Dosis de la barra:** un código de un solo uso que caduca en 90 s y vale 15 puntos (configurable).
  - **Canciones en espera:** +1 punto por ronda esperando, y caducan si pasan 8 rondas sin ganar.
  - **Happy hour:** todo vale ×2.
  - **Cerrar la noche** borra todo menos los bloqueos y la configuración.
- `server/src/music/spotify.ts`: login OAuth de Spotify (la dueña lo conecta desde su panel), renovación automática del token, consulta de lo que suena, búsqueda, cola y saltar canción. Respeta los límites de peticiones de Spotify y avisa si no hay ningún dispositivo activo.
- `server/src/music/mock.ts`: **simulador** con 40 canciones de bar de unos 75–110 s y carátulas generadas. Sirve para desarrollar sin Spotify.
- `server/src/index.ts`:
  - Express y Socket.IO.
  - Un bucle que consulta el reproductor cada 2,5 s, y cada 1 s cuando se acerca el cierre.
  - Envía el estado público, el estado de cada jugador y el del panel.
  - Rutas `/auth/login` y `/callback` para Spotify.
  - En producción sirve también la web.
- **Persistencia:** el estado se guarda en `data/state.json` y los tokens de Spotify en `data/spotify.json`. Si el servidor se reinicia a mitad de noche, no se pierde nada. *Cambio sobre el plan:* usamos JSON en lugar de SQLite, porque los datos duran una sola noche.
- **Prueba de humo** (`npm test`): arranca el simulador y juega una ronda completa con tres jugadores y la dueña. **51 de 51 comprobaciones OK.**

## 10/11/2026 · La web (móvil del cliente, panel de la dueña y cartel)

**Estilo:**
- Fondo casi negro con la carátula que suena muy desenfocada detrás, y grano sutil.
- Tipografías Unbounded (títulos) y Manrope (texto), cargadas desde el propio proyecto: no dependen de Google, que la wifi del bar puede ir mal.
- **Cruz LED de farmacia animada** (`LedCross`), que se enciende en ondas desde el centro. Sale en las pantallas de carga, en "cerrado", en el panel y en el cartel.

**Móvil del cliente** (`web/src/client/`):
- **Entrada:** logo flotando, alias y emoji, sin registro.
- **Bar cerrado:** pantalla propia mientras la dueña no abra la barra.
- **Pantalla principal:**
  - Tarjeta de "Sonando ahora" con ecualizador, barra de progreso fluida y un **anillo de cuenta atrás hasta el cierre** que pasa de verde a cian, ámbar y rojo.
  - **Ranking animado:** las canciones suben y bajan con animación, los puntos ruedan y salta un "+N" al sumar. Las burbujas son los emojis del equipo, y aparecen las etiquetas TUYA y TU EQUIPO.
  - **Botón principal** que cambia según tu situación: "Pedir canción", "Tu canción va #2", "Pide en 12:03" o "¡La tuya va después!".
- **Buscar y pedir:** hoja inferior que se cierra arrastrando, con búsqueda mientras escribes. Si la canción ya estaba pedida, te une a su equipo.
- **Ficha de canción:** carátula grande, puntos, equipo, y botones para apoyar o jugar.
- **Duelo VS a pantalla completa:**
  - Las carátulas entran desde los lados y el "VS" cae de golpe con el contador.
  - **La frontera diagonal entre el cian y el rosa se mueve según quién va ganando**, como un tira y afloja.
  - En los 10 últimos segundos, el contador tiembla.
  - Se puede minimizar a una **barra de duelo** fija arriba.
- **Celebración de la ganadora:** confeti, carátula y quién la pidió, y aviso de que la perdedora se queda con sus puntos para la revancha.
- **Minijuegos** (pantalla completa con cuenta atrás 3-2-1 sincronizada con el servidor):
  - **Machaca el botón:** botón gigante con ondas en cada toque y niveles.
  - **Reflejos:** 5 rondas; tocar antes de tiempo penaliza.
  - **Crono a ciegas:** el reloj se emborrona a los 3 s.
- **Dosis:** al escanear el QR de la dueña se abre `/?dosis=CÓDIGO` y eliges a qué canción se la das.
- Vibración en los momentos clave (en Android; iPhone no vibra desde la web).

**Panel de la dueña** (`/admin`):
- Entrada con PIN mediante un teclado numérico.
- Abrir la barra y cerrar la noche (con doble toque para confirmar).
- **Dar dosis:** un QR enorme que caduca en 90 s y se cierra solo al canjearse.
- **Happy hour** con un toque.
- Estado de Spotify, botón para conectar la cuenta, saltar canción y avisos de error.
- Ranking con botón para quitar canciones, lista de gente con botón para bloquear, ajustes con deslizadores y lo que ha sonado.

**Cartel** (`/cartel`): un A3 listo para imprimir, con el logo, "¡TÚ PONES LA MÚSICA!", un QR grande con la cruz LED en el centro, los 3 pasos y el aviso de la dosis.

**Comprobado con capturas automáticas en tamaño móvil:**
- Recorrido completo: entrada, pantalla principal, búsqueda, ficha, minijuego, resultado, duelo, barra de duelo, ganadora, votaciones cerradas, panel, QR de la dosis y cartel (también exportado a PDF A3).
- Corregido a raíz de las capturas: unos recuadros oscuros detrás de los contadores (los causaba el desenfoque de fondo combinado con el brillo), el cartel que se salía del A3 y el botón de apoyar que salía desactivado sin explicar por qué.

**Rendimiento:** el panel y el cartel se cargan aparte. El cliente descarga unos 146 KB comprimidos.

## 10/11/2026 · Preparado para Fly.io

- `Dockerfile` en dos fases con Node 24 Alpine: se compila la web y la imagen final solo lleva el servidor y la web compilada.
- `fly.toml`:
  - App `barmagames`, región Madrid (`mad`).
  - **Máquina siempre encendida** (`auto_stop_machines = "off"`), porque el bucle de Spotify no puede dormirse.
  - Volumen `/data` para el estado.
  - Las claves van como `fly secrets`.
- **Sin probar todavía:** en este PC no hay Docker ni la herramienta de línea de comandos de Fly (`flyctl`). Los pasos están en el README.
- `README.md` con cómo arrancar, conectar Spotify y publicar.

### Siguiente paso
1. Sergio pega sus claves de Spotify en `.env` y cambia `ADMIN_PIN`.
2. `npm run dev`, abrir `http://127.0.0.1:5173/admin`, **Conectar Spotify**, poner música en el móvil y probar el ciclo real: búsqueda, duelo y que la ganadora entre en la cola a su hora.
3. Después: fotos en el VS, más minijuegos (carátula pixelada, memoria, círculos al ritmo, trivia) y publicar en Fly.

## 10/11/2026 · Spotify real conectado

- Sergio pegó sus claves en `.env` y cambió el PIN.
- **Conexión:** con un acceso de administración sacado del PIN (sin mostrarlo) se abrió `/auth/login` en el navegador. Sergio aceptó y Spotify quedó conectado con la cuenta **Sergio Sbk**.
- **Comprobado:** el servidor ve lo que suena (*Fucked Up* de AVAION, con su progreso y si está en pausa) y abre la ronda. La búsqueda trae canciones reales.
- **Fallo encontrado y arreglado:** la búsqueda daba `403 Insufficient client scope`. La causa era el parámetro `market=from_token`, que exige un permiso extra (`user-read-private`). Ahora se usa un país fijo, **`SPOTIFY_MARKET`** (por defecto `ES`), que además filtra las canciones que no están disponibles en España.
- **Otro problema:** había **dos copias arrancadas a la vez**, `npm run dev` y `npm run dev:mock`. Al reiniciarse, el simulador se quedó con el puerto 3000, y las dos compartían `data/state.json`. Paré la del simulador. Ahora el servidor avisa claramente si el puerto ya está ocupado.
- **Aviso:** el `hydrogen dev` de deportes_tiempo_libre también escucha en el puerto 3000, pero solo en `[::1]`. No choca porque usamos `127.0.0.1`; con `localhost` sí podría liarse.
- **Pendiente de probar con música sonando:** que la ganadora entre en la cola de Spotify a su hora.

## 10/11/2026 · Hosting gratis para probar (investigación)

Lo que necesitamos: un proceso **siempre encendido** (el bucle que vigila Spotify), WebSockets, HTTPS y, si se puede, que se guarde `data/` (los tokens de Spotify).

| Opción | Gratis | ¿Se duerme? | Disco | Comentario |
|---|---|---|---|---|
| **PC de Sergio + Cloudflare Quick Tunnel** | Sí, sin cuenta | No (mientras el PC esté encendido) | El del PC | Sin tocar código. La URL `*.trycloudflare.com` cambia en cada arranque. Máximo 200 peticiones simultáneas. Pensado para pruebas. |
| **Northflank Sandbox** | Sí | **No**: 2 servicios siempre encendidos | Por confirmar | La mejor opción gratis en la nube, con Docker. |
| Render Free | Sí | Sí, tras 15 min sin tráfico | **Se borra** al reiniciar | Habría que reconectar Spotify cada vez. |
| Koyeb Free | Sí (1 instancia, 0,1 vCPU) | Sí, tras 1 h, y no se puede desactivar | — | Comprado por Mistral en 2026. |
| Railway | Prueba de 5 $ una sola vez | — | — | El plan de pago empieza en 5 $ al mes. |
| Oracle Always Free | Sí (VM ARM, reducida en agosto de 2026) | Recupera las máquinas poco usadas | Sí | Pide tarjeta y montar un servidor; nuestra app consume tan poco que corre riesgo de que se la quiten. |
| Fly.io (destino final) | No (solo prueba) | Configurable | Volumen | Unos 2,19 $ al mes por la máquina pequeña, más el volumen. |

**Recomendación:**
1. **Para la primera prueba en el bar:** el PC de Sergio con un Cloudflare Quick Tunnel. Coste cero y nada que cambiar.
2. **Para tenerlo en la nube gratis unas semanas:** Northflank Sandbox, con un subdominio tipo `barma.iamsergio.dev`. Los DNS del dominio están en Vercel, así que bastaría un CNAME.
3. **Cuando vaya bien:** Fly.

Para que funcione en sitios donde el disco se borra, convendría permitir que el token de Spotify se lea también de una variable de entorno.

## 10/11/2026 · Rediseño visual: «La tragaperras del bar»

**Por qué:** a Sergio no le gustaba la primera interfaz. Le sobraba texto, todo eran cajas iguales, parecía una app genérica y no se veía qué hacer. Pidió algo **más visual y conciso**, que al entrar se sepa qué hacer **solo con mirarlo**, y que se usaran las skills de diseño (Impeccable y taste-skill).

**Método (Impeccable v4.8.2, actualizada en esta sesión):**
1. **PRODUCT.md** (`web/PRODUCT.md`), confirmado con Sergio:
   - La primera acción es **pedir canción**.
   - Se conservan el logo y sus colores, la jerga de farmacia y el duelo VS con la frontera móvil.
   - La cruz LED de farmacia deja de ser obligatoria.
2. **Tirada de dirección** (semilla `ca958849`) y página de decisión con alternativas: máquina de discos, panel de estación, cartel Crouwel… **Sergio eligió «La tragaperras del bar».**
3. **Contrato de dirección** en `web/.impeccable/surfaces/src-client-home-tsx.md`.
4. **Construcción directa en código:** en este PC no hay generador de imágenes, así que no hubo bocetos previos.
5. **Revisión:** dos rondas de capturas, el detector de Impeccable (que acabó sin hallazgos) y un revisor final independiente.

**El mundo visual:**
- **Mueble y luces:** mueble negro, **cristal cian retroiluminado** con letra negra impresa, **bombillas ámbar**, **contadores LED de 7 segmentos** (fuente DSEG7, con los segmentos apagados visibles detrás) y **pulsadores** con recorrido al pulsarlos. El **rosa** es solo para el rival del duelo.
- **Tipografías:** Bungee para los rótulos y Archivo (variable en anchura) para el texto. Se eliminaron Unbounded y Manrope.
- **Iconos:** Phosphor. Se acabaron los emojis usados como iconos; los emojis quedan solo como avatar elegido por cada cliente.

**Lo que cambia en la pantalla:**
- **Arriba:** marquesina de bombillas, el logo y tu alias.
- **Ventana SUENA:**
  - Cristal cian con la carátula y un **LED con la cuenta atrás al cierre**.
  - Una sola línea con la regla: «La primera suena después».
  - En el duelo, el cristal se parte en cian y rosa.
- **Ranking como escalera de premios:**
  - El nº 1 va en cristal encendido y cada peldaño lleva sus puntos en LED.
  - Un **pulsador «+1» a la vista** en cada canción: votar ya no exige abrir nada.
  - Tu canción va **rodeada a rotulador**.
  - El peldaño **destella en ámbar** cuando suma puntos.
- **Panel de pulsadores abajo:**
  - **«PIDE TU CANCIÓN»** grande, que **respira luz** mientras no hayas pedido.
  - **JUGAR** en ámbar, con tus créditos como bombillas.
  - Cuando ya has pedido, el pulsador grande dice en qué puesto va tu canción, o cuánto falta para que puedas pedir otra.
- **Resto de pantallas:**
  - **Juegos bonus:** dificultad en bombillas, puntos en LED y cuenta atrás LED.
  - Al ganar: **«¡Premio!»** con fichas cayendo y el sello «Suena después».
  - **Bar cerrado:** la máquina apagada con el sello «Cerrado».
  - **Cajones** (pedir, ficha, juegos, dosis) con un filo cian y botón de cerrar.
- **Textos:** recortados a lo mínimo, sin guiones largos.
- **Corregido tras las capturas:** el ordinal «º» en Bungee se leía como una «Q». Ahora se usan «La primera» y «Puesto 2».

**Fuera de este rediseño:** el panel de la dueña (`/admin`) y el cartel (`/cartel`) mantienen de momento el estilo anterior. Usan los nuevos colores base, pero no se han rediseñado.

### Revisión final del rediseño
- **Primera revisión** del revisor independiente de Impeccable: **«fix»**. Validó el mundo (LED, bombillas, sellos, rotulador, el VS), pero pidió 8 arreglos:
  1. La escalera todavía parecía una lista de tarjetas sueltas.
  2. Los +1 eran tan cian como PIDE.
  3. PIDE medía 88 px en vez de 96.
  4. Los juegos eran tarjetas de icono más texto.
  5. El duelo aparecía dos veces.
  6. La celebración dejaba ver el fondo.
  7. Tu canción quedaba tapada por el panel, y había dos animaciones a la vez.
  8. La elección de dirección no estaba guardada.
- **Arreglado en un solo lote:**
  - La escalera es **una sola columna de cristal**: peldaños separados por filetes, **una bombilla por peldaño** (destella al sumar), el nº 1 encendido y el resto en «cristal apagado».
  - Los +1 son **teclas oscuras con luz ámbar**.
  - PIDE y JUGAR miden **100 px**.
  - Los juegos son **tres pulsadores cuadrados** (icono, nombre, récord en LED y dificultad en bombillas).
  - Con el duelo minimizado, la ventana SUENA ya no lo repite.
  - La celebración tiene **fondo opaco**.
  - Al pedir, **tu canción se desplaza a la vista**.
  - La elección queda guardada en `web/.impeccable/answer.txt` con las palabras de Sergio.
  - Extra: el cristal lleva un **filete serigrafiado** en el borde.
- **Segunda revisión:** los **8 arreglos resueltos**. Detectó una regresión, los títulos cortados en los peldaños, que se arregló dejando el título en dos líneas. La comprobé yo con una captura; el revisor no la volvió a revisar.
- El **detector** de Impeccable terminó sin hallazgos.
- **DESIGN.md:** lo está generando el documentador de Impeccable a partir del código construido.

### DESIGN.md y cierre del rediseño
- El documentador de Impeccable escribió **`web/DESIGN.md`**, en español, y el archivo de tokens **`web/.impeccable/design.json`**. Recoge:
  - **Paleta:** cian `#19c3ff` (cristal), ámbar `#ffc23d` (luz, premios y créditos), rosa `#ff3d8b` (solo para el rival) y tinta `#0b0c0e`.
  - **Tipografías:** Bungee, Archivo y DSEG7.
  - **Radios:** 3, 4, 6 y 14 px, y redondo.
  - **Reglas con nombre:** Rival Rosa, Tinta, Contador, Un Solo Rótulo y Luz Propia.
- **Arreglado tras su informe:** las bombillas encendidas salían **cuadradas** (a `bulb-on` le faltaba el redondeo), y había una condición muerta en NowPlaying.
- **Pendiente de limpieza (no bloquea):**
  - El detector, ahora que existe DESIGN.md, avisa de 66 tamaños de letra y 9 colores escritos a mano que no están en la escala formal. Toca pasarlos a tokens.
  - También los degradados con colores sueltos en `index.css` y el botón de TapGame, que no usa `pulsador`.
  - Queda código heredado que solo usan el panel y el cartel: CountdownRing, AnimatedNumber, LedCross, Backdrop y las clases `text-glow-*`.
- **Pendiente de rediseño:** el panel de la dueña (`/admin`) y el cartel (`/cartel`).
- **Comprobado:** `npm test` (51 de 51) y los tipos, en verde.

## 10/11/2026 · Rediseño del panel de la dueña: «Mando a distancia»

- **IP del PC de Sergio** en la red de casa: **192.168.0.12** (Ethernet). Desde el móvil, con la misma wifi: juego en `http://192.168.0.12:5173` y panel en `http://192.168.0.12:5173/admin`.
- **Método (Impeccable):** el mundo visual ya estaba fijado, así que solo se decidió la estructura. La tirada (semilla `seed:7c618c4ed3390774`) repartió tres opciones: Mando a distancia, Feed de avisos y La vista del cliente con mando. **Sergio eligió «Mando a distancia».** El contrato está en `web/.impeccable/surfaces/src-admin-adminapp-tsx.md`.
- **El panel nuevo** (`web/src/admin/AdminApp.tsx`):
  - **PIN:** teclado de pulsadores; las cifras escritas se encienden como bombillas en una ventanilla LED.
  - **Arriba:** la tira SUENA, con un piloto de Spotify (bombilla ámbar si va bien, rosa si hay problema), la carátula, quién va después y la cuenta atrás LED. Si Spotify falla, sale un aviso rosa con botón de conectar.
  - **Botonera:**
    - **DOSIS** en el centro: el único pulsador de cristal cian, que respira luz con la barra abierta y lleva sus puntos en LED.
    - **HAPPY** a la izquierda, ámbar cuando está activa.
    - **SALTAR** a la derecha, que pide un doble toque.
  - **Debajo:** tres teclas de cajón (RANKING y GENTE con su contador LED, y AJUSTES) y la tecla de **NOCHE**. Cerrar pide confirmación y se pone rosa con «Se borra todo. ¿Cerrar?». Abrir es un cristal cian que respira.
  - **Cajones:**
    - **Ranking:** la canción que va después estampada, cada peldaño con su botón de quitar, y lo que ha sonado.
    - **Gente:** quién está conectado (con bombilla), bloquear y desbloquear a todos.
    - **Ajustes:** cuenta de Spotify y el botón para conectar o cambiarla, los deslizadores con su valor en LED, el filtro de explícitas y el botón para imprimir el cartel.
  - **QR de la dosis:** sobre metal, con los puntos y los segundos que le quedan en LED, y el sello «¡Canjeada!» o «Caducada».
- **Corregido tras las capturas:** «ENTRAR» no cabía en su tecla (ahora es una flecha), y el QR de la dosis no aplicaba el ×2 de la happy hour.
- **Primera revisión independiente:** **«fix»**, con 8 arreglos:
  1. La botonera estaba arriba y no al alcance del pulgar.
  2. La semilla estaba mal referenciada en el contrato.
  3. Los ajustes usaban deslizadores del navegador.
  4. El LED se quedaba en 0:00 con la siguiente canción ya en cola.
  5. Los dos LED de la dosis no decían qué eran.
  6. Faltaba el «(%)».
  7. El piloto de Spotify se confundía con las bombillas.
  8. Las teclas de cajón estaban desalineadas.
- **Arreglado en un solo lote:**
  - **Botonera anclada abajo**, con la tira SUENA arriba y el hueco en medio.
  - Ajustes con **pulsadores −/+ y el valor en LED**.
  - El LED pasa a mostrar el tiempo que le queda a la canción una vez cerrada la votación.
  - La dosis marca «PTS» y el tiempo en m:ss con un icono de reloj.
  - Logo de Spotify sobre el piloto.
  - Teclas de cajón alineadas.
  - Extras: el sello rosa «Cerrado» en la tira y la marquesina de bombillas corriendo durante la happy hour.
- **Segunda revisión:** 7 de 8 resueltos. El del LED estaba bien en el código pero sin captura que lo demostrara. Forcé ese estado en el simulador: la tira muestra «Después: Amiga mía» y el LED cuenta 1:44 (`web/.impeccable/review/admin/a9-locked.png`). Esto lo comprobé yo; el revisor no volvió a mirarlo.
- `DESIGN.md` amplía la sección de componentes con el mando de la dueña y el ajuste −/+.
- `npm test`: 51 de 51.

---

## 10/11/2026 · Cierre del día

**A Sergio le gusta cómo ha quedado la interfaz** (el cliente como «tragaperras del bar» y el panel como «mando a distancia»). Se para aquí y se sigue mañana.

**Estado al cerrar:**
- **Juego completo** con Spotify real conectado (cuenta de Sergio, catálogo `ES`). El servidor tiene el motor del juego, el bucle que vigila Spotify, las dosis y los bloqueos. `npm test` pasa 51 de 51.
- **Interfaz del cliente y panel de la dueña** rediseñados con Impeccable y revisados. Contexto de diseño en `web/PRODUCT.md`, `web/DESIGN.md` y `web/.impeccable/`.
- **Cómo arrancarlo:**
  - `npm run dev` levanta el servidor en `:3000` y la web en `:5173`. `npm run dev:mock` usa el simulador. **No arrancar los dos a la vez.**
  - En el móvil (misma wifi): `http://192.168.0.12:5173` (juego) y `/admin` (panel).
- **Git:** repositorio local en `main`, todavía **sin ningún commit**. Sergio no ha pedido hacerlo.
- **Impeccable** está actualizado a v4.8.2. La actualización dejó hooks en `~/.claude/settings.json` y las carpetas `.gemini/` y `.codex/` en el proyecto.

**Para mañana (por orden):**
1. **Probar la cola con música sonando:** que la ganadora entre sola en la cola de Spotify unos 20 s antes del final.
2. **Túnel de Cloudflare** (opción 1 de hosting gratis) para probarlo en el bar. Hay que instalar `cloudflared` con winget. Ojo: la URL `trycloudflare` cambia en cada arranque, así que el QR del cartel tendría que generarse en el momento.
3. **Rediseñar el cartel** (`/cartel`) con el estilo de la tragaperras.
4. **Limpieza técnica:**
   - Pasar a tokens los tamaños de letra y colores escritos a mano (avisos del detector frente a DESIGN.md).
   - Borrar los componentes antiguos que ya no usa nadie (CountdownRing, AnimatedNumber, LedCross, Backdrop).
   - Hacer que el botón de TapGame use `pulsador`.
5. **Funciones pendientes:**
   - Fotos (selfie) en el VS.
   - Más minijuegos: carátula pixelada, memoria, círculos al ritmo y trivia.
   - Más adelante, publicar en Northflank o Fly.

---

## 11/11/2026 · Minijuegos un pelín más difíciles

A Sergio le gusta cómo se ven los juegos, pero los quería **un poco más difíciles sin cambiar la mecánica**. Solo se han tocado los umbrales y los tiempos (servidor y web, para que las bombillas cuadren con los puntos):

| Juego | Antes | Ahora |
|---|---|---|
| **Machaca el botón** (toques en 10 s para 1/2/3 pts) | 25 / 60 / 95 | **35 / 70 / 105** |
| **Reflejos** (media en ms para 3/2/1 pts) | 260 / 330 / 450 | **240 / 300 / 400** |
| Reflejos: espera antes de «¡Ya!» | 0,9–2,6 s | **1–3,5 s** (más difícil de adivinar) |
| Reflejos: castigo por salida en falso | 1000 ms | **1200 ms** |
| **Crono a ciegas** (error en ms para 10/7/5/3/1 pts) | 30 / 80 / 150 / 300 / 600 | **20 / 60 / 120 / 250 / 500** |
| Crono: el reloj se ve hasta | 3 s | **2 s** |
| Crono: «¡Clavado!» | ≤ 30 ms | **≤ 20 ms** |

- La partida de Reflejos dura ahora 24 s en el servidor (antes 20), porque las esperas son más largas.
- La prueba de humo usa 110 toques para los 3 puntos. `npm test`: todo OK. Tipos en verde.

## 11/11/2026 · Arreglo: el buscador se escapaba al abrir «Pide tu receta» en el móvil

- **Fallo (visto por Sergio en el móvil):** al pulsar para pedir canción, el cajón se subía, la pantalla bajaba y había que hacer scroll para encontrar la barra de búsqueda.
- **Causas:**
  1. El buscador tenía `autoFocus` y cogía el foco mientras el cajón aún entraba desde abajo. Como el buscador seguía fuera de la pantalla, el navegador desplazaba la página para enseñarlo.
  2. El cajón medía `92dvh`, que no encoge con el teclado (en iOS el teclado no redimensiona la página), así que el teclado lo tapaba y el navegador volvía a desplazar la página.
- **Arreglo:**
  - **`Sheet.tsx`:** los cajones se pegan al hueco visible de verdad (`visualViewport`: altura y desplazamiento) y bloquean el scroll del fondo mientras están abiertos. Con el teclado fuera, el cajón cabe justo encima y el buscador queda arriba, a la vista. Vale para todos los cajones, también los del panel.
  - **`SearchSheet.tsx`:** el foco se da con `focus({ preventScroll: true })` en vez de `autoFocus`.
- Tipos y build en verde. **Falta probarlo en el móvil de Sergio**: el teclado real no se puede simular desde el PC.

## 11/11/2026 · Cerrar la noche saca de verdad a la gente

- **Fallo (visto por Sergio):** al cerrar la noche y volver a abrirla enseguida, el móvil seguía mostrando el usuario de antes. El servidor ya lo había borrado, pero el móvil, que seguía conectado, lo conservaba en memoria. Ese usuario no podía hacer nada: cualquier acción fallaba con «sesión caducada».
- **Arreglo (`server/src/index.ts`, `admin:night`):** al cerrar, cada móvil conectado suelta su usuario, sale de su sala y recibe `session:expired`. El móvil borra su token y, al reabrir, pide alias nuevo. Los que tenían la pantalla apagada ya funcionaban bien: al reconectar, su token no existe y también se les pide alias.
- Lo mismo al bloquear a alguien: ahora también sale de su sala.
- **Prueba de humo ampliada:** al cerrar, cada móvil pierde su usuario; tras reabrir, Ana no puede jugar sin alias y vuelve a entrar con el mismo nombre. Todo OK.

---

## 11/11/2026 · Decisiones de Sergio y plan

- **La cola de Spotify funciona** con música sonando (lo ha comprobado Sergio).
- **Hosting:** se monta **directamente en Fly**; se descarta el túnel de Cloudflare.
- **El repositorio ya está en GitHub** (`chenifero/juego_canciones`), subido por Sergio. Primer commit: `6f30d9a`.
- **Orden:**
  1. Funciones nuevas (selfie en el VS y más minijuegos).
  2. Limpieza técnica.
  3. Desplegar en Fly.

## 11/11/2026 · Selfie en el VS y cuatro minijuegos nuevos

### Selfie
- Es **opcional**. En la entrada, la cara que hay junto al nombre se toca para abrir la cámara frontal. Después se puede poner, cambiar o quitar desde el chip del alias («Tu cara»). En tu propia canción aparece el botón «Pon tu cara en el VS».
- El móvil recorta la foto al cuadrado del centro y la deja en **320×320 JPEG** (unos 25 KB). El servidor solo acepta un JPEG de verdad (con la cabecera correcta) de menos de 120 KB, como mucho una foto cada 3 s.
- Se guarda en `data/fotos/<usuario>.jpg` y se sirve en `/api/fotos/...?v=N`.
- **Se borran todas al cerrar la noche.** Al bloquear a alguien también se borra la suya. La dueña puede quitar cualquier foto desde el cajón **Gente**.
- **Dónde sale:**
  - En el **VS**: la cara de quien pidió la canción crece a 68 px.
  - En las burbujas del equipo, en el peldaño del ranking, en SUENA, en la ganadora y en el panel.
  - Sin foto, sale el emoji de siempre (componente `Avatar`).

### Minijuegos (ahora son 7)

| Juego | Cómo se juega | Puntos (máx.) |
|---|---|---|
| **Memoria** | 12 cartas (6 parejas de botica y barra) en 40 s | ≤18 s: 4 · ≤25 s: 3 · ≤32 s: 2 · terminada: 1 |
| **Al ritmo** | 18 círculos; tocarlos cuando el aro ámbar encaja. El ritmo se ve en las bombillas | Clavado 3 / bien 2 / justo 1 por círculo; de 54: ≥46: 5 … ≥14: 1 |
| **Carátula** | 3 carátulas que empiezan pixeladas y se aclaran en 7 s; 4 opciones | 2 si aciertas antes de 3 s, 1 si después (máx. 6) |
| **Trivia** | 5 preguntas («¿Quién canta…?» y «¿Cuál es de…?»); 8 s cada una | 1 por acierto (máx. 5) |

- **Carátula y Trivia sin trampas:**
  - Las preguntas las monta el servidor (`server/src/quiz.ts`) y la respuesta buena nunca llega al móvil.
  - Cada respuesta se manda con `game:answer` y el servidor dice cuál era la buena para enseñarla.
  - Los puntos los cuenta él, sin fiarse de lo que mande el móvil.
- **De dónde salen las canciones de las preguntas:**
  - Primero las de esta noche: ranking, cola y lo que ha sonado.
  - Luego lo que se ha buscado.
  - Si aún hay poco, el servidor hace 12 búsquedas de reserva (Hombres G, Estopa, Mecano…) una vez por hora.
  - En el simulador se usa todo su catálogo.
- **Selector:** rejilla de 3 columnas con los 6 juegos y el **Crono a ciegas** a todo lo ancho, como el premio gordo de la máquina.
- **La pantalla de juego** se limita a la columna de la máquina (`max-w-lg`), también en escritorio.
- **Comprobado en el navegador con el simulador:**
  - Memoria (hasta que se acaba el tiempo).
  - Al ritmo.
  - Carátula: acierto rápido → +2.
  - Trivia.
  - El VS con selfies.
  - Corregido de paso: los rótulos «Fuera/¡Clavado!» de Al ritmo ahora se desvanecen solos, y la cara del VS ya no roza los puntos.
- **Prueba de humo ampliada** (79 comprobaciones), todo OK:
  - Que la respuesta buena no viaja al móvil.
  - Que no se puede contestar en la cuenta atrás ni de más.
  - Que sin aciertos no suma aunque el móvil mande 99.
  - Que se rechaza la memoria terminada en 1 s.
  - Selfie: rechazo de no-JPEG, la foto se ve, sale en el ranking, la dueña la quita y se borra al cerrar.
- **Revisión final de Impeccable** (revisor independiente, solo código): **«fix»**, con 8 arreglos. Están todos aplicados:
  1. El metrónomo de Al ritmo marcaba a contratiempo. Ahora el paso cae en el golpe.
  2. Con movimiento reducido, las bombillas del metrónomo destellan juntas en vez de correr.
  3. La ronda de Carátula y Trivia va en LED (Regla del Contador).
  4. Al revelar, la buena va en **ámbar** y no en cian: cian y rosa juntos son el VS (Regla del Rosa Rival). Además, DESIGN.md añade «fallo en un minijuego» a los usos del rosa como alarma.
  5. El dorso de la memoria lleva la cruz de la botica, no la pastilla (que es uno de los símbolos).
  6. El LED del tiempo late en rosa en la recta final.
  7. La pregunta de la trivia va en bisel con cristal dentro.
  8. Accesibilidad: cada carta dice su símbolo y el canvas lleva `role="img"`.
- **Capturas a 390×844** (Chrome sin ventana manejado por DevTools, porque la extensión de Chrome se desconectó) en `web/.impeccable/review/juegos/` y las hojas `juegos-hoja1.jpg` y `juegos-hoja2.jpg`. Cubren:
  - la entrada con selfie, la portada con caras, «Tu cara» y el selector;
  - los 4 juegos, con su resultado;
  - Carátula y Trivia reveladas;
  - el VS con selfie.
- **Retoques tras mirarlas:**
  - El aro de Al ritmo ya no se corta contra el borde.
  - La carátula es más grande (hasta 300 px) para no dejar hueco.
  - El selfie del VS no pisa título ni puntos.
- `DESIGN.md` gana las secciones **Cara (avatar)** y **Minijuegos**. `PRODUCT.md` recoge los 7 juegos y el selfie.
- La revisión de diseño no se ha repetido después de los arreglos.
- Tipos, build y `npm test` en verde.

## 13/11/2026 · Commit y cartel nuevo

- **Commit `76a2df1`:** selfie en el VS y los 4 minijuegos nuevos (27 archivos).
- **Cartel `/cartel` rediseñado** como el frontal de la máquina, según `DESIGN.md`:
  - Bisel de metal con hileras de bombillas arriba y abajo, logo, cristal cian con «¡TÚ PONES LA MÚSICA!» en tinta y QR sobre placa de papel con el logo en el centro.
  - Tres pasos en cristal apagado con su número en LED y tira ámbar con «Pide tu dosis en la barra».
  - Fuera los emojis, el verde y la cruz LED. La dirección web va en Archivo (el LED solo para cifras).
  - Comprobado en pantalla a 600 px de ancho (cabe entero en proporción A3). **Falta** probar la impresión real y que el QR se lea desde el móvil.
- Siguiente: limpieza técnica y desplegar en Fly.

## 13/11/2026 · Carátula con álbumes famosos

- **Cambio pedido por Sergio:** la Carátula ya no usa canciones de la cola ni de las búsquedas (a veces la portada no era reconocible o fallaba). Ahora son **portadas de álbumes famosos**.
- **Cómo funciona:**
  - `server/src/albums.ts` tiene una lista de 42 álbumes (Abbey Road, Thriller, Nevermind, Motomami, Descanso Dominical…).
  - Las portadas se buscan en Spotify una sola vez (`searchAlbums`) y se guardan en memoria; si salen pocas, se reintenta pasada 1 h.
  - La pregunta es «¿Qué álbum es?», con 4 opciones (álbum + artista) de artistas distintos. Se enseña el nombre limpio de la lista, no «(Deluxe Edition)».
  - La Trivia sigue usando las canciones de la noche.
- **Comprobado con Spotify real:** 42 de 42 portadas encontradas. Tipos y `npm test` en verde (el simulador genera carátulas a partir del nombre).
- Para añadir o quitar álbumes, basta con editar `FAMOUS_ALBUMS`.

## 13/11/2026 · Suelo de puntos para la perdedora del duelo

- **Problema:** la perdedora de un duelo conservaba solo el 50 % de sus puntos (p. ej. 16 → 8) y una canción nueva entra con 10, así que se colaba por delante de la que casi suena.
- **Arreglo:** en `lock()` (`server/src/engine.ts`) la perdedora queda con `max(basePoints, mitad)`: nunca por debajo de una canción nueva.
- La prueba de humo ya cubre el caso (16 → 10). Tipos y `npm test` en verde.

## 13/11/2026 · Bombilla del ranking y entrada sin emojis

- **Ranking:** la bombilla del peldaño iba pegada al borde izquierdo del cristal. La columna pasa de 24 a 40 px (también en la escalera vacía).
- **Entrada:** fuera los emojis. Arriba, un **selfie grande** (círculo de 128 px con cámara y un «+»); debajo, el nombre. Quien no quiera foto entra solo con el nombre.
- **Sin foto:** la cara muestra la **inicial del nombre** (Bungee, cian) en lugar del emoji.
- **Limpieza:** el campo `emoji` desaparece del servidor, de los tipos compartidos, del panel de la dueña y de la prueba de humo. `npm test` y tipos en verde.

## 13/11/2026 · Vuelta al ranking: más dinámico y con rótulo de acción

- **Fuera el botón +1/+2** de cada peldaño. Se sigue pudiendo votar desde la ficha de la canción; el ranking empuja a jugar.
- **Rótulo grande (`Nudge`)** bajo la ventana SUENA: «¿Quieres que tu canción suene primero? Juega a los minijuegos». Cambia según quien mira (sin canción → «Pide tu canción»; vas primera → «No te la quiten»; sin partidas → desactivado; en equipo ajeno → únete).
- **Alarma de cierre (`Urgency`)**: en los últimos 10 s la pantalla se pone en rojo (viñeta que late), la columna tiembla cada segundo y el móvil vibra, más fuerte en los 3 últimos. El rótulo pasa a rojo con «¡Se acaba el tiempo! Juega ya», y los LED del tiempo a rojo.
- **Límites:** Safari en iPhone no permite vibrar desde una web, así que allí solo se ve (rojo y temblor). Android sí vibra.
- Tipos, build y `npm test` en verde. **Falta verlo en el móvil** con una canción a punto de cerrar (no se ha podido simular el final de canción en pantalla).

## 13/11/2026 · Alarma más roja y vibración en iPhone

- **Más rojo:** el borde de la alarma pasa de 70 a 140 px de grosor (220 px en los 3 últimos segundos) y se añade un velo rojo sobre toda la pantalla. Comprobado en una captura de prueba: ahora se ve de sobra.
- **Vibración:** Safari en iPhone no tiene `navigator.vibrate`. `vibrate()` (en `web/src/lib/util.ts`) usa ahora el toque háptico de un interruptor nativo (`<input switch>`, iOS 17.4+) cuando falta la vibración normal. Patrones más largos en la alarma (3 pulsos).
- **Confirmado por Sergio (iPhone): no vibra.** iOS solo da el toque háptico dentro de un gesto del usuario (un toque), no desde un temporizador, así que en iPhone la alarma es solo visual. En Android sí vibra. Para vibrar en iPhone haría falta una app nativa (p. ej. envolver la web con Capacitor).

## 13/11/2026 · Pruebas con Playwright y auditoría de seguridad

- **Pruebas (Playwright CLI, simulador en el puerto 3100, datos temporales):** entrada y alias (incluido HTML en el nombre), ranking y equipos, los 7 minijuegos, selfie, panel de la dueña (PIN, bloquear, ajustes, happy hour, dosis, quitar canción, saltar, cerrar y abrir la noche), duelo con la alarma roja, 6 tamaños de pantalla y el cartel. Todo pasó; los fallos intermedios eran de las propias pruebas.
- **Observación de producto:** nada en la pantalla del cliente avisa de que la happy hour está activa (solo cambia el «+2» de la ficha).
- **Auditoría (`/security-audit`, perfil quick, informe en `C:\Users\sergi\security-audit-skill\pidecanciones_barmacia\run-1\REPORT.md`):**
  1. **Alta:** el PIN de la dueña se adivina sin límite de intentos; por defecto es 1234 y `fly.toml` no lo define.
  2. Media: identidades anónimas ilimitadas (se saltan límites por persona y baneos).
  3. Media: los puntos de los minijuegos los informa el móvil.
  4. Media: el token de administrador no caduca ni se revoca y sobrevive al cambio de PIN.
  5. Pendiente de validar: agotar el cupo de Spotify con muchas búsquedas.
- **Límites:** los validadores oficiales de la auditoría no funcionan en Windows (se pasó una comprobación propia); sin `npm audit` (sin red).
- **Antes de publicar en Fly:** arreglar 1 y 4 (límite de intentos, `ADMIN_PIN` largo como secreto, caducidad y cierre de sesión de tokens).

## 13/11/2026 · Arreglos de la auditoría de seguridad

- **PIN de la dueña (alta):**
  - Freno de intentos: tras 3 fallos, cada IP espera 2, 4, 8… s (hasta 15 min), y hay un tope global de 30 fallos por minuto. Comparación del PIN en tiempo constante. Código en `server/src/ratelimit.ts`.
  - En producción (`NODE_ENV=production`, como en el Dockerfile) el servidor **no arranca** si `ADMIN_PIN` falta, no tiene 6-12 cifras o es evidente (123456, 000000…). En desarrollo sigue valiendo 1234. El teclado del panel admite hasta 12 cifras.
- **Sesión de la dueña (media):** los tokens caducan a las 12 h, se guardan con hash (no en claro), «Salir del mando» los borra también en el servidor (`admin:logout`) y cambiar el PIN cierra todas las sesiones. El botón «Conectar Spotify» ya no pone el token en la URL: usa un código de un solo uso de 60 s (`admin:spotifyLink`). **Efecto:** la primera vez tras este cambio, la dueña tendrá que volver a poner el PIN.
- **Identidades ilimitadas (media), mitigado, no resuelto del todo:** máximo 60 altas por IP cada 10 min, 400 jugadores a la vez, 150 conexiones por IP y límites por IP en búsqueda y foto. Sigue sin haber prueba de presencia (que solo entre quien está en el bar): hace falta decidir cómo, por ejemplo un código de la noche en el cartel. Los baneos siguen siendo por dispositivo.
- **Puntos de los juegos (media):** tope de 15 puntos de juego por jugador y ronda, tiempo mínimo en Reflejos (8 s), y en Carátula/Trivia el servidor mide el tiempo y marca como no contestada una respuesta fuera de plazo. Las marcas de Crono, Machaca, Memoria y Ritmo siguen viniendo del móvil (solo acotadas).
- **Cupo de Spotify (pendiente de validar):** `Retry-After` con tope de 30 s, frenos separados para reproducción y búsqueda, y búsquedas limitadas por IP y en total (también al pedir una canción no cacheada).
- Pruebas: la prueba de humo pasa de 79 a más comprobaciones (freno de PIN, cierre de sesión, tokens fuera del disco, código de Spotify, tiempo mínimo de Reflejos, tope de puntos, plazo de quiz, altas masivas) y se repitieron las de Playwright del panel, el duelo y el ranking.
- **Pendiente:** presencia en el bar, `USER node` en el Dockerfile (hay que ajustar los permisos del volumen `/data`), cabeceras de seguridad, y poner `ADMIN_PIN` como secreto en Fly.

## 14/11/2026 · Sin happy hour, aviso de consumición y alarma más suave

- **Alarma de cierre:** el velo rojo ya no cubre el centro; solo late el borde (sombra interior ~55 % en vez de 95 %, y centro transparente). Falta verla en un móvil.
- **Happy hour eliminada** (decisión de Sergio): fuera del servidor (`happyHour`, `multiplier()`), de los tipos compartidos, del panel de la dueña (el botón «Happy» desaparece, quedan Dosis y Saltar) y de las pantallas del cliente (los votos y juegos ya no se multiplican; solo el duelo sigue valiendo ×2).
- **Aviso de consumición** en la pantalla del cliente, bajo el rótulo: «Consume en el local y llévate +15 puntos para tu canción. Pídelos en la barra.» Los puntos salen de `dosePoints` (ajustable en el panel). La mecánica ya existía: la dueña genera la dosis (QR de un solo uso, 90 s) y el cliente elige a qué canción darla.
- **Fly.io:** en el Chrome de Sergio hay cuenta en prueba de 7 días, sin ninguna app creada todavía. Aún no se ha desplegado nada.
- Tipos y `npm test` en verde.

## 14/11/2026 · Código de la noche para entrar

- **Decisión de Sergio:** en vez de ubicación (se falsea y falla dentro del bar), quien entra por primera vez necesita un **código de 4 cifras** que cambia cada noche.
- **Servidor:** el código se genera al abrir la noche (`openNight`), se guarda en el estado y lo comprueba `engine.join` (comparación en tiempo constante). Quien ya entró con ese móvil vuelve sin código. Freno de intentos por IP (`codeGuard`: 8 fallos libres, luego espera creciente; un acierto lo reinicia, porque el wifi del bar comparte IP). Evento `admin:newCode` para cambiarlo.
- **Panel de la dueña:** tira «Código de hoy» con el número en LED y botón «Cambiar» (los que ya están dentro siguen dentro).
- **Cliente:** la pantalla de entrada pide el código (4 cifras, teclado numérico).
- **Cartel:** el paso 2 ahora dice «Pide el código de hoy en la barra».
- Pruebas de humo ampliadas (sin código, código malo, cambio de código, vuelta sin código). Tipos y `npm test` en verde; comprobado a ojo en el navegador.
- **Pendiente:** que la dueña lo diga o lo escriba en una pizarra; reimprimir el cartel.

## 14/11/2026 · Desplegado en Fly.io

- **App en marcha:** https://barmagames.fly.dev (200 OK, 1 máquina `shared-cpu-1x` 256 MB siempre encendida, noche cerrada).
- **Región:** Madrid ya no existe en Fly; se usa **París (`cdg`)**. Volumen `barma_data` de 1 GB en `/data`.
- **Secretos puestos** (importados sin mostrarlos): `ADMIN_PIN` (elegido por Sergio, no se guarda aquí) y las claves de Spotify del `.env`.
- **flyctl** instalado en `C:\Users\sergi\.fly\bin\flyctl.exe` (no está en el PATH de Git Bash; usar PowerShell).
- **Efecto no pedido de `fly launch`:** creó el secreto `FLY_API_TOKEN` en el repo de GitHub `chenifero/juego_canciones` y un workflow de despliegue automático; el workflow se borró en local, el secreto sigue en GitHub (pendiente de decidir si quitarlo).
- **Pendiente:** añadir `https://barmagames.fly.dev/callback` como Redirect URI en la app de Spotify y conectar Spotify desde `/admin`; probar entrada, código y alarma desde el móvil; `USER node` en el Dockerfile (permisos de `/data`); reimprimir el cartel con el QR de la dirección de producción.
- (14/11, después) Secreto `FLY_API_TOKEN` borrado del repo de GitHub. Sergio añadió el Redirect URI de Spotify. Se mantiene la **prueba gratuita de 7 días de Fly** (sin tarjeta por ahora; hay que decidir antes de que termine, hacia el 21/11).

## 14/11/2026 · Lector de QR dentro de la web

- **Problema:** al escanear la dosis con la cámara del móvil se abre el navegador por defecto, que puede no ser en el que se juega (sin sesión y con el alias «pillado»).
- **Arreglo:** el aviso de consumición es ahora un botón con «Escanear». Abre un lector dentro de la web (`web/src/components/ScanSheet.tsx`): cámara trasera, `BarcodeDetector` nativo si existe (Chrome en Android) y si no `jsqr` (Safari en iPhone), que se carga solo al abrir el lector. Lee la URL `/?dosis=…` o el código suelto y abre la hoja de la dosis.
- Si no hay permiso de cámara, se puede escribir el código que sale bajo el QR en el panel de la dueña.
- Comprobado: jsQR lee un QR de dosis generado igual que el del panel; tipos y build en verde; entrada con código y botón vistos en el navegador. La cámara solo funciona con HTTPS (Fly o `localhost`), no por `http://192.168…`.

## 14/11/2026 · Despliegue automático en Fly con cada push

- Workflow `.github/workflows/fly-deploy.yml`: en cada push a `main` pasa tipos y `npm test` y, si pasan, hace `flyctl deploy --remote-only`. También se puede lanzar a mano (`workflow_dispatch`).
- Necesita el secreto `FLY_API_TOKEN` en GitHub, con un token de despliegue que solo sirva para la app `barmagames` (`fly tokens create deploy`). Lo crea Sergio.

## 14/11/2026 · El servidor ya no corre como root

- El contenedor arranca con `docker-entrypoint.sh`: da la carpeta `/data` (volumen que Fly monta como root) al usuario `node` y arranca Node como `node` con `su-exec`. Así el proceso del servidor nunca tiene permisos de root.
- Comprobado en Fly (`fly ssh console`): `node server/src/index.ts` corre como `node`, `/data` es de `node`, el estado y la conexión de Spotify se conservan y la web responde 200.
- Con esto se cierra lo pendiente de la auditoría salvo las cabeceras de seguridad.

## 14/11/2026 · Minijuegos: botones del final y corte al acabar el VS

- **Machaca:** al terminar, los botones «Otra vez» y «Volver» salían donde estaba el botón gordo y se pulsaban sin querer. Ahora en Machaca van **arriba**, y en todos los juegos los botones del final no responden durante el primer segundo (se ven apagados).
- **Corte de partida (`GameRunner`):** si la partida empezó durante el VS y el VS termina, te saca del juego con el aviso «¡Se acabó el VS! La partida ya no suma». También te saca si tu canción deja de estar en el ranking (pasa a la cola o la dueña la quita).
- Comprobado en local: Machaca con los botones arriba (un toque en el sitio del botón gordo no pulsa nada) y corte al quitar la canción. El corte por fin del VS usa el mismo mecanismo, pero no se ha visto en directo. `npm test` en verde.

## 14/11/2026 · Ajustes con «Guardar», ranking sin bombilla y juegos sorpresa en el VS

- **Panel de la dueña · Ajustes:** los cambios ya no se aplican al tocar − / +. Se preparan y se aplican al pulsar **Guardar** (barra fija abajo, con «N cambios sin guardar» y «Descartar»). Al guardar se aplican al instante en todo el juego (el servidor reparte estado a todos los móviles). Cerrar el cajón sin guardar descarta los cambios.
- **Ranking:** fuera la bombilla de cada peldaño; el número del puesto pasa a 36 px (26 px a partir del 10).
- **VS con juegos sorpresa:**
  - Al empezar el VS, el servidor sortea el orden de los juegos que caben en la duración del VS (`duel.games`). La partida n de cada jugador es `games[n]`, así que **los dos equipos juegan al mismo juego y en el mismo orden**. Si toca Carátula o Trivia y no hay datos, los dos saltan al siguiente.
  - A quien está en un equipo finalista **le salta solo** el juego (aviso «Juego sorpresa del VS · puntos ×2»). Al terminar, «Siguiente juego en 3…» y salta otro si da tiempo; si no da tiempo a terminarlo, no empieza y se sale. Con «Salir del VS» (o la X) deja de saltar en ese VS; puede volver con «Jugar».
  - Las partidas del VS **no gastan créditos** (siguen el tope de 15 puntos de juego por ronda y el ×2 del duelo).
  - Fuera del VS se sigue eligiendo el juego como antes.
- **Pruebas:** nueva `server/scripts/duel-games.ts` (mismo juego y orden para los dos equipos, sin gastar créditos, no empieza si no da tiempo), incluida en `npm test`. Visto en local: ranking nuevo y Guardar del panel (la dosis pasa de 15 a 20 solo al guardar). El salto automático del VS no se ha visto en directo con dos móviles.

## 14/11/2026 · «Me quedan 35 min para pedir» con la espera a 0

- **Lo que pasaba:** Sergio puso a 0 la espera tras sonar la tuya, y se aplicó bien. Lo que frenaba era el **tope de 3 canciones por hora** («Canciones por persona y hora»): comprobado en Fly, Pepin llevaba 3 en la última hora, libre en 36 min. La pantalla no decía el motivo.
- **Arreglo:** el servidor manda el motivo de la espera (`waitReason`: `hour` o `cooldown`). Bajo el contador del botón de pedir sale «Máx. 3 por hora» o «Tras sonar la tuya», y al tocarlo se explica.
- Para quitar el límite: Ajustes → «Canciones por persona y hora» (de 1 a 10) → Guardar.

## 16/11/2026 · Token de despliegue en GitHub

- Los 3 despliegues automáticos del 14/11 fallaron con `no access token available`: faltaba el secreto `FLY_API_TOKEN` en GitHub. Producción estaba al día (v6) porque se desplegó a mano.
- Sergio creó un token de despliegue solo para `barmagames` y lo guardó directamente como secreto en GitHub, sin mostrarlo en pantalla. El secreto aparece en el repo desde el 16/11.
- Un primer token llegó a salir en pantalla; revocado el 16/11 (`NPmomBKk…`). También revocado el viejo de `fly launch` (`barmagames`). Solo queda activo el token que usa GitHub.
- Comprobado: despliegue lanzado a mano (run 43857695328) en verde, tipos y pruebas incluidos; la web responde 200.

## 16/11/2026 · Cabeceras de seguridad

- Nuevo `server/src/security.ts`, aplicado a todo lo que sirve el servidor (web, fotos y API):
  - **CSP:** solo scripts propios (sin `eval` ni scripts en línea), carátulas de Spotify (`*.scdn.co`, `*.spotifycdn.com`), `data:`/`blob:` para QR y selfies, Socket.IO del mismo origen, nada de iframes (`frame-ancestors 'none'`). Estilos en línea permitidos (los usan React y Motion).
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin` (el código de la dosis va en la URL), `Cross-Origin-Opener-Policy: same-origin`.
  - **Permissions-Policy:** cámara solo para la propia web (lector de QR); micro, ubicación, pagos y USB cerrados.
  - Solo en producción: HSTS de 1 año y `upgrade-insecure-requests` (en casa se prueba por `http://192.168…`).
- Prueba de humo ampliada (125 comprobaciones, en verde) y tipos en verde.
- Visto en un navegador con la web compilada: entrada, panel de la dueña, QR de la dosis, ranking, lector de QR y cartel, sin ningún aviso en la consola.
- Con esto se cierra la auditoría de seguridad del 13/11.

## 16/11/2026 · Carátulas equivocadas y cuarta respuesta cortada

- **Carátulas (aviso de Sergio):** al buscar cada álbum famoso en Spotify valía cualquier artista cuyo nombre *contuviera* el original. Salían tres portadas falsas: **Abbey Road** y **Sgt. Pepper's** de «The Beatles Complete On Ukulele» y **Hotel California** de «Eagles Experience». Ahora el artista tiene que ser exactamente uno de los del álbum y se descartan las ediciones en directo (`bestAlbum` en `server/src/albums.ts`). Revisadas a ojo las 42 portadas contra Spotify: todas correctas. Nueva comprobación en la prueba de humo.
- **Juego de la carátula en el móvil:** la carátula medía casi 300 px fijos y la cuarta respuesta quedaba fuera de pantalla (reproducido a 390×664). Ahora la carátula ocupa el hueco que sobra (hasta 300 px, mínimo 110) y, en pantallas de menos de 640 px de alto, los botones y huecos se aprietan un poco. Visto en 390×664, 375×548 (iPhone SE) y 430×860 (la carátula sigue a 294 px).
- **Comprobado por Sergio:** el lector de QR funciona en su móvil.
- Tipos y `npm test` en verde (126 comprobaciones).

## 16/11/2026 · Tour de bienvenida

- **Decisión de Sergio:** tour sobre la pantalla real (descartadas las 3 tarjetas y la pantalla única).
- `web/src/components/Tour.tsx`: la primera vez que alguien entra en este móvil (`localStorage` `bg.tour`), se apaga la pantalla menos una pieza real y sale un rótulo de la máquina con icono grande, título y una frase. 4 pasos: **PIDE** → **ranking** («La 1.ª suena después», con el VS ×2) → **JUGAR** → **dosis** («Consume: +15»). Bombillas de progreso, «Saltar» y «Vale»/«¡A jugar!». Se vuelve a ver con el botón **«?»** nuevo de la cabecera.
- Tocar la pieza iluminada la usa de verdad (abre la búsqueda, los juegos, la ficha o el lector) y da el tour por visto. El paso 1 cambia de texto si ya tienes canción o estás esperando. No sale encima del VS, de un juego, de una dosis ni de un cajón; si empieza un VS, se aparta y vuelve después.
- **Revisión independiente (Impeccable):** «fix» con 7 arreglos, todos aplicados: pieza encendida que funciona, foco y lector de pantalla (foco al «Vale», Tab atrapado, se anuncia el paso, el foco vuelve al cerrar), escalera larga (scroll al principio de la sección), móvil girado o bajo (el foco se corta para que quepa el rótulo, que nunca sale de pantalla), pieza que no existe (se salta), vuelta arriba al acabar y texto del paso 1 según el estado.
- Visto en el navegador a 390×844, 375×667 (vacío y con 15 canciones) y 844×390 (girado). Tipos, `npm test` (126) y build en verde. `DESIGN.md` actualizado (sección «Tour de bienvenida»).
- **Sin ver todavía:** en un móvil real y la escalera vacía después del último ajuste del foco.

## 16/11/2026 · Tour: cuadros que no ajustaban

- **Aviso de Sergio (con capturas):** el borde iluminado cortaba PIDE y JUGAR por abajo, y «Vale» llevaba un aro ámbar que se confundía con el de la pieza.
- **Causa:** el tope de altura pensado para la escalera larga se aplicaba a todas las piezas, y los pulsadores de abajo quedaban recortados. El aro de «Vale» era el foco de teclado, porque el tour lo enfocaba al abrirse.
- **Arreglo:** solo se recorta la escalera, y por peldaños enteros; los pulsadores se iluminan siempre enteros. El foco del teclado va al tour entero, y el cambio de paso lo anuncia una zona viva.
- Visto a 1100×760 y 390×844 (PIDE, ranking vacío y JUGAR). Tipos y `npm test` en verde.

## 16/11/2026 · Jugar por canciones ajenas

- **Aviso de Sergio:** pidió una canción con un móvil y, con otro sin canción, no conseguía jugar por ella.
- **Causa:** el servidor sí dejaba unirse y jugar, pero la pantalla no guiaba. El cartel «Toca una canción del ranking y únete a su equipo» era un botón que solo desplazaba la pantalla, y JUGAR sin equipo solo decía «Primero elige canción», sin forma de elegirla.
- **Arreglo:** JUGAR, y ese cartel (ahora «Juega por una canción del ranking»), abren el selector. Si no juegas por ninguna canción, el selector empieza con «¿Por qué canción juegas?» y la lista del ranking; arriba de los juegos sale la canción elegida con «Cambiar». En la ficha de cualquier canción, «Jugar por ella» te une a su equipo y abre los juegos.
- **Regla nueva (decisión de Sergio):** con canción propia también se puede jugar por otras. Hay dos bolsas: **3 partidas por ronda para la tuya** (como antes) y **3 para ayudar a canciones ajenas**. Al gastar estas, **10 min de espera** (`helpPlays` y `helpCooldownMs` en los ajustes; no están en el panel). La espera se guarda con el jugador, así que sobrevive a un reinicio. La cuenta atrás sale en LED en JUGAR, en el selector y en la ficha. Quien vuelve a jugar por la suya no cuenta como apoyo de su propia canción.
- Pruebas de humo nuevas: las partidas para ayudar no se recargan con la canción; al gastarlas empieza la espera de 10 min y se rechaza otra partida; con canción propia se juega por otra sin tocar las de la tuya; volver a la tuya. 139 comprobaciones en verde, tipos y build también.
- Visto en el navegador a 390×844: elegir canción desde JUGAR, «Jugar por ella» desde la ficha, y la cuenta atrás en el selector y en JUGAR, que se mantiene al recargar.

## 16/11/2026 · Firma de iamsergio.dev

- **Petición de Sergio:** su firma en la consola (F12), como en otros proyectos, y un «hecho por iamsergio.dev» pequeño en la web.
- **Consola:** se copió la firma de SpiritDex (`web/src/lib/consoleSignature.ts` y `web/public/console-face.png`): la cara, «IAMSERGIO.DEV» en ASCII y «¿fisgoneando el código? 👀 hecho por https://iamsergio.dev». Sale al arrancar cualquier página (juego, panel y cartel). La imagen es del propio dominio, así que la CSP la deja pasar.
- **Web:** «Hecho por iamsergio.dev» en 12 px gris al final de la portada, bajo el ranking. Enlaza a https://iamsergio.dev/ en una pestaña nueva.
- Visto a 390×844 en el simulador: el crédito queda por encima de los pulsadores y la consola muestra la firma sin errores de CSP. Tipos y build en verde.

## 18/11/2026 · Guion de presentación para clientes

- **Petición de Sergio:** un guión de 30–40 s para presentar la app a los clientes (los bares), con todas las partes, los minijuegos y, sobre todo, la funcionalidad.
- **Guion (≈96 palabras, ~35 s):** 1) gancho: los clientes ponen la música; 2) entrada por QR del cartel, alias, sin registro; 3) ranking en directo y duelo del último minuto (#1 vs #2, ×2) con la ganadora a la cola de Spotify; 4) cómo subir: votar, 7 minijuegos, consumición con QR de un solo uso; 5) la dueña lo controla desde su móvil.
- No se menciona el happy hour (eliminado el 14/11).

## 18/11/2026 · Guía de vídeos de lanzamiento (Higgsfield, @sanjii)

- Sergio pidió leer e interiorizar la guía «How to Make SaaS Launch Videos With Claude: Motion Skill + Prompts». La página se pinta con JavaScript y la extensión de Chrome no estaba conectada; el texto se sacó del documento Yjs que la página carga desde `cdn.higgsfield.ai/blog/…bin`.
- Resumen guardado en la memoria del proyecto (`guia-video-lanzamiento`).
- **Choque con el guion de presentación:** la guía va **sin voz en off** (música y efectos, texto en pantalla), y nuestro guion de 35 s está pensado para leerlo en voz alta.
- La skill `launch-motion` (zip en la CDN de Higgsfield) **no se ha descargado**: queda pendiente de que Sergio lo autorice.

## 18/11/2026 · Vídeo promo de 40 s (vertical, para enseñar a dueños de bares)

- **Petición de Sergio:** vídeo de unos 40 s siguiendo la guía de Higgsfield, con la locución de `video/voicestudio-…wav`, música, «Houdini» de Dua Lipa sonando cuando gana el VS y trozos jugando a los juegos que nombra la voz. Decisiones suyas: vertical 9:16, «Houdini» real (uso interno, no se sube a redes) y catálogo de HeyGen para la base.
- **Grabación de la app real:** copia aparte del simulador (puerto 3100, datos temporales; el proyecto no se toca) con las carátulas reales de Spotify sacadas con las claves del `.env`, «Houdini» añadida al catálogo y rutas para mover el reloj de la canción. Un guion de Playwright (`director.mjs`, en la carpeta temporal) mete 14 clientes falsos por socket y graba con el screencast de Chrome a 1170×2532: entrada con código, ranking en directo, voto, selector de juegos, Reflejos, Memoria, Trivia (5/5), Carátula (3/3), dosis +15, VS con remontada (Houdini 48 → 88 contra 87), «¡PREMIO! Houdini», SUENA y el mando de la dueña.
- **Montaje:** HyperFrames en `video/promo/` (`index.html` con el móvil y la cámara; `compositions/hook.html`, `rotulos.html` y `final.html` con los rótulos; `SPEC.md` con el plan por segundos). Fuentes de la app (Bungee, Archivo, DSEG7), fondos con la carátula desenfocada como en la app y bombillas de la marquesina.
- **Sonido:** locución; base «upbeat disco party» del catálogo de HeyGen (126 BPM) hasta los 20 s; «Houdini» desde su pulso 51,0 s justo cuando gana, más fuerte en el cierre; efectos (whoosh, clics en los toques, pop en los sellos, riser e impacto una vez).
- **Sin vídeo de recurso de bar:** buscarlo pedía instalar la CLI de HeyGen y el vídeo funciona con la app real.
- **Salida:** `video/BarmaGames_promo.mp4`.
- **Ojo:** `video/` no está en git y lleva la canción con derechos y 38 MB de clips; no subirla.

## 20/11/2026 · Cuenta atrás del VS y móvil solo en vertical

- **Petición de Sergio:** una cuenta atrás de 10 s antes del VS, en el centro de la pantalla, con carátula 1 VS carátula 2, en neón; y que no se pueda girar la pantalla.
- **Servidor:** el estado público lleva `duelAt` (cuándo empieza el duelo: cierre − ventana del duelo; null si hay menos de dos canciones). Cerca del duelo el bucle mira cada segundo, igual que antes del cierre, para que el VS entre a su hora.
- **Cuenta atrás (`web/src/components/DuelCountdown.tsx`):** letrero de neón con dos tubos, cian para la #1 y rosa para la #2, que se encienden parpadeando. Dentro: bombillas que corren, «Duelo final», las dos carátulas con su tubo, «VS» que late con cada segundo, los segundos en LED (ámbar; rojos en los 3 últimos), 10 bombillas que se apagan una por segundo y «Puntos ×2». Si cambia el #1 o el #2 en esos 10 s, la carátula se cambia sola. Se cierra con la X o tocando fuera; no sale encima de un juego. En los 3 últimos segundos el móvil da un toque. Al empezar el duelo se apaga y entra el VS de siempre.
- **Giro bloqueado (`web/src/components/RotateLock.tsx`):** el manifest pide vertical (app instalada) y se intenta fijar el vertical donde el navegador lo deja (Android a pantalla completa). Donde no se puede (iPhone, Chrome sin instalar), con el móvil tumbado se tapa todo con «Pon el móvil en vertical». Vale para el juego y el panel; el cartel no se bloquea.
- Visto en un simulador aparte (puerto 3100, datos temporales) a 390×844 con dos canciones: la cuenta atrás de 10 a 0, el paso al VS y el móvil tumbado. Tipos, `npm test` y build en verde.

## 20/11/2026 · Tour de bienvenida del mando (`/admin`)

- **Petición de Sergio:** un onboarding muy bien explicado para el panel de la dueña.
- **Cómo es:** el mismo foco que el tour del cliente (todo apagado menos la pieza real del mando, con su rótulo al lado), pero con más explicación. Sale la primera vez que la dueña entra en el panel y se repite con el botón «?» nuevo de la cabecera. Tiene «Atrás» y «Saltar»; la pieza iluminada no se dispara durante el tour (tocarla pasa de paso, para no sacar una dosis o saltar una canción sin querer). No sale encima de un cajón ni de una dosis.
- **Pasos (8 con la barra abierta, 7 cerrada):**
  1. «Así se lleva la noche» (en el centro): qué es el juego y lo único que tiene que hacer ella: Spotify sonando en ese móvil, abrir la barra y dar el código, una dosis por consumición, y lo demás va solo.
  2. Lo que suena: canción, la de después y el contador hasta el cierre (20 s antes del final la ganadora entra en la cola). Bombilla ámbar = Spotify bien; rosa = aviso. No tocar la cola a mano.
  3. El código de hoy (o «Abre la barra» si está cerrada).
  4. Dosis: el QR, +puntos, un solo uso y 90 s.
  5. Saltar: el doble toque, que es como funciona todo lo que borra.
  6. Ranking, gente y ajustes, cada uno con lo que hace.
  7. Cerrar la noche: se borra todo (con la barra abierta).
  8. «¿Se te olvida algo?» sobre el «?».
- **Código:** `web/src/admin/AdminTour.tsx` (pasos). El motor de `Tour.tsx` pasa a ser `GuidedTour`, que sirve para los dos tours: pasos sin pieza (en el centro), rótulo ancho con lista y consejo en ámbar, «Atrás» y pieza que no se dispara. El tour del cliente se ve igual que antes.
- Recorrido entero a 390×844 con la barra abierta y cerrada; el tour del cliente comprobado. Tipos, `npm test` y build en verde.
- **Subido a GitHub** (`420e98c` y `8e09e79`). Las pruebas de GitHub pasan, pero **el despliegue a Fly falla: se acabó la prueba gratuita** («trial has ended, please add a credit card»). Hasta poner tarjeta, producción sigue con la versión anterior.
- Sergio puso la tarjeta en Fly. Despliegue relanzado y en verde: producción ya sirve la cuenta atrás, el giro bloqueado y el tour del mando.

## 20/11/2026 · Fuera el cartel con QR

- **Petición de Sergio:** quitar lo del cartel QR.
- Borrada la página `/cartel` (`web/src/Poster.tsx`) y su ruta, el botón «Imprimir el cartel» de Ajustes, la mención en el tour del mando y en el README. El QR de las dosis sigue igual.
- Ahora `/cartel` abre el juego normal. Tipos, `npm test` y build en verde.

## 20/11/2026 · Plan si hay muchos clientes (solo conversación)

- Sergio preguntó qué hacer si el proyecto crece a muchos bares. Resumen: el límite es Spotify (modo desarrollo: 1 Client ID, 5 cuentas autorizadas, Premium del dueño de la app). Pasos por tamaño y riesgos, guardados en la ficha del cerebro. No se tocó código.

## 25/11/2026 · Investigación: «No llego a Spotify. Reintentando.» (solo diagnóstico, sin tocar código)

- La clienta vio ese aviso rosa en el mando al final de la noche del sábado. Hoy el servidor de Fly sigue en estado `error` (comprobado por socket público).
- **Causa confirmada hoy:** la API de Spotify contesta `429 QUOTA_EXCEEDED` a `/me/player` con `Retry-After: 4821` s (~80 min). `/me` sí responde 200 (token y cuenta de Rakel bien).
- **Por qué empeora:** `server/src/music/spotify.ts` recorta el `Retry-After` a 30 s, así que sigue preguntando cada 1–2,5 s (`tick` en `index.ts`) durante todo el bloqueo, y el aviso del mando oculta el motivo real (`state.spotify === 'error'` no enseña `musicError`). Además el bucle consulta Spotify las 24 h aunque no haya nadie (~1.400 consultas/hora).
- No hay logs del sábado en Fly (los errores de `getPlayback` no se escriben en consola), así que el sábado es una deducción, no una prueba.
- Aclaración de Sergio: el código de la captura (7287) y el de hoy (9986) difieren porque él cerró la noche después.
- **Arreglos aplicados (sin publicar aún):**
  - `spotify.ts`: se respeta el `Retry-After` real (tope 12 h); un bloqueo de más de 60 s frena también las búsquedas; mensaje claro («Spotify nos ha frenado por exceso de consultas. Vuelve a funcionar en ~81 min»). Nuevo `blockedForMs()`.
  - `index.ts`: consulta mucho menos: 30 s con la noche cerrada, 4 s sonando, 5 s o 15 s (sin gente) sin música, 1 s solo cerca del cierre/duelo, y nada de llamadas mientras dura el bloqueo. Al abrir la noche o entrar al mando se consulta al momento. El simulador mantiene su ritmo de siempre.
  - Los fallos de Spotify se escriben en el log de Fly (una vez cada 10 min por tipo) y «Spotify vuelve a responder» al recuperarse.
  - `AdminApp.tsx`: el aviso rosa enseña el motivo real del error.
  - Prueba nueva `server/scripts/spotify-limits.ts` (fetch falso), añadida a `npm test`. Tipos y pruebas en verde.

## 26/11/2026 · Arreglo de Spotify llevado al Malibú

- **Petición de Sergio:** pasar los últimos cambios de esta versión a `pidecanciones_pubmalibu`. Solo faltaba `c10f7d2` (lo de Spotify del 25/11); entró limpio allí, con «el dueño» en vez de «la dueña». Tipos, pruebas y build en verde en el Malibú.

## 27/11/2026 · El VS solo para sus dos protagonistas y dosis para cualquier canción

- **Petición de Sergio:** (1) que el VS solo lo vean quienes pidieron las dos canciones que compiten y el resto siga jugando y pidiendo; (2) que la dosis se pueda dar a cualquier canción del ranking.
- **Decisión tomada:** «quien la pidió» se entiende al pie de la letra. Los del equipo de una finalista no juegan el VS: para ellos esa canción queda cerrada como para cualquiera de fuera.
- **Servidor (`engine.ts`):** `frozen(r, u)` ya depende del jugador: en el VS una finalista solo admite votos y partidas de quien la pidió; las demás canciones siguen abiertas para todos (antes se congelaban). `inDuel` = pidió una finalista; juega el VS por la suya aunque estuviera ayudando a otra, y su `teamId` en `MeState` pasa a ser la suya. Una partida empezada antes del VS por una finalista ajena no suma al acabar. La dosis vale para cualquier canción en espera (a las finalistas les llega ×2).
- **Móvil:** nuevo `web/src/lib/duel.ts` (`isFinalist`, `inMyDuel`, `closedForMe`). La cuenta atrás de 10 s, la pantalla del VS, la barra del duelo, la alarma roja de los últimos 10 s y el «¡Premio!» solo salen a esas dos personas. A las demás, la ventana dice «Ya se decide la siguiente», las finalistas salen apagadas en el ranking, en «Jugar» y en la ficha («Está en el VS: ahí solo juega quien la pidió. Puedes darle una dosis»), y el rótulo no les manda a jugar por un equipo cerrado. La pantalla del VS pierde los botones «Apoyar arriba/abajo». Una partida normal ya no se corta al acabar el VS (solo las del VS). La dosis lista todo el ranking, con «Dar ×2» en las finalistas.
- Pruebas nuevas en `server/scripts/duel-games.ts`. Tipos, `npm test` y build en verde. Comprobado en el navegador con el simulador (390 px): alguien de fuera ve la pantalla normal y puede jugar por la tercera; Ana, finalista, entra directa al juego sorpresa del VS.
- Sin subir a GitHub.

## 27/11/2026 · Trivia con preguntas de música general (90 a hoy)

- **Petición de Sergio:** las preguntas de la Trivia eran demasiado rebuscadas; tienen que ser de música general de los 90 a hoy y de los géneros más escuchados. Le parece bien la decisión del VS (solo quien pidió la canción, no su equipo).
- **Causa:** la Trivia montaba las preguntas con todo lo que la gente había buscado esa noche en Spotify más unas búsquedas de reserva (`SEED_QUERIES`), y ahí salían caras B, versiones y canciones poco conocidas.
- **Cambio:** banco fijo en `server/src/hits.ts`: 172 éxitos muy conocidos de 1990 a hoy en 6 géneros (pop, rock, rap, electrónica, latino y español), con los artistas que colaboran en cada uno. `buildTriviaQuiz()` (en `quiz.ts`) alterna «¿Quién canta…?» y «¿Cuál es de…?». Las respuestas falsas son del mismo género, de artistas distintos y nunca de alguien que también canta la buena.
- Fuera el bote de Spotify de la Trivia (`ensureQuizPool`, `SEED_QUERIES`, `poolEntries`, `tracksTonight`, `sampleTracks` del simulador): la Trivia ya no hace ninguna llamada a Spotify y siempre tiene preguntas, también en el VS. La Carátula no cambia.
- Prueba nueva `server/scripts/trivia.ts` (2.000 partidas sin una pregunta con dos respuestas buenas), añadida a `npm test`. Tipos, pruebas y build en verde. Sin subir a GitHub.

## 27/11/2026 · Carátula: más álbumes y sin repetir

- **Petición de Sergio:** la Carátula se mantiene con álbumes de todas las épocas, pero con más, porque se repiten si juegas dos o tres veces seguidas.
- **Causa:** solo había 42 álbumes y cada partida elegía 3 al azar sin acordarse de lo que ya te había salido.
- **Cambios:**
  - `FAMOUS_ALBUMS` (`server/src/albums.ts`) pasa de 42 a 206 álbumes, por bloques: clásicos, rock, pop, rap, electrónica, latino y español.
  - Baraja por jugador (`coversSeen` en `engine.ts`): a nadie se le repite una portada hasta haberlas visto todas (~68 partidas); entonces se baraja otra vez. Se borra al cerrar la noche.
  - Portadas guardadas en `data/albums.json` (las del simulador, en `albums-mock.json`), para no volver a buscarlas en Spotify tras cada reinicio o despliegue. Se buscan de 3 en 3 en segundo plano; solo se espera si aún no hay bastantes para una partida. Las que no aparecen se reintentan cada 12 h y el log dice cuántas hay («Carátulas: N de 206»).
- La prueba `server/scripts/trivia.ts` comprueba también la lista (sin repetidos) y 62 partidas seguidas sin repetir portada. Tipos, pruebas y build en verde. Sin subir a GitHub.
- **Sin comprobar contra Spotify real** (en local no hay credenciales): si algún nombre no coincide con el de Spotify, ese álbum se salta solo. Mirar el log de Fly tras el primer juego de Carátula.

## 27/11/2026 · Publicado

- Subido a `main` (`ac1dc3d`: VS solo para quienes pidieron las finalistas, dosis a cualquier canción, Trivia de éxitos y Carátula de 206 álbumes). Pruebas de GitHub y despliegue a Fly en verde; https://barmagames.fly.dev responde. Pendiente: mirar en el log de Fly la línea «Carátulas: N de 206» después del primer juego de Carátula.

## 27/11/2026 · Carátulas: búsqueda sin prisas (206 de 206)

- **Prueba de Sergio en local con Spotify real:** salieron 125 de 206. Faltaban las 81 últimas seguidas: las 3 búsquedas a la vez hicieron que Spotify nos frenara (429 corto) y el resto se dio por perdido.
- **Arreglo (`albums.ts`):** se busca de una en una con 350 ms de pausa (sin pausa en el simulador). Ante un frenazo corto se espera y se repite el mismo álbum; si dura más de 60 s, se deja para más tarde. El orden de búsqueda es aleatorio y la espera de la primera partida cuenta artistas distintos, no álbumes: la prueba de humo pilló que las 12 primeras de la lista eran de solo 4 artistas. Línea nueva en el log: «Carátulas: buscando N portadas en segundo plano».
- **7 que no salían por el nombre:** `searchAlbums(name, artist, loose)` en Spotify. Si la búsqueda con filtros `album:`/`artist:` no lo encuentra (falla con apóstrofos y discos con el nombre del artista: «Harry's House», «Hollywood's Bleeding», «Dua Lipa», «Hombres G», «Pablo Alborán»), se repite sin filtros. «Fijación Oral, Vol. 1» pasa a «Fijación Oral Volumen 1»; «Pájaros de Barro» era una canción y se cambia por su disco, «Arena en los Bolsillos».
- Resultado en local: **206 de 206**. Tipos y pruebas en verde. Sin subir todavía (en Fly sigue la versión que busca de 3 en 3).
