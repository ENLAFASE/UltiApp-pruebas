// ============================================================================
//  CRITERIO · APORTE EN EL PARTIDO (evaluación en tiempo real)
//  Mira las estadísticas acumuladas del partido en curso y da a cada jugador
//  una nota de 0 a 10 (5 = neutro) que dice si está aportando al juego.
//
//    Asistente  goles, asistencias, intercepciones y turnovers, más el
//               +/- (puntos ganados menos perdidos estando en cancha),
//               repartidos entre los puntos y minutos jugados.
//    Coach      además pases completados, recepciones, drops, stalls y pulls.
//
//  Con pocos puntos jugados la nota se acerca a 5 (todavía no hay datos
//  suficientes para juzgar). Es una guía, no reemplaza la evaluación del coach.
// ============================================================================

// Cuánto vale cada acción (en "puntos de aporte").
export const PESOS_APORTE = {
  gol: 1, asistencia: 1, block: 1.2, turnover: -1, // basicas (Asistente y Coach)
  masMenos: 0.5,                                    // por cada punto ganado (+) o perdido (−) en cancha
  pase: 0.05, recepcion: 0.03, drop: -1, stall: -1, // solo Coach
  pullDentro: 0.15, pullFuera: -0.3,
  confianza: 2                                      // puntos jugados para que la nota "pese" la mitad
};

export const NIVELES_APORTE = [
  { min: 7, txt: 'Aporta mucho', clase: 'ap-alto' },
  { min: 5.5, txt: 'Aporta', clase: 'ap-bien' },
  { min: 4, txt: 'Neutro', clase: 'ap-neutro' },
  { min: -1, txt: 'Aporte bajo', clase: 'ap-bajo' }
];

// id = jugador; s = estado del partido (derive); modo = 'asistente' o 'coach'.
// Devuelve null si aún no juega, o { nota, nivel, masMenos, detalle }.
export function aporteJugador(id, s, modo) {
  const x = (s.stats || {})[id];
  if (!x || !x.pts) return null;
  const W = PESOS_APORTE, coach = modo !== 'asistente';
  // +/-: puntos ganados menos perdidos con el jugador en cancha.
  let mm = 0, msEquipo = 0, nPuntos = 0;
  (s.pointLog || []).forEach(function (pt) {
    nPuntos++; msEquipo += pt.ms || 0;
    if (pt.line.indexOf(id) >= 0) mm += pt.winner === 'us' ? 1 : -1;
  });
  let impacto = W.gol * (x.goals || 0) + W.asistencia * (x.ast || 0) + W.block * (x.blk || 0) + W.turnover * (x.thr || 0);
  if (coach) {
    impacto += W.pase * (x.comp || 0) + W.recepcion * (x.catches || 0) + W.drop * (x.drop || 0) + W.stall * (x.stall || 0) +
      W.pullDentro * (x.pullIn || 0) + W.pullFuera * (x.pullOut || 0);
  } else impacto += W.turnover * ((x.drop || 0) + (x.stall || 0));
  // Participación: promedio entre puntos jugados y minutos (expresados en puntos de duración media).
  const ritmo = nPuntos && msEquipo ? msEquipo / nPuntos : 0;
  const eq = ritmo && x.ms ? (x.pts + x.ms / ritmo) / 2 : x.pts;
  const r = (impacto + W.masMenos * mm) / Math.max(1, eq);
  const nota = Math.max(0, Math.min(10, 5 + 5 * Math.tanh(r) * eq / (eq + W.confianza)));
  const nivel = NIVELES_APORTE.filter(function (n) { return nota >= n.min; })[0];
  const turn = (x.thr || 0) + (x.drop || 0) + (x.stall || 0);
  const partes = [];
  if (x.goals) partes.push(x.goals + ' gol' + (x.goals === 1 ? '' : 'es'));
  if (x.ast) partes.push(x.ast + ' asist.');
  if (x.blk) partes.push(x.blk + (coach ? ' block' + (x.blk === 1 ? '' : 's') : ' intercep.'));
  if (coach && x.comp) partes.push(x.comp + ' pases');
  if (turn) partes.push(turn + ' turnover' + (turn === 1 ? '' : 's'));
  partes.push('+/- ' + (mm > 0 ? '+' : '') + mm);
  return { nota: Math.round(nota * 10) / 10, nivel: nivel, masMenos: mm, detalle: partes.join(' · ') };
}
