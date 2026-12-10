// ============================================================================
//  CRITERIO · TIEMPO DE JUEGO Y MOMENTOS CLAVE
//  El motor mira el reloj además del marcador:
//    · en qué tiempo (mitad) vamos y cuántos puntos se han jugado en él;
//    · cuántos puntos quedan, aprox., para cerrar este tiempo (por marcador o
//      por reloj, lo que llegue primero), según el ritmo del partido;
//    · a qué marcador se llegará si el partido termina por tiempo;
//    · los momentos clave: cerrar el medio tiempo, último punto antes del medio
//      por tiempo, gol de oro y últimos puntos parejos antes del fin del tiempo.
//  Funciona igual en la app (s.minutos sale del reloj) y en las simulaciones.
//  Sin reloj (por ejemplo, las Cartas de juego) solo usa el marcador.
// ============================================================================
import { PARAM } from './parametros.js';

// s = estado del partido (derive); c = configuración.
export function situacionTiempo(s, c) {
  const us = s.us || 0, them = s.them || 0, lider = Math.max(us, them), otro = Math.min(us, them);
  const meta = c.pointsToWin || 15, halfAt = c.halfAt || Math.ceil(meta / 2);
  const minutos = s.minutos || 0;
  const jugados = s.puntosJugados != null ? s.puntosJugados : us + them;
  // Ritmo del partido: minutos por punto (al principio, un valor típico).
  const ritmo = jugados >= 2 && minutos > 0 ? minutos / jugados : PARAM.MIN_POR_PUNTO;
  const tramo = s.half ? 2 : 1;
  // Puntos jugados en este tiempo y cuántos jugó cada uno en él.
  let ptsTramo = {}, jugadosTramo = jugados;
  if (s.ptsTramo) { ptsTramo = s.ptsTramo; jugadosTramo = s.jugadosTramo || 0; } // Cartas de juego
  else if (s.pointLog) {
    const desde = s.half && s.halfPoint ? s.halfPoint : 1;
    const enTramo = s.pointLog.filter(function (x) { return x.point >= desde; });
    enTramo.forEach(function (x) { x.line.forEach(function (id) { ptsTramo[id] = (ptsTramo[id] || 0) + 1; }); });
    if (s.half) jugadosTramo = enTramo.length;
  } else Object.keys(s.stats || {}).forEach(function (id) { ptsTramo[id] = s.stats[id].pts || 0; });
  // Cuántos puntos quedan en este tiempo, contando el que viene.
  //  Por marcador: el líder necesita k goles; con su ritmo de anotación (p) se
  //  juegan unos k / p puntos (nunca más de los que caben antes de que alguien llegue).
  const p = us + them > 0 ? Math.min(0.85, Math.max(0.5, lider / (us + them))) : 0.5;
  const objetivo = tramo === 1 && c.halfMode !== 'time' ? halfAt : meta;
  const k = Math.max(1, objetivo - lider), m = Math.max(k, objetivo - otro);
  let restantes = Math.min(Math.round(k / p), k + m - 1);
  //  Por reloj: minutos que quedan para el medio tiempo o el fin, dividido por el ritmo.
  //  El punto que esté en juego cuando se cumple el tiempo se termina.
  const limite = tramo === 1 ? (c.halfMode !== 'points' ? c.halfMin || 0 : 0) : (c.hardCap || 0);
  let restTiempo = null;
  if (limite && minutos > 0) {
    restTiempo = Math.max(1, Math.ceil((limite - minutos) / ritmo));
    restantes = Math.min(restantes, restTiempo);
  }
  // Marcador final esperado si el partido termina por tiempo (para el cierre).
  let metaTiempo = null;
  if (c.hardCap && minutos > 0 && jugados >= PARAM.INICIO_PUNTOS) {
    const quedanTotal = Math.max(1, Math.ceil((c.hardCap - minutos) / ritmo));
    metaTiempo = Math.min(meta, lider + Math.round(quedanTotal * p));
  }
  return {
    minutos: minutos, ritmo: ritmo, tramo: tramo, jugadosTramo: jugadosTramo, ptsTramo: ptsTramo,
    restantes: Math.max(1, restantes), restTiempo: restTiempo, metaTiempo: metaTiempo,
    tiempoCumplido: !!(c.hardCap && minutos >= c.hardCap),
    // El medio tiempo por reloj llega al terminar el punto en juego cuando se cumplen los
    // minutos: el punto que empieza con menos de un punto de tiempo restante es el último.
    medioPorTiempo: !!(tramo === 1 && c.halfMode !== 'points' && c.halfMin && minutos > 0 && c.halfMin - minutos <= ritmo),
    minMedio: c.halfMin ? Math.max(0, c.halfMin - minutos) : null
  };
}

