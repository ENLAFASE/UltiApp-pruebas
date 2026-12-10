# Criterio de sugerencia de líneas ("motor de juego")

Este documento explica cómo decide la app qué línea sugerir, en el criterio **Competencia**. El código está separado en `js/criterio/` para poder pulirlo con el feedback de la cancha:

| Archivo | Qué contiene |
|---|---|
| `parametros.js` | **Todos los números ajustables** (notas, pesos, márgenes, castigos por desgaste). Se cambian aquí sin tocar el resto. |
| `zonas.js` | Qué modalidad aplica según el marcador. |
| `metricas.js` | Cómo se mide un jugador, una línea y el plantel. |
| `recomendador.js` | Cómo se arma la línea de 7 en cada modalidad. |

## 1. El árbol de marcadores

Un partido a 15 tiene **225 marcadores en juego** (de 0-0 a 14-14). Los marcadores finales (15-x o x-15) no necesitan sugerencia. Desde cada marcador solo hay dos caminos: anotamos nosotros o anota el rival.

Lo que importa para decidir la línea no es el marcador exacto, sino tres cosas:

1. **La diferencia** (nosotros − rival): ¿vamos cómodos, parejos o abajo?
2. **El momento**: inicio (menos de 4 puntos jugados), medio o **cierre** (algún equipo a 3 o menos de ganar).
3. **El contexto**: nivel del rival y si el partido es crucial.

Con eso, el árbol se agrupa en **cuatro zonas**:

| Zona | Cuándo (ajustes por defecto) | Qué hace |
|---|---|---|
| **Asegurar el ataque** | Empate o ventaja menor que el margen de ventaja (+1 y +2 con el margen +3), también al cierre | En **ataque**: la mejor línea ofensiva para no perder el punto. En **defensa**: descansa el núcleo ofensivo para el próximo ataque. |
| **Línea fuerte** | Desventaja menor que el margen de desventaja (−1 a −5), o partido crucial | La mejor combinación, en ataque o en defensa. |
| **Rotación con piezas clave** | Ventaja de **+3** (margen de ventaja) o más | La estructura (manejo, corte de avance, corte de gol) con piezas clave; el resto, minutos para jugadores de menor nivel. |
| **Descanso de piezas clave** | Desventaja de **−6** o más | Descansan las piezas clave; se busca el mejor manejo disponible fuera de ellas. |

Con los ajustes por defecto (rival similar, no crucial), los 225 marcadores se reparten así: **42** asegurar el ataque, **60** línea fuerte, **78** rotación y **45** descanso. El mapa en **Ajustes → Criterio** muestra esta división con los ajustes actuales, orientado igual que el tablero de Cartas: cada gol nuestro avanza a la derecha y cada gol rival hacia abajo.

**Cambio del 10 de diciembre:** se quitó la regla "cierre parejo → línea fuerte" (empate o +1 con alguien a 3 o menos de ganar). Ahora la zona depende solo de los márgenes. Los puntos decisivos con marcador estrecho (gol de oro, cerrar el medio, último punto antes del medio por tiempo, cierre por tiempo) siguen yendo con línea fuerte como **momentos clave** (sección 17).

### Ajustes que mueven las zonas

- **Margen de ventaja** (+3) y **margen de desventaja** (−6): se cambian en Ajustes.
- **Rival mayor**: el margen de ventaja sube +2 (no se relaja tan pronto).
- **Rival menor**: el margen de ventaja baja 1.
- **Partido crucial**: el margen de ventaja sube +2, **nunca** se da descanso a las piezas clave y, sin ventaja amplia, siempre es línea fuerte.
- Desde el 10 de diciembre estos ajustes **corrigen el número escrito** en "Margen de ventaja" al cambiar el nivel del rival o marcar "crucial" (por ejemplo, de similar a mayor: +3 pasa a +5). Antes se sumaban por detrás y el mapa no calzaba con el número escrito. El motor aplica siempre el margen que se ve.
- **Modalidad fija**: "Asegurar el ataque" o "Línea fuerte" reemplaza la elección automática, pero los márgenes se siguen aplicando.

## 2. Ataque y defensa dentro del árbol

En Ultimate saca el pull quien anotó. Por eso:

