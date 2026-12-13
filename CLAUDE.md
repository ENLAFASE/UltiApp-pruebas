# UltiApp — App de Ultimate Frisbee

> **ESTA CARPETA ES LA VERSIÓN DE PRUEBAS** (`Documents\UltiApp-pruebas`, repositorio de GitHub `UltiApp-pruebas`). La app real está en `Documents\UltiApp` (repositorio `UltiApp`). Las modificaciones se prueban aquí y, cuando el usuario las aprueba, se llevan a la app real.
> - Está aislada de la app real, que vive en el mismo dominio de GitHub Pages: datos en `localStorage` con clave `ufs-pruebas-v1` (la real usa `ufs-v1`), caché del service worker con prefijo `ultiapp-pruebas-` (solo borra las suyas), nombre "UltiApp Pruebas" y etiqueta "PRUEBAS" visible. No cambiar estas tres cosas.
> - La versión del service worker usa la serie `p1`, `p2`… para no confundirse con la real (`v10`…).
> - Respaldo de la app real antes de crear esta versión: etiqueta `respaldo-2026-11-20` en GitHub y copias en `Documents\UltiApp-respaldos`.
>
> **Modos de la app** (solo en esta versión por ahora, `js/modos.js`; se eligen en el Dashboard y cada partido guarda el suyo en `game.modo`):
> - **Planillero** (nivel 1): tiempo, marcador, plantel convocado propio y, si está activado `cfg.rivalPlantel` ("Registrar plantel del rival", en Nuevo partido y en Ajustes), también el del rival (`cfg.rivalLista` → `game.rivales`, ids `r1`…; si está apagado, `game.rivales` queda vacío y del rival solo se cuentan goles y `s.rblk`). Por jugador: gol, asistencia e intercepción (`goal`, `themGoal` con `to`/`from`, `block`, `themBlock`; rival en `s.rstats`). Sin líneas, sin puntos ni minutos jugados. Pantalla `js/planillero/planilla.js`; el primer pull se marca con un botón (pull `auto`).
> - **Asistente** (nivel 2): líneas con el motor de sugerencia, ATAQUE/DEFENSA, ABBA, puntos y minutos jugados; el punto parte con un toque en PULL (pull `auto`) y se registra gol (con asistencia), gol rival, turnover (`throwaway`) e intercepción (`block`). Sin pases, sin pull cronometrado, sin llamados. Solo nuestro plantel. Pantallas en `js/planillero/asistente.js`.
> - **Coach** (nivel 3): todo lo de antes. Además: la posesión al reanudar se **sugiere** según el llamado (`posesionSugerida` en `eventos.js`: Down, Dentro/Fuera y Stall aceptados → el disco pasa a quien llamó; contestados → vuelve a quien lo tenía; observador → sin sugerencia) y el tipo **Lesión** registra el cambio (`call` con `out`/`in`): sale de la línea, entra desde la banca; los minutos se cuentan por tramo.
> - Elegir jugador en Planillero/Asistente usa `ui.pick` con `titulo` (`js/planillero/elegir.js`); el `ui.pick` sin `titulo` sigue siendo el de Coach.
>
> **Cartas de juego** (`cartas.html`, página aparte; enlace desde el Dashboard): líneas sugeridas para imprimir y llevar al partido.
> - El partido es un tablero de marcadores: la ficha parte en 0-0; gol nuestro → derecha, gol rival → abajo. Sin rachas de más de 6 goles seguidos (`MAX_RACHA`).
> - Con meta 15 hay 142.866.705 rutas, pero el motor solo necesita la **situación**: marcador + quién anotó el último gol + racha → 1.769 situaciones en 205 marcadores (≤ 12 por carta). El desgaste acumulado se estima con la ruta más probable a cada situación (`js/cartas/motor.js`).
> - El motor de cartas llama a `recomendarLinea(s, req, [], { roster, cfg })`: el 4.º parámetro (`ctx`) permite calcular situaciones hipotéticas sin partido; también devuelve `roles` (quién es el manejo, avance y gol principal).
> - Datos propios en `localStorage` con clave `ufs-cartas-v1`; puede **leer** (nunca escribir) el plantel de `ufs-pruebas-v1` y `ufs-v1`.
> - Pasos: Plantel (con evaluación editable) → Partido (inicio en ataque/defensa, tipo, ABBA, criterio) → Tablero (navegar gol a gol; tocar una casilla muestra su carta) → Imprimir (cuadernillo A4, 2 columnas; filtro de rachas para acortarlo).
> - **Reglas del motor (2026-11-21):** toda línea lleva **3 manejos, 2 cortes de avance y 2 cortes de gol** (`PARAM.POSICIONES`); cada jugador recibe una posición (`roles`) y 3 son los principales de la columna vertical (`principales`). Los principales siempre son buenos en su posición (nota 4+ o la mejor disponible) y los manejos tienen perfil de manejador (nota 3+). En todas las zonas, quien llega al máximo de puntos seguidos de su género (`cfg.maxSeguidosHom` 3 y `cfg.maxSeguidosMuj` 4; 0 = sin máximo) descansa; la columna vertical y el 3.er manejo tienen prioridad solo si no hay reemplazo de su nivel (el motivo lo dice). En "asegurar el ataque", en defensa la columna vertical rota entre los buenos (no siempre los mejores) y descansa el núcleo ofensivo. Al llenar cada puesto pesa la nota general, un poco la nota en la posición (`PARAM.PESO_POSICION` 0,25) y un empujón para quien va atrasado respecto de su cuota proporcional a su nivel (`PARAM.EQUIDAD` 0,60). Se asegura un mínimo de participación por jugador (`cfg.minPct`, por defecto 15 % de los puntos jugados, sin pasar de su cuota): desde el inicio, quien está bajo el mínimo entra en defensa cuando su género tiene mayoría (fuera de línea fuerte), y el resto de su género se refuerza en defensa (`PARAM.COMPENSACION`); en la segunda mitad, si ya no alcanza, entra igual. Con "marcador esperado por tiempo" (`cfg.metaTiempoOn` + `cfg.metaTiempo`, botón en la pantalla de línea) el motor razona con esa meta (`metaEfectiva()`). En rotación descansan los principales (4 H y 4 M de mayor nivel), el resto lleva nota 3+ en su posición y los de menor nivel entran en parejas balanceadas acompañados de jugadores fuertes; en ataque nadie juega en una posición con nota 2+ menor que su mejor nota; los de menor nivel también pueden entrar en minoría de su género, uno a la vez y con 2 piezas fuertes de su género. En los puntos de defensa, la columna vertical prefiere defensa 4+ y el resto de la línea premia la nota de defensa (`PARAM.DEF_MIN_COLUMNA_DEFENSA`, `PARAM.PESO_DEF_EN_DEFENSA`), salvo en las defensas de "asegurar el ataque", donde ese premio es 0 para que el núcleo descanse (`PARAM.PESO_DEF_EN_ASEGURAR`); ahí y en rotación el principal sale siempre de fuera de los que descansan: si no hay nadie de nota 4+ o todos van sobre su cuota, entra uno de nota 3 (`PARAM.MARGEN_SOBRE_CUOTA`). En línea fuerte y ataque, a igual nota en la columna entra quien va más atrasado respecto de su cuota (`PARAM.PESO_CUOTA_DESEMPATE`). Ver `docs/criterio.md` secciones 8 a 16.
> - **Tiempo y cuota por tiempo (2026-12-09):** `js/criterio/tiempo.js` usa el reloj (`s.minutos`) para estimar cuántos puntos quedan en cada tiempo y el marcador final por tiempo; la cuota y el mínimo se cuentan **en cada tiempo** (urgencia `PARAM.FACTOR_URGENCIA_CUOTA`, espera máxima `PARAM.ESPERA_MAX` 4). Momentos clave (`momentosClave`: cerrar el medio, último punto del 1.er tiempo, gol de oro, cierre por tiempo) se señalan en Asistente y Coach; si el marcador está parejo, línea fuerte sin entradas forzadas. Aporte en tiempo real: `js/criterio/aporte.js` (nota 0-10). Margen de ventaja por defecto 3. Ver `docs/criterio.md` sección 17.
> - En el Tablero, la tabla **Puntos jugados** (`tablaPuntos`) cuenta la carga real de la ruta marcada: puntos de cada uno, puntos seguidos (o sin jugar) y si juega el próximo punto. Las cartas, en cambio, calculan el desgaste con la ruta más probable.