// Momentos clave del punto que viene. Cada uno: { id, nombre, texto, decisivo }.
// "decisivo" = el marcador está parejo y el motor pone la línea fuerte.
export function momentosClave(s, c, t) {
  if (s.ended) return [];
  t = t || situacionTiempo(s, c);
  const us = s.us || 0, them = s.them || 0, dif = us - them, meta = c.pointsToWin || 15;
  const halfAt = c.halfAt || Math.ceil(meta / 2), parejo = Math.abs(dif) <= PARAM.PAREJO_MOMENTO;
  const res = [];
  // Gol de oro: empatados a un gol de la meta, o empatados con el tiempo cumplido.
  if (us === them && (us === meta - 1 || t.tiempoCumplido)) {
    res.push({ id: 'oro', nombre: 'Gol de oro', corto: 'Gol de oro: quien anote gana', texto: 'Gol de oro: quien anote gana el partido.', decisivo: true });
    return res;
  }
  if (t.tiempoCumplido) {
    res.push({ id: 'ultimo', nombre: 'Último punto', corto: 'Último punto: se cumplió el tiempo', texto: 'Se cumplió el tiempo: es el último punto' + (Math.abs(dif) === 1 ? ' y se gana o se empata por uno.' : '.'), decisivo: parejo });
    return res;
  }
  if (!s.half) {
    // Si el punto cierra el medio por goles, eso manda (es seguro); si no, el reloj.
    if (c.halfMode !== 'time' && Math.max(us, them) === halfAt - 1) {
      const quien = us === them ? 'Quien anote' : us > them ? 'Si anotamos,' : 'Si anota el rival,';
      res.push({ id: 'medioPuntos', nombre: 'Punto para cerrar el medio', corto: 'Cierra el medio: ' + (us === them ? 'quien anote' : us > them ? 'si anotamos' : 'si anota el rival') + ' llega a ' + halfAt, texto: quien + ' cierra el medio tiempo a ' + halfAt + '.', decisivo: parejo });
    } else if (t.medioPorTiempo) {
      const falta = Math.round(t.minMedio);
      res.push({ id: 'medioTiempo', nombre: 'Último punto del 1.er tiempo', corto: 'Último punto del 1.er tiempo' + (falta > 0 ? ' (faltan ' + falta + '′)' : ''), texto: (falta > 0 ? 'Faltan ' + falta + ' min para los ' + c.halfMin + ' min' : 'Se cumplieron los ' + c.halfMin + ' minutos') + ': el medio tiempo llega al terminar este punto' + (falta > 0 ? ' (probablemente)' : '') + '.', decisivo: parejo });
    }
  }
  // Últimos puntos antes de que se cumpla el tiempo, con el marcador estrecho.
  if (c.hardCap && t.minutos > 0 && !t.tiempoCumplido && parejo) {
    const quedanMin = c.hardCap - t.minutos;
    if (quedanMin <= PARAM.PUNTOS_CIERRE_TIEMPO * t.ritmo) {
      res.push({ id: 'cierreTiempo', nombre: 'Cierre por tiempo', corto: 'Cierre por tiempo: quedan ~' + Math.max(1, Math.round(quedanMin)) + '′ y va ' + (dif === 0 ? 'empatado' : 'a ' + Math.abs(dif)), texto: 'Quedan unos ' + Math.max(1, Math.round(quedanMin)) + ' min (' + Math.max(1, Math.ceil(quedanMin / t.ritmo)) + ' punto(s) aprox.) y el marcador está ' + (dif === 0 ? 'empatado' : 'a ' + Math.abs(dif)) + '.', decisivo: true });
    }
  }
  return res;
}