- Después de **anotar nosotros**, el punto siguiente es de **defensa**.
- Después de **anotar el rival**, el punto siguiente es de **ataque**.
- Si los dos equipos "mantienen el saque" (cada uno anota cuando recibe), se alterna ataque–defensa.
- Si **quebramos** (anotamos en defensa), volvemos a defender. La línea de defensa puede jugar varios puntos seguidos, y ahí el desgaste importa: el motor castiga cada punto seguido desde el segundo.
- En el **medio tiempo** se invierte: recibe quien sacó el primer pull.

Empezar en ataque o en defensa no cambia la zona (la zona depende del marcador). Sí cambia **qué línea** se arma dentro de la zona:

- En "Asegurar el ataque", un punto de ataque usa la mejor línea ofensiva, y uno de defensa deja descansar a esa línea.
- En las otras zonas, el nivel de cada jugador se calcula distinto: en ataque pesa más lo ofensivo y en defensa, la defensa.

## 3. Proporción de géneros (mixto)

Con la regla ABBA, la proporción cambia cada dos puntos, **sin importar** si se ataca o se defiende. Así, en un partido aparecen las cuatro combinaciones: ataque con 4H, ataque con 4M, defensa con 4H y defensa con 4M. Por eso el motor:

- Calcula las **piezas clave por género** (el mejor 35 % de hombres y de mujeres), para que siempre haya piezas clave de ambos.
- Arma la línea respetando los cupos del punto (por ejemplo, 3H y 4M) también cuando asegura la estructura.
- Si todos los buenos manejos son de un solo género, la pestaña **Plantel** lo avisa: en los puntos con menos cupos de ese género, el manejo puede quedar débil.

## 4. Estructura y desgaste

- **Estructura**: en Competencia y Amistoso, cada línea lleva un manejo, un corte de avance y un corte de gol buenos (nota 4 o más, o la mejor disponible). Cada rol lo cubre **una persona distinta**.
- **Desgaste**: puntos jugados, minutos jugados (desde el pull hasta el gol de cada punto) y puntos seguidos. Se ve en cada botón de jugador ("3p 6'") y en la tarjeta de la línea.

## 5. Qué falta pulir (con feedback de cancha)

- Ajustar en `parametros.js` los pesos y castigos según cómo se sientan las sugerencias en partidos reales.
- Considerar el **tiempo** (cap blando y duro) además del marcador: con poco tiempo, una ventaja de +2 vale más.
- Diferenciar el "núcleo ofensivo" de la "línea de defensa" a partir de los resultados reales de cada línea (holds y breaks).
- Registrar el nivel del rival por partido (hoy es un ajuste general).

## 6. Cartas de juego (tablero de marcadores)

El partido se puede ver como un tablero: la ficha de nuestro equipo parte en 0-0; cada gol nuestro la mueve a la derecha y cada gol rival, hacia abajo, hasta que sale del tablero (ganamos por la derecha, perdemos por abajo).

- Con meta 15 y sin permitir más de 6 goles seguidos de un mismo equipo hay **142.866.705 rutas** (36,9 millones solo hasta 14-14). Imposible de imprimir.
- Pero para el motor, dos rutas que llegan al mismo marcador **de la misma forma** son equivalentes. La línea depende de:
  - el **marcador** → zona (asegurar ataque, línea fuerte, rotación, descanso);
  - el **n.º de punto** → proporción ABBA;
  - **quién anotó el último gol** → si el próximo punto es de ataque o de defensa (y el medio tiempo);
  - la **racha** (goles seguidos del mismo equipo) → cuántos puntos seguidos lleva la línea del mismo tipo.
- Eso reduce todo a **1.769 situaciones** en **205 marcadores** alcanzables (máximo 12 por marcador). Una carta por marcador, con una fila por cada forma de llegar.
- Lo único que sí depende de la ruta completa es el desgaste acumulado (puntos jugados por cada uno): se estima siguiendo la **ruta más probable** hasta cada situación.
- Pendiente: probar en cancha si conviene sumar el tiempo (cap) como variable de las cartas.

## 7. Posiciones y máximo de puntos seguidos (2026-11-21)