App para registrar y analizar partidos de Ultimate Frisbee. Nace en un club chileno con 9 años de trayectoria (Pro Ultimate). Meta a largo plazo: ofrecerla a la Federación Chilena de Disco Volador.

El punto de partida es `ultimate-estadistico.html`, un prototipo funcional de una sola página. Se guarda sin cambios en `prototipo/` como referencia y se migra por partes a la estructura de abajo.

## Sobre quien desarrolla

El dueño del proyecto no es programador profesional. Explicar cada paso de forma sencilla, en español, sin dar por sabido el vocabulario técnico. Preferir soluciones simples y fáciles de mantener sobre soluciones "elegantes".

## Visión: tres modalidades

> **Importante (aclarado por el usuario el 2026-10-27):** la app que estamos construyendo ahora **es la modalidad Coach**: registro detallado (líneas, pull cronometrado, pases, llamados), evaluación de jugadores y recomendador de líneas. El **Planillero** se hará después como una versión **aún más simple**, que solo registre estadísticas y controle los tiempos de juego.

### 1. Planillero (libre, sin cuenta) — pendiente, versión simplificada
- Solo registrar estadísticas básicas del partido (marcador, goles, asistencias, defensas) y controlar los tiempos (reloj, caps, medio tiempo, timeouts).
- Sin evaluación de jugadores ni recomendador.

