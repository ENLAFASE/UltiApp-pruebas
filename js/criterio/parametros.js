// ============================================================================
//  CRITERIO · PARÁMETROS
//  Todos los números que usa el "motor de juego" para decidir líneas están
//  aquí, en un solo lugar. Cuando tengamos feedback de la cancha, se ajustan
//  estos valores sin tocar el resto del código.
//
//  Los ajustes que el coach cambia desde la app (margen de ventaja y de
//  desventaja, nivel del rival, partido crucial, máximo de puntos seguidos,
//  mínimo de puntos, marcador esperado por tiempo...) están en la configuración
//  del partido (DEF_CFG en js/almacen.js), no aquí.
//  El análisis está en docs/criterio.md; el listado para el cuerpo técnico, en un documento aparte.
// ============================================================================

export const PARAM = {
  /* ---------- 1. Reglas básicas ---------- */
  EN_CANCHA: 7,           // jugadores por línea
  NOTA_MAX: 5,            // escala de evaluación: 1 a 5
  NIVEL_REFERENCIA: 3,    // nota "media": sobre esto suma, bajo esto resta

  /* ---------- 2. Evaluación (1 a 5) ---------- */
  NOTA_BUENA: 4,          // desde esta nota alguien es "bueno" en una posición
  NOTA_MIN_MANEJO: 3,     // si el mejor manejo de la línea está bajo esto: alerta "sin manejo"
  NIVEL_SIN_EVALUAR: 3,   // nota que se asume si el jugador no está evaluado
  ALERTA_MIN_MANEJOS: 3,  // pestaña Plantel: alerta si hay menos manejos buenos que esto

  /* ---------- 3. Nivel de cada jugador ---------- */
  // ofensa = promedio ponderado de manejo, corte de avance y corte de gol.
  PESO_ROLES_OFENSA: { man: 0.4, av: 0.3, gol: 0.3 },
  PESO_ATAQUE: { ofensa: 0.75, defensa: 0.25 },   // puntos en que recibimos
  PESO_DEFENSA: { ofensa: 0.35, defensa: 0.65 },  // puntos en que sacamos
  PESO_GENERAL: { ofensa: 0.55, defensa: 0.45 },  // "línea fuerte", principales, cuota y ranking general

  /* ---------- 4. Posiciones de la línea ---------- */
  // Toda línea, en ataque y en defensa: 3 manejos, 2 cortes de avance y 2 cortes de gol.
  POSICIONES: { man: 3, av: 2, gol: 2 },
  NOTA_PERFIL_MANEJO: 3,  // desde esta nota de manejo alguien tiene "perfil de manejador"
  PESO_POSICION: 0.25,    // cuánto pesa la nota en la posición al llenar cada puesto
  CASTIGO_FUERA_POSICION: 1.0, // en ataque, castigo por jugar fuera de su posición
  DIF_FUERA_POSICION: 2,  // fuera de posición = su nota ahí es 2+ puntos menor que su mejor nota
  // En los puntos en que DEFENDEMOS:
  DEF_MIN_COLUMNA_DEFENSA: 4, // la columna vertical prefiere a quien tiene defensa 4+ (si hay quién; 0 = no se exige)
  PESO_DEF_EN_DEFENSA: 0.5,   // el resto de la línea suma esto por cada punto de defensa sobre 3
  PESO_CUOTA_DESEMPATE: 1,   // columna vertical en línea fuerte y ataque: a igual nota, pesa cuánto va atrasado respecto de su cuota
  MARGEN_SOBRE_CUOTA: 1,     // en esas defensas, un principal descansa si jugar lo deja más de esto sobre su cuota (puntos)
  PESO_DEF_EN_ASEGURAR: 0,    // lo mismo, pero en las defensas de "asegurar el ataque" (ahí descansa el núcleo ofensivo)

  /* ---------- 5. Reparto de puntos ---------- */
  EQUIDAD: 0.60,          // empujón por cada punto que alguien va atrasado respecto de su cuota (proporcional a su nivel)
  CUOTA_POR_TIEMPO: true, // la cuota de cada jugador se busca en cada tiempo (no solo al final)
  CUOTA_OBJETIVO: 1,      // fracción de la cuota que se asegura en cada tiempo
  FACTOR_URGENCIA_CUOTA: 2, // entra si (lo que le falta de su cuota × esto) ≥ puntos que quedan en el tiempo
  ESPERA_MAX: 4,          // quien va bajo su cuota y lleva estos puntos seguidos sin jugar, entra (0 = sin límite)
  FACTOR_URGENCIA: 3,     // mínimo de puntos: urgencia si (puntos que faltan × esto) ≥ puntos que quedan en este tiempo
  COMPENSACION: 1.0,      // si entra alguien por el mínimo con mayoría de su género: premio al nivel del resto de su género
  ACOMPANANTES_FUERTES: 2, // de menor nivel en minoría de su género: cuántos de su género deben acompañarlo

  /* ---------- 6. Zonas del marcador ---------- */
  INICIO_PUNTOS: 4,       // si se han jugado menos de estos puntos en total: "inicio del partido"
  CIERRE_PUNTOS: 3,       // si algún equipo está a esta distancia de la meta: "cierre"
  PAREJO: 1,              // diferencia que se considera partido parejo

  /* ---------- Tiempo de juego y momentos clave (ver tiempo.js) ---------- */
  MIN_POR_PUNTO: 4.3,     // minutos por punto al inicio, antes de conocer el ritmo del partido
  PAREJO_MOMENTO: 2,      // en un momento clave, con esta diferencia o menos se pone la línea fuerte
  PUNTOS_CIERRE_TIEMPO: 2, // "cierre por tiempo": cuando quedan los minutos de unos 2 puntos
  MIN_RACHA_LARGA: 7,     // desgaste: minutos seguidos en cancha desde los que se castiga
  CASTIGO_MINUTO: 0.08,   // castigo por cada minuto seguido sobre ese número
  PESO_APORTE: 0.3,       // cuánto pesa el aporte en el partido (evaluación en tiempo real) en la línea fuerte y el ataque
  AJUSTE_RIVAL_MAYOR: 2,  // contra un rival mayor, el margen para rotar sube en esto
  AJUSTE_RIVAL_MENOR: -1, // contra un rival menor, baja en esto
  AJUSTE_CRUCIAL: 2,      // en un partido crucial, el margen para rotar sube en esto

  /* ---------- 7. Desgaste ---------- */
  // Premio por haber descansado el punto anterior, según la situación.
  BONO_DESCANSO: { fuerte: 0.3, ataque: 0.4, rotacion: 1.0, refuerzo: 0.5, estructura: 0.5, rotacionLibre: 1.0 },
  CASTIGO_RACHA: 0.35,    // por cada punto seguido jugado desde el 2.º en adelante
  CASTIGO_PUNTOS: 0.05,   // por cada punto jugado en el partido (reparte minutos)

  /* ---------- 8. Asegurar el ataque ---------- */
  NUCLEO_OFENSIVO_GENERO: 4, // núcleo ofensivo: los 4 mejores atacantes por género (mixto)
  NUCLEO_OFENSIVO_OPEN: 7,   // en open o femenino
  CASTIGO_NUCLEO_ATAQUE: 1.5, // en defensa, castigo a quien es del núcleo ofensivo (para que descanse)

  /* ---------- 9. Rotación (ganando por el margen de ventaja o más) ---------- */
  PRINCIPALES_GENERO: 4,  // descansan los 4 hombres y las 4 mujeres de mayor nivel general
  PRINCIPALES_OPEN: 7,    // en open o femenino
  CASTIGO_PRINCIPAL_ROTACION: 3, // un principal entra solo si hace falta
  NOTA_MIN_POSICION_ROTACION: 3, // fuera de la columna vertical, nota mínima en la posición que ocupa
  PAREJAS_BAJOS: 4,       // cuántos de menor nivel (sin nota 4+ en ataque) forman parejas, por género

  /* ---------- 10. Descanso de piezas clave (perdiendo por el margen de desventaja o más) ---------- */
  PIEZAS_CLAVE_FRACCION: 0.35, // piezas clave = el mejor 35 % del plantel (por género si es mixto)
  CASTIGO_CLAVE_DESCANSO: 10,  // una pieza clave entra solo si no alcanzan los demás
  PESO_NIVEL_DESCANSO: 0.2     // cuánto pesa el nivel al elegir a los demás
};