- **Posiciones:** toda línea, en ataque y en defensa, lleva **3 manejos, 2 cortes de avance y 2 cortes de gol**. Primero se eligen los 3 principales (la columna vertical) y después se llenan los otros 4 puestos con el criterio de la zona más la nota en esa posición. Los manejos deben tener perfil de manejador (nota 3 o más).
- **Máximo de puntos seguidos:** en todas las zonas del marcador (desde el 2026-11-21, cambio B), quien llegó al máximo descansa un punto (por defecto 4; se cambia en Ajustes y en las Cartas). Si por cansancio no queda nadie de nivel para la columna vertical o el 3.er manejo, juega igual uno de los cansados y el motivo lo indica. Con planteles normales (14 o más) eso no ocurre; con 9 o 10 jugadores sí, a veces.
- **Asegurar el ataque en defensa:** la columna vertical se elige entre los buenos (nota 4 o más), rotando entre ellos; no siempre entran los mejores. El núcleo ofensivo descansa cuando hay alternativa buena.

## 8. Reparto según la evaluación (cambios A + B + C, 2026-11-21)

Una simulación de miles de partidos (con fin por tiempo en 12, 13, 14 o 15 y mitad ganados, mitad perdidos) mostró que el motor respetaba el orden por nivel, pero los de nota baja casi no jugaban, los especialistas jugaban mucho más que los parejos de su misma nota y había rachas de hasta 10 puntos seguidos. Se aplicó:

- **A · Equidad** (`PARAM.EQUIDAD = 0.15`): cada jugador tiene una *cuota* de puntos proporcional a su nivel general, dentro de su género si es mixto (3,5 cupos por género en promedio). Quien va atrasado respecto de su cuota recibe un pequeño empujón al llenar cada puesto (0,15 por punto de atraso).
- **B · Máximo en todas las zonas:** el máximo de puntos seguidos vale también en rotación y descanso de piezas clave.
- **C · Menos peso a la posición** (`PARAM.PESO_POSICION` de 0,5 a 0,25): la nota general pesa más que la nota en la posición.

Resultado con el plantel Mixto de Húsares (16): la distancia promedio a la cuota bajó de 11,8 a 8,4 puntos de %, la racha máxima de 10 a 4, y los partidos ganados (modelo donde una línea mejor anota más) de 54 % a 50 %. Quedan pendientes de decidir: tope duro (descanso obligado al doble del máximo, para planteles de 8), subir la equidad a 0,30, un mínimo de participación y el marcador esperado por tiempo para el cierre.

## 9. Equidad 0,30, mínimo de participación y marcador esperado (2026-11-21)

- **Equidad** sube a `PARAM.EQUIDAD = 0.30`.
- **Mínimo de participación** (`cfg.minPct`, por defecto 15 % de los puntos; 0 = sin mínimo; en Ajustes y en las Cartas). Desde 2026-12-04 es un **porcentaje** y no una cantidad fija de puntos: en cada punto, cada jugador debería llevar al menos ese % de los puntos jugados hasta ahora (contando el que viene), redondeado hacia abajo. Así, en un partido corto (viento) el mínimo baja solo y un jugador de nivel bajo no termina jugando sobre su cuota por culpa del mínimo. Además el mínimo de cada jugador nunca supera su cuota (el % que le toca según su nivel). Quien va bajo el mínimo entra en un puesto fuera de la columna vertical (prefiere avance o gol; manejo solo con nota 3+), de preferencia en defensa; en la segunda mitad, si la deuda ya no alcanza, entra igual.
- **Marcador esperado por tiempo** (`cfg.metaTiempoOn`, `cfg.metaTiempo`, por defecto 12): si está activado, el motor razona con esa meta (`metaEfectiva()` en `zonas.js`) para el cierre ("línea fuerte") y para el mínimo. Se activa o desactiva durante el partido con el botón "a 15 / ⏱ a 12" de la pantalla de línea, y el número se cambia en Ajustes.

Simulación con el plantel Mixto de Húsares (16; 2.000 partidos por versión, fin por tiempo en 12-15):

| Versión | Distancia a la cuota | Racha máx. | Peor caso bajo 2 pts | Papalote | Ganados* |
|---|---|---|---|---|---|
| Original | 12,4 pp | 12 | 93,5 % | 0,6 pts | 52,0 % |
| A + B + C (0,15) | 8,8 | 4 | 83,2 % | 0,6 | 53,2 % |
| + equidad 0,30 | 6,8 | 4 | 84,1 % | 0,5 | 52,2 % |
| + mínimo 2 | 6,2 | 4 | 0,5 % | 2,2 | 49,6 % |
| + marcador esperado | 6,1 | 4 | 0 % | 2,2 | 49,1 % |