### 2. Coach (restringido; cuentas aprobadas por el administrador) — **en construcción**
- Todo el registro del partido: línea con proporción mixta ABBA, pull (quién saca, tiempo de vuelo, dentro/fuera), recepción y pases, goles, asistencias, turnovers, defensas, llamados (equipo que llama, tipo, resolución, posesión), timeouts con cuenta regresiva.
- Evaluación **privada** de jugadores, 1 a 5 en: manejo, corte de avance, corte de gol y defensa (`js/coach/evaluacion.js`).
- Recomendador de líneas ("motor de juego") que **explica** por qué sugiere cada jugador. Todo el criterio está aislado en `js/criterio/` para pulirlo con feedback de cancha; el análisis completo está en `docs/criterio.md`. Tres criterios:
  - **Competencia:** según la zona del marcador (`zonas.js`): asegurar el ataque (empate o ganando por menos que el margen de ventaja), línea fuerte (perdiendo por menos que el margen de desventaja, o partido crucial), rotación con piezas clave (ventaja ≥ margen de ventaja, por defecto +3) y descanso de piezas clave (desventaja ≥ margen de desventaja, por defecto −6). Ajustes: modalidad (automática o fija), nivel del rival y partido crucial. Siempre asegura la columna vertical con 3 personas distintas.
  - **Amistoso:** rota, pero asegura una columna vertical de 3: un manejo, un corte de avance y un corte de gol principales (nota 4 o más).
  - **Entrenamiento:** rotación pareja (descansó el punto anterior, menos puntos jugados).
  - Siempre 7 jugadores y respetando la proporción de géneros si es mixto. En ataque pesa más lo ofensivo; en defensa, la defensa.

### 3. Jugador (restringido; piloto solo con nuestro club, acceso con código de invitación)
- Carta de jugador compartible.
- Reclamar el perfil a partir de partidos ya registrados.
- Niveles por participación y logros.
- "Kudos" solo positivos.
- **No** habrá notas públicas entre jugadores. Las valoraciones del coach nunca son visibles para jugadores.

## Decisiones técnicas

- **Idioma:** toda la interfaz en español de Chile (textos, fechas, formatos). El código y los nombres de archivo también en español cuando sea natural.
- **Primero sin conexión (offline-first):** tiene que funcionar en la cancha sin señal. Todo se guarda primero en el teléfono (IndexedDB) y se sincroniza después.
- **Tecnología:** HTML, CSS y JavaScript sin frameworks pesados ni paso de compilación. Módulos JS nativos (`<script type="module">`). Debe ser una PWA instalable (manifest + service worker).
- **Alojamiento:** gratuito, en GitHub Pages o Cloudflare Pages.
- **Más adelante:** Supabase para cuentas, roles (planillero/coach/jugador/admin) y sincronización.
- **Datos personales — Ley 21.719 (Chile):** pedir consentimiento informado, publicar una política de privacidad, permitir borrar la cuenta y los datos. Recoger solo los datos necesarios. Las valoraciones de jugadores son datos sensibles a nivel de club: privadas por defecto.
- **Pruebas locales:** con Python (`python -m http.server`). Ver la sección "Cómo probar".

