// ============================================================================
//  CRITERIO · ZONAS DEL MARCADOR (solo para "Competencia")
//  Según el marcador, el motor decide qué modalidad aplicar en el punto:
//
//    Asegurar el ataque   empatados o ganando por menos que el margen de
//                         ventaja. En ataque: la mejor línea ofensiva. En
//                         defensa: descansa el núcleo ofensivo.
//    Línea fuerte         perdiendo por menos que el margen de desventaja
//                         (hay que remontar), o partido crucial.
//                         Los puntos decisivos con marcador estrecho (gol de
//                         oro, cerrar el medio, cierre por tiempo) se marcan
//                         aparte como momentos clave (tiempo.js).
//    Rotación con clave   ventaja amplia (margen de ventaja o más): minutos
//                         para jugadores de menor nivel, con la estructura
//                         (manejo, avance, gol) asegurada por piezas clave.
//    Descanso de clave    desventaja amplia (margen de desventaja o más):
//                         descansan las piezas clave, ya es difícil remontar.
//
//  El análisis completo de por qué cada zona está donde está se encuentra en
//  docs/criterio.md.
// ============================================================================
import { PARAM } from './parametros.js';

export const ZONAS = {
  ataque: { nombre: 'Asegurar el ataque', corto: 'Asegurar ataque', clase: 'z-ataque',
    ayuda: 'Empatados o ganando por menos que el margen de ventaja. En ataque, la mejor línea ofensiva para no perder el punto. En defensa, descansa el núcleo ofensivo para el próximo ataque.' },
  fuerte: { nombre: 'Línea fuerte', corto: 'Línea fuerte', clase: 'z-fuerte',
    ayuda: 'La mejor combinación posible, vayamos en ataque o en defensa. Vamos perdiendo por menos que el margen de desventaja, o el partido es crucial.' },
  rotacion: { nombre: 'Rotación con piezas clave', corto: 'Rotación', clase: 'z-rotacion',
    ayuda: 'Vamos ganando por el margen de ventaja o más: minutos para jugadores de menor nivel, con manejo, corte de avance y corte de gol asegurados por piezas clave.' },
  descanso: { nombre: 'Descanso de piezas clave', corto: 'Descanso clave', clase: 'z-descanso',
    ayuda: 'Vamos perdiendo por el margen de desventaja o más: descansan las piezas clave. Igual se busca el mejor manejo disponible fuera de ellas.' }
};

export const MODALIDADES = {
  auto: 'Automática (según el marcador)',
  ataque: ZONAS.ataque.nombre,
  fuerte: ZONAS.fuerte.nombre
};

// Márgenes efectivos, ajustados por el nivel del rival y si el partido es crucial.
export function margenes(c) {
  let v = Math.max(1, c.margenVentaja || 3);
  if (c.rivalNivel === 'mayor') v += PARAM.AJUSTE_RIVAL_MAYOR;
  if (c.rivalNivel === 'menor') v += PARAM.AJUSTE_RIVAL_MENOR;
  if (c.crucial) v += PARAM.AJUSTE_CRUCIAL;
  const d = c.crucial ? Infinity : Math.max(1, c.margenDesventaja || 6); // si es crucial no se baja los brazos
  return { ventaja: Math.max(1, v), desventaja: d };
}

// Meta con que el motor razona: los puntos para ganar o, si está activado el
// "marcador esperado por tiempo", el marcador al que se espera llegar (por ejemplo 12).
export function metaEfectiva(c) {
  const meta = c.pointsToWin || 15;
  return c.metaTiempoOn && c.metaTiempo > 0 ? Math.min(c.metaTiempo, meta) : meta;
}

// us, them = marcador; c = configuración. Devuelve { id, motivo }.
export function zonaDelMarcador(us, them, c) {
  const dif = us - them, total = us + them;
  const m = margenes(c);
  const inicio = total < PARAM.INICIO_PUNTOS;
  const marcador = dif === 0 ? 'Empatados' : dif > 0 ? 'Ganamos por ' + dif : 'Perdemos por ' + (-dif);

  if (dif >= m.ventaja) return { id: 'rotacion', motivo: marcador + ' (margen de ventaja +' + m.ventaja + ')' };
  if (-dif >= m.desventaja) return { id: 'descanso', motivo: marcador + ' (margen de desventaja −' + m.desventaja + ')' };
  if (c.compModo === 'ataque' || c.compModo === 'fuerte') return { id: c.compModo, motivo: marcador + ' · modalidad fijada en Ajustes' };
  if (dif < 0) return { id: 'fuerte', motivo: marcador + ': hay que remontar' };
  if (c.crucial) return { id: 'fuerte', motivo: marcador + ' en partido crucial' };
  if (inicio) return { id: 'ataque', motivo: 'Inicio del partido' };
  return { id: 'ataque', motivo: marcador + (dif > 0 ? ' (bajo el margen de ventaja +' + m.ventaja + ')' : '') };
}