\* modelo donde una línea con mejor nivel anota un poco más seguido (margen ±1 punto). Con el marcador esperado, los puntos de Papalote en los últimos 3 del partido bajan de 24 % a 14 %. Pendiente: preferir cumplir el mínimo en puntos de rotación o de defensa antes que con el partido apretado.

## 10. Cómo se cumple el mínimo: oportunidades en defensa (2026-11-21)

Antes el mínimo se cumplía desde la segunda mitad en cualquier punto, y los de menor nivel entraban tarde (Papalote, mediana del primer punto: 13) y muchas veces con el partido apretado (41 %). Ahora:

1. **Oportunidad, desde el inicio:** en un punto de **defensa** en que el género del jugador tiene **mayoría** (4 hombres o 4 mujeres; en open, cualquier defensa) y fuera de "línea fuerte", entra uno de los que están bajo el mínimo: el de menor nivel. El resto de su género se elige sumando `PARAM.COMPENSACION × (nivel en defensa − 3)` (por defecto 1,0), para compensar su entrada.
2. **Urgencia, en la segunda mitad:** si la deuda × 2 ≥ los puntos que quedan como mínimo (con `metaEfectiva`), entran aunque no sea el punto ideal.

Simulación (plantel Mixto, 2.000 partidos): Papalote pasa de 34 % a 79 % de sus puntos en defensa con 4 hombres, de 42 % a 16 % con el partido apretado y su primer punto (mediana) del 13 al 4. Con compensación, la defensa promedio de los hombres que lo acompañan sube de 3,11 a 3,50. Todos siguen llegando al mínimo; los partidos ganados quedan dentro del margen de error (52,0 % → 50,8 %, ±1).

## 11. Rotación con descanso de principales, posición natural y parejas (2026-11-23)

- **Rotación** (ganando por el margen de ventaja o más): descansan los **principales** (los 4 hombres y 4 mujeres de mayor nivel general, `PARAM.PRINCIPALES_GENERO`; en open, los 7 mejores). La columna vertical (manejo, avance y gol con nota 4+) sale de los demás si hay quién; si no, de un principal. El resto de la línea se completa con nota 3+ en su posición (`PARAM.NOTA_MIN_POSICION_ROTACION`), dando minutos a los de nivel medio hacia abajo; un principal solo entra si falta (`PARAM.CASTIGO_PRINCIPAL_ROTACION`).
- **Parejas:** los de menor nivel = fuera de los principales y sin ninguna nota 4+ en manejo, avance o gol (hasta 4 por género, `PARAM.PAREJAS_BAJOS`). Se arman 2 parejas lo más parejas posible entre sí (suma de nivel general). En rotación, cuando su género tiene mayoría en el punto (4 de 7), entra una pareja junta y el resto de su género se elige por nivel (refuerzo). Las parejas se turnan.
- **Posición natural en ataque:** en puntos de ataque, cada jugador va de preferencia a la posición en que tiene su mejor nota (manejo, avance o gol). Si tiene empate en su mejor nota, puede ir a cualquiera de esas. En la columna vertical se prefiere a quien calza; al completar se castiga jugar fuera (`PARAM.CASTIGO_FUERA_POSICION`).
- La compensación del mínimo de participación usa ahora el nivel del tipo de punto (ataque o defensa).

Simulación (plantel Mixto de Húsares, 2.000 partidos): en rotación, los principales por línea bajan de 4,3 a 2,8 (hombres de 2,2 a 1,0; mujeres de 2,1 a 1,8, porque solo hay 2 mujeres fuera de las principales). Las parejas Papalote + Max y Milton + Moska entran en 18 % y 20 % de los puntos de rotación. En ataque, los jugadores fuera de su mejor posición bajan de 14,5 % a 3,2 %. Partidos ganados sin cambio (50,8 % → 51,3 %, ±1).

## 12. Posición con margen de 2 y menor nivel también en minoría de género (2026-11-26)

- **Fuera de posición** = su nota en esa posición es 2 o más puntos menor que su mejor nota de ataque (`PARAM.DIF_FUERA_POSICION`). Con 1 punto de diferencia (Gigo: gol 4, avance 3) puede jugar en cualquiera de las dos.
- **Menor nivel en minoría de su género:** además de entrar con mayoría de su género (pareja en rotación, o en defensa por el mínimo), ahora pueden entrar uno a la vez en puntos en que su género es minoría (3 de 7), siempre con la columna vertical asegurada y con los otros 2 de su género elegidos entre los más fuertes ("Pieza fuerte que acompaña a los de menor nivel").