## Estructura de carpetas (actual, Fase 2)

```
UltiApp/
├── CLAUDE.md                 # este archivo
├── README.md                 # descripción corta para GitHub
├── .gitignore
├── prototipo/
│   └── ultimate-estadistico.html   # original, solo referencia (no editar)
├── index.html                # página principal de la app
├── privacidad.html           # política de privacidad (borrador, Ley 21.719)
├── manifest.webmanifest      # nombre, íconos y colores para instalar la app
├── sw.js                     # service worker (debe estar en la raíz)
├── css/
│   ├── base.css              # colores (claro/oscuro), tipografía
│   └── componentes.css       # botones, tarjetas, marcador, pestañas
├── icons/                    # íconos PNG con el escudo Húsares (diseño UX, 2026-10-29)
├── img/                      # escudo Húsares (husares.png grande, husares-escudo.png chico)
├── herramientas/
│   └── generar_iconos.py     # creaba los íconos genéricos del disco (ya reemplazados por el escudo)
└── js/
    ├── app.js                # arranque: conecta botones, dibuja, registra el service worker
    ├── almacen.js            # datos guardados: cfg, plantel, partido (localStorage 'ufs-v1')
    ├── ui.js                 # estado temporal de la pantalla (no se guarda)
    ├── coach/
    │   └── evaluacion.js     # evaluación 1-5 de jugadores (privada, no se exporta)
    ├── criterio/             # MOTOR DE JUEGO (ver docs/criterio.md)
    │   ├── parametros.js     # todos los números ajustables del motor
    │   ├── zonas.js          # marcador → modalidad (asegurar ataque, línea fuerte, rotación, descanso)
    │   ├── metricas.js       # nivel de jugador, métricas de línea, análisis del plantel
    │   └── recomendador.js   # arma la línea de 7 y explica cada elección
    ├── modelos/
    │   ├── partido.js        # derive() (eventos → marcador y estadísticas), reloj, caps, ABBA
    │   ├── historial.js      # partidos guardados (store.historial), holds/breaks, agregados del Dashboard
    │   ├── jugador.js        # buscar y mostrar jugadores
    │   └── eventos.js        # tipos de llamado, resoluciones, describe(evento)
    ├── planillero/
    │   ├── render.js         # dibuja la pestaña activa, ventanas y avisos
    │   ├── encabezado.js     # escudo, encabezados con marca e íconos de la barra inferior
    │   ├── controles.js      # qué hace cada botón (data-a="...")
    │   ├── acciones.js       # agregar / deshacer eventos
    │   ├── reloj.js          # reloj del partido y pantalla encendida
    │   ├── marcador.js       # encabezado con puntaje, reloj, cap y timeouts
    │   ├── juego.js          # pestaña Partido (elige la pantalla según la fase)
    │   ├── linea.js          # elegir línea, ABBA y línea sugerida
    │   ├── pull.js
    │   ├── llamados.js
    │   ├── resumen.js        # resumen del partido en curso (se muestra dentro del Dashboard)
    │   ├── dashboard.js      # pestaña Dashboard: este partido / historial (récord, hold, break, tendencia, ranking)
    │   ├── ajustes.js        # Nuevo partido (sin partido) y Ajustes (con partido, desde el engranaje del marcador)
    │   └── plantel.js        # pestaña Plantel (visión, convocados, edición, carga por texto)
    └── util/
        ├── formato.js        # esc(), fmt(), nombres de archivo
        └── exportar.js       # CSV de estadísticas y eventos
```

Las pantallas del partido están en `js/planillero/` por razones históricas, pero hoy forman la modalidad Coach. Cuando se haga el Planillero simplificado, conviene reorganizar las carpetas. Más adelante se agregará `js/jugador/` (carta, logros, kudos).

### Pestaña Partido: reglas de diseño (pedidas por el usuario)