Simulación (plantel Mixto, 2.000 partidos): Gigo vuelve de 37,6 % a 40,0 % del partido (cuota 43,7 %); jugadores en ataque con 2+ puntos bajo su mejor nota: 0,1 %. Papalote entra en puntos de 3 hombres en 26 % de sus puntos (antes 10 %), y en 98 % de sus puntos lo acompañan 2 o más hombres claramente más fuertes. Distancia a la cuota: 6,8 → 6,2 puntos de %. Partidos ganados: 51,3 % → 50,1 % (±1).

## 13. Parámetros en un solo lugar (2026-11-26)

Todos los números que usa el motor están ahora en `js/criterio/parametros.js`, agrupados en 10 bloques (reglas básicas, evaluación, nivel, posiciones, reparto, zonas, desgaste, asegurar el ataque, rotación, descanso de piezas clave). Se movieron ahí los que estaban escritos en el código (premios por descanso en refuerzo y columna vertical, nota media de referencia, factor de urgencia del mínimo, acompañantes fuertes, núcleo ofensivo, castigos de la zona de descanso). Se comprobó con la simulación que el motor sugiere exactamente las mismas líneas que antes.

## 14. Defensa que premia la defensa (2026-12-04)

Las simulaciones con el plantel del 4 de diciembre mostraron que la defensa la jugaban los manejos y avances, no los mejores defensores (Kevin y Moska, defensa 2, jugaban más de la mitad de los puntos de defensa; Gigo, defensa 5, solo un tercio). La causa: la columna vertical (manejo, avance y gol con nota 4+) se elegía sin mirar la nota de defensa.

En los puntos en que defendemos:
- **Columna vertical:** entre los buenos en la posición (nota 4+), se prefiere a quien tiene defensa 4+ (`PARAM.DEF_MIN_COLUMNA_DEFENSA`), si hay alguno.
- **Resto de la línea:** cada jugador suma 0,5 por cada punto de defensa sobre 3 (`PARAM.PESO_DEF_EN_DEFENSA`).

Se mantienen 3 manejos, 2 avances y 2 gol. Resultado simulado: la distancia promedio a la cuota baja de 6,0 a 4,2 puntos de %, la defensa promedio de la línea sube de 3,3 a 3,6 y los partidos ganados no cambian.

**Ajuste del 2026-12-09 (opción F):** en las defensas de "asegurar el ataque" el premio a la defensa del resto de la línea es 0 (`PARAM.PESO_DEF_EN_ASEGURAR`); la columna vertical sigue prefiriendo defensa 4+. Motivo: con el premio, los del núcleo ofensivo que defienden bien (Julia y Katie, defensa 5) jugaban el 87 % de esas defensas en vez de descansar, y los de menor nivel en la línea bajaban de 3,4 a 2,65 de 7 (Lesly de 83 % a 39 % de esas defensas). Con F: 3,0 de 7, el núcleo vuelve a descansar (6,45 de 7 en la línea de ataque siguiente) y Gigo sigue en su cuota. Contra rival similar se gana 49,0 % (actual 50,7 %, sin preferencia 46,6 %), con un simulador que usa el nivel de defensa en los puntos de defensa.

## 15. Sobrecuota en las defensas de "asegurar el ataque" (2026-12-09)

Con el plantel de diciembre, Moska jugaba el 37 % de los puntos con una cuota de 27 %. Causa: jugaba el 100 % de las defensas de "asegurar el ataque" como avance principal. Ahí descansa el núcleo ofensivo y la columna vertical se arma con buenos (nota 4+) de fuera del núcleo, y él era el único hombre de fuera del núcleo con avance 4. El máximo de puntos seguidos no lo frenaba porque no había reemplazo de su nota.

Regla (solución B): en esas defensas, si todos los buenos de fuera del núcleo en una posición van sobre su cuota (jugar el punto los dejaría más de `PARAM.MARGEN_SOBRE_CUOTA` = 1 punto sobre su ritmo según su nivel), entra como principal alguien de nota 3 de fuera del núcleo que no vaya sobre su cuota. El motivo lo explica ("el de nota 4 de fuera del núcleo descansa: va sobre su cuota").

Resultado simulado (4.500 partidos por nivel de rival, 3 semillas): Moska 36,6 % → 28,6 %, distancia promedio a la cuota 4,3 → 3,7, sin cambios en partidos ganados ni en el descanso del núcleo. Se descartaron A (lo reemplaza alguien del núcleo: el núcleo deja de descansar) y C (la columna rota siempre con nota 3+: más juego para los de menor nivel, pero principales de nota 3 en todas esas defensas).

**Extensión B2 (2026-12-09, plantel con Moska avance 3):** al bajar Moska a avance 3 no quedó ningún hombre de fuera del núcleo con avance 4, y la regla general ("si fuera del núcleo no hay nadie bueno, se usa igual a alguien del núcleo") ponía a Enzo, Ale o Diego de avance principal en esas defensas (Enzo jugaba el 45 % de ellas). Ahora, en las defensas de "asegurar el ataque", el principal sale siempre de fuera del núcleo: nota 4+ si hay alguno que no vaya sobre su cuota; si no, nota 3 (de preferencia alguien que no vaya sobre su cuota). Resultado simulado con el plantel nuevo: el núcleo en esas defensas baja de 2,86 a 2,27 de 7, los de menor nivel suben de 2,26 a 2,94 de 7 y la distancia a la cuota baja de 5,4 a 4,6; contra rival similar se gana 47,5 % (antes 51,1 %). Con el plantel anterior da los mismos resultados que B.

## 16. Más cerca de la cuota (2026-12-09)

Con el plantel del 9 de diciembre (Moska avance 3) la distancia promedio a la cuota era 4,6 puntos de %: Max (−13), Milton (−9) y Moska (−8) bajo su cuota; Diego, Enzo y Kevin (+9) y Gaviota (+5) sobre ella. Causas: en rotación la columna vertical se armaba con los pocos de nota 4+ que no son principales (Gaviota jugaba el 91 % de las defensas de rotación, Kevin el 78 %), y en línea fuerte y ataque, entre los de igual nota, la columna elegía al más descansado sin mirar la cuota (Diego, Enzo y Ale jugaban casi todos esos puntos).

Tres ajustes:
1. **Regla de la columna por cuota también en rotación:** como en las defensas de "asegurar el ataque", el principal sale de fuera de los que descansan (principales) y, si los de nota 4+ van sobre su cuota o no hay, entra uno de nota 3 que no lo esté.
2. **Equidad 0,30 → 0,60** (`PARAM.EQUIDAD`).
3. **Desempate por cuota** en la columna de línea fuerte y ataque: a igual nota en la posición, entra quien va más atrasado respecto de su cuota (`PARAM.PESO_CUOTA_DESEMPATE`), antes que el más descansado. Siempre gana la mejor nota.

Resultado simulado (4.500 partidos por nivel de rival, 3 semillas): distancia 4,6 → 2,6; Diego 52 % → 44,5 % y Enzo 50 % → 44 % (cuotas 43 % y 41 %); Max 14,5 % → 22 %, Moska 17 % → 21 %, Milton 13 % → 17 %. Partidos ganados sin cambio (rival similar 47,5 % → 49,0 %) y el núcleo sigue descansado para el ataque. Con el plantel anterior: 3,7 → 2,3. Un mínimo de participación de 20 % (en Ajustes) lo baja a 2,3.

Pendiente: Kevin (+6) y Max (−5). La cuota se calcula con el nivel general, pero la línea necesita 3 manejos: Kevin (manejo 5, nivel general bajo) hace más falta de lo que dice su cuota; Max no tiene nota 4 en ninguna posición. Preguntar al cuerpo técnico si la cuota debería considerar la posición.

## 17. Tiempo de juego, cuota por tiempo, momentos clave y aporte (2026-12-09)

**¿Usaba el motor el tiempo de juego?** Hasta ahora, casi nada. El motor razonaba con el marcador; el reloj solo entraba si el coach activaba a mano "Se espera terminar por tiempo" (`cfg.metaTiempo`). Los minutos jugados se mostraban en pantalla, pero el motor no los usaba. El simulador tampoco tenía minutos: imitaba el fin por tiempo con un tope de puntos al azar (15 a 27).