- **Nunca desplazar:** cada pantalla cabe completa en el alto del teléfono (`#app.full`, `.scr`, grillas que se estiran). Probar en 375×667.
- **Secuencial:** solo se muestran las acciones posibles en cada momento: línea → pull → ¿quién recoge? → pases / gol / throwaway / drop / stall → (turnover) → defensa (block, error rival, gol rival). Llamado y timeout siempre a mano en la barra inferior.
- **Línea:** arriba ATAQUE/DEFENSA y proporción (si es mixto). Máximo 7; aviso si hay menos de 7 o la proporción no calza. "Sugerir" siempre completa 7.
- **Pull:** quién saca se deduce (en el punto 1 parte en DEFENSA y se cambia manteniendo presionado el cuadro ATAQUE/DEFENSA de la pantalla de línea, que cambia `game.firstOffense`; en otros puntos ese gesto corrige solo ese punto con `game.offenseFix`; luego saca quien anotó; en la 2.ª mitad recibe quien sacó primero). Mi equipo: ¿quién saca? → cronometrar (tocar al soltar, luego tocar cualquier parte) → dentro/fuera. Rival: no se cronometra. Al elegir dentro/fuera pasa solo al juego.
- **Reloj:** parte al soltar el primer pull (`game.start`), no se pausa, se congela al terminar (`game.finishedAt`).
- **Timeout:** cuenta regresiva de `cfg.toSecs` segundos sin detener el reloj; no se permiten más que `cfg.timeouts` por equipo.
- **Jugadores en pantalla:** nombre abreviado a 3 letras en grande ("Rod"), número chico debajo (`htmlBoton` en `js/modelos/jugador.js`).
- **Género:** en pantalla H = hombre y M = mujer. Internamente sigue 'M' = hombre y 'F' = mujer (datos antiguos). Colores: `--hom` (petróleo) y `--muj` (fucsia), con texto blanco.
- **Proporción:** el cuadro toma el color del género que predomina y se cambia solo manteniendo presionado 1 segundo (en el punto 1 cambia `cfg.startRatio`, la proporción con que parte el partido; después, solo la del punto).
- **Línea sugerida al instante:** al llegar a cada punto nuevo la línea ya viene sugerida (`resugerir` en `linea.js`); el usuario cambia si quiere y confirma. Si la línea sigue igual a la sugerida, cambiar ataque/defensa, proporción o marcar un lesionado vuelve a sugerir; si se cambió a mano, se respeta.
- **Orden de jugadores en el partido:** primero mujeres y luego hombres, cada grupo por número (`porGenero` / `ordenIds` en `jugador.js`), en la línea, pull, pases, elegir jugador y cambios. El Plantel y las tablas siguen por número.
- **Barra inferior:** 3 pestañas con ícono: Plantel, Partido (o "Nuevo partido" si no hay partido) y Dashboard. Ajustes ya no es pestaña: sin partido, las reglas están en Nuevo partido; con partido, se abren desde el engranaje del marcador (`ui.view = 'ajustes'`). Segunda propuesta UX, incorporada el 2026-10-29.
- **Equipos y ramas del club:** `EQUIPOS` en `almacen.js` = Húsares Mix (mixto), Húsares Open (open) y Husarex (master +32, open), más "otro equipo" con nombre libre (`cfg.equipo`). Cada jugador tiene `ramas` (puede ser varias). Al elegir equipo se convoca a quienes juegan en esa rama (`aplicarCategoria`); con "otro", según el género de la categoría. En la carga por texto las ramas se escriben como `mix`, `open`, `husarex` (o `hx`).
- **Historial y Dashboard:** al terminar un partido (o cerrarlo con puntos) se guarda una copia completa en `store.historial` (eventos, reglas y jugadores), en localStorage. "Descartar" lo borra sin guardar. Con muchos partidos podría acercarse al límite de localStorage (~5 MB): por eso sigue pendiente pasar a IndexedDB.
- **Línea:** solo convocados; cada botón muestra puntos y minutos jugados ("3p 6'"). Con 7 marcados, el lugar de "Sugerir" muestra la tarjeta de la línea (nivel, mejor manejo/avance/gol, desgaste).
- **Plantel (pestaña propia):** visión de la evaluación (puntaje global, por posición, ranking, alertas), convocados y no convocados (deslizar a la derecha para cambiar; la categoría femenino/open marca sola al otro género), edición al tocar, carga por texto `36 Enzo H man5 av5 gol3 def3` y copia de respaldo en el mismo formato. Campos por jugador: `noConv`, `noConvAuto` (marcado por la categoría).
- **Tipo de partido:** `cfg.division` = mixto / open / femenino; `cfg.mixed` se mantiene sincronizado (true solo en mixto).
- **Medio tiempo:** `cfg.halfMode` = first (lo que ocurra primero) / points / time.
- **Llamado:** pantalla completa con 4 pasos numerados (qué equipo llama, tipo, resolución, posesión). No se registra el jugador que llama.