**Ahora** (`js/criterio/tiempo.js`, `situacionTiempo`):
- Con el reloj (`s.minutos`, que calcula `derive()`), el motor sabe en qué tiempo va, el ritmo del partido (minutos por punto; 4,3 al inicio, `PARAM.MIN_POR_PUNTO`) y cuántos puntos quedan, aprox., para cerrar ese tiempo: por marcador (a 8 o a 15) o por reloj (50' o 100'), lo que llegue primero.
- Si hay duración total (`cfg.hardCap`), estima a qué marcador se llegará cuando se cumpla el tiempo, y con eso adelanta el cierre del partido (en pantalla, "⏱ ~13"). Si el coach fijó el marcador a mano, se respeta.
- Desgaste por minutos: además de los puntos seguidos, resta un poco por cada minuto seguido en cancha sobre 7 (`PARAM.MIN_RACHA_LARGA`, `PARAM.CASTIGO_MINUTO`).

**Cuota en cada tiempo.** La cuota (proporcional al nivel, dentro del género) ahora se cuenta por separado en el 1.er y en el 2.º tiempo; en la segunda mitad se parte de cero. Además:
- Quien va bajo su cuota del tiempo y, con los puntos que quedan, ya no la alcanzaría si sigue esperando, entra (`PARAM.FACTOR_URGENCIA_CUOTA` 2).
- Quien va bajo su cuota y lleva 4 puntos seguidos sin jugar en ese tiempo, entra (`PARAM.ESPERA_MAX` 4).
- El mínimo de participación (`cfg.minPct`) también se cuenta por tiempo, y su urgencia ya no espera la segunda mitad.

**Momentos clave** (`momentosClave`), señalados en Asistente y Coach (pantalla de línea y antes del pull), con el texto completo en "¿Por qué?":
- *Punto para cerrar el medio:* alguien está a un gol de 8.
- *Último punto del 1.er tiempo:* el reloj llegará a los 50' durante este punto.
- *Gol de oro:* 14-14, o empate con el tiempo cumplido.
- *Cierre por tiempo:* quedan los minutos de unos 2 puntos y la diferencia es de 2 o menos.

Con una diferencia de 2 o menos (`PARAM.PAREJO_MOMENTO`), el momento es **decisivo**: el motor pone la línea fuerte y ese punto no fuerza entradas por cuota ni por mínimo (se recuperan en los otros puntos). En el gol de oro tampoco rige el máximo de seguidos.

**Máximo de seguidos por género:** `cfg.maxSeguidosHom` (3) y `cfg.maxSeguidosMuj` (4), en Ajustes → Motor de sugerencia y en Cartas. El margen de ventaja por defecto pasa a 3. Los datos guardados con los valores anteriores por defecto (4 y 4) se actualizan solos; si se habían cambiado a mano, se respetan (`cfg.motorVer`).

**Aporte en el partido** (`js/criterio/aporte.js`): nota de 0 a 10 (5 = neutro) con lo que cada jugador lleva en el partido.
- Asistente: goles, asistencias, intercepciones, turnovers y +/- (puntos ganados menos perdidos en cancha), repartidos entre puntos y minutos jugados.
- Coach: además pases, recepciones, drops, stalls y pulls (`PESOS_APORTE`).
- Con pocos puntos la nota se acerca a 5.
- Se ve en el Resumen (columna Aporte) y en la información de la línea.
- El motor la usa con un peso pequeño (`PARAM.PESO_APORTE` 0,3) en línea fuerte y en los ataques de "asegurar el ataque".

**Simulación** (`sim8.mjs`, plantel del 2026-12-09):
- Modelo: partidos de 100 minutos, 1.500 por versión y semilla. Cada punto dura 2 minutos más un tiempo exponencial de media 2,4 (unos 23 puntos por partido). Medio tiempo a 8 o al terminar el punto pasados los 50'; fin a 15 o al terminar el punto pasados los 100'; empate al cumplirse el tiempo = gol de oro.
- Distancia media a la cuota: 3,6 → 2,9. En el 1.er tiempo baja de 4,0 a 2,6 y en el 2.º de 5,8 a 4,0.
- Milton pasa de 15 % a 20 % (1.er tiempo: 11 % → 19 %) y Papalote de 14 % a 19 % (1.er tiempo: 7,5 % → 18 %). Su primera entrada llega en el punto 5-6, antes del 7-9.
- Victorias iguales o un poco mejores.
- En los momentos decisivos, la línea es más fuerte: nivel 3,8-3,9, frente a 3,6-3,7 en la versión publicada.