### Identidad visual (propuesta UX Húsares, aceptada el 2026-10-29)

- Colores en `css/base.css`: `--us` naranja Húsares (nuestro equipo), `--them` grafito (rival), `--warn` ámbar (avisos, separado del rival), `--acc` ámbar de acento. No reutilizar `--them` para avisos.
- Letras: Teko (`--display`, clase `.num-d`) para marcador, reloj y títulos; Barlow para el texto; botones grandes en mayúsculas.
- El escudo solo aparece si el equipo se llama "Húsares" (`esHusares()` en `encabezado.js`), para que la app siga sirviendo a otros clubes.
- Nuevo partido: tarjeta "Preparar partido" en 3 pasos (equipo, quiénes juegan, rival; el primer pull y la proporción inicial se eligen en la pantalla de línea), reglas plegables (`ui.abiertos`) y botón "Crear partido" fijo abajo.
- Las entregas de la diseñadora llegan como ZIP con la app completa: compararlas con la versión desde la que partió (no sobrescribir), combinar en tres vías y no tomar su CLAUDE.md si viene desactualizado.
- Primer uso guiado: sin jugadores, la app abre en Partido con "Armar plantel".
- Resumen: destacados (goles, asistencias, blocks) y columna de nombres fija en la tabla.
- Plantel: copiar como texto con desplegable (plantel completo, convocados o no convocados), formato con ramas y evaluación.

Cómo funciona: toda la pantalla se dibuja como texto HTML en `render()`. Cada botón tiene `data-a="accion"` y `controles.js` decide qué hacer. Tras cada cambio se guarda (`save()`) y se vuelve a dibujar (`render()`).

Principio de datos: un partido es una **lista ordenada de eventos** (line, pull, pickup, pass, goal, themGoal, throwaway, drop, stall, block, themTurn, call, timeout, end). El marcador y las estadísticas se calculan con `derive()` a partir de esa lista. Así es fácil deshacer, revisar un partido y sincronizar después con Supabase. Los nombres internos de eventos y campos siguen en inglés como en el prototipo, para no romper datos ya guardados.

Pendiente: pasar de localStorage a IndexedDB cuando se guarden varios partidos (historial).

## Al agregar o renombrar archivos

Agregar el archivo nuevo a la lista `ARCHIVOS` de `sw.js` y subir `VERSION`. Si no, la app no lo tendrá sin conexión.

## Cómo probar

- En el PC, desde la carpeta del proyecto: `python -m http.server 8000 --bind 0.0.0.0` y abrir `http://localhost:8000`. No abrir `index.html` con doble clic: los módulos JS y el service worker no funcionan con `file://`.
- En el teléfono (misma wifi): `http://<IP-del-PC>:8000` (la IP sale con `ipconfig`, línea "Dirección IPv4"). Por ser `http` y no `https`, el teléfono **no** activa el service worker ni deja instalar la app; sirve para ver la interfaz. Para probar instalación y modo sin señal, usar la versión publicada en GitHub Pages (https).
- En `localhost` el service worker trae siempre la versión nueva de internet (para ver cambios al recargar). En la versión publicada usa primero la copia guardada: al cambiar cualquier archivo, subir `VERSION` en `sw.js` para que los teléfonos reciban la actualización.
- El navegador integrado de Claude no permite service workers; para revisar el modo sin conexión usar Chrome o Edge (F12 → Application → Service workers).

## Fases

1. Planificación, CLAUDE.md, estructura, repositorio git. ✅
2. Migrar el prototipo a la estructura PWA, sin conexión. ✅ (publicada en GitHub Pages: https://enlafase.github.io/UltiApp/)
3. **(actual)** Modalidad Coach: registro secuencial, evaluación, motor de juego. Probar en partidos reales y pulir `js/criterio/` con ese feedback.
4. Planillero simplificado (solo estadísticas y tiempos).
5. Supabase: cuentas, roles, sincronización, consentimiento y borrado de cuenta. Historial de partidos (IndexedDB).
6. Modalidad Jugador (piloto con el club).
