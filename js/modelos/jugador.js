// Buscar jugadores del plantel y mostrarlos.
// Internamente el género se guarda como 'M' (hombre) o 'F' (mujer), igual que
// en el prototipo, para no romper datos guardados. En pantalla se muestra
// H = hombre y M = mujer.
import { store } from '../almacen.js';
import { esc } from '../util/formato.js';

export function P(id) {
  for (let i = 0; i < store.roster.length; i++) if (store.roster[i].id === id) return store.roster[i];
  // Plantel del rival del partido en curso (solo en modo Planillero).
  const r = store.game && store.game.rivales;
  if (r) for (let i = 0; i < r.length; i++) if (r[i].id === id) return r[i];
  return null;
}

// "Ana #1" (nombre completo y número), para listas y resúmenes.
export function label(id) {
  const p = P(id); if (!p) return '#?';
  return p.name ? p.name + ' #' + p.num : '#' + p.num;
}
// "Ana" (o "#1" si no tiene nombre), para textos como "Pase Ana a Bea".
export function short(id) { const p = P(id); return p ? (p.name || '#' + p.num) : '#?'; }

// Primeras 3 letras del nombre: "Rodrigo" -> "Rod". Sin nombre: "#7".
export function abrev(p) {
  if (!p) return '?';
  const palabra = String(p.name || '').trim().split(/\s+/)[0];
  if (!palabra) return '#' + p.num;
  const letras = Array.from(palabra).slice(0, 3).join('');
  return letras.charAt(0).toUpperCase() + letras.slice(1);
}

export function letraGenero(p) { return p && p.g === 'F' ? 'M' : 'H'; }
export function nombreGenero(p) { return p && p.g === 'F' ? 'Mujer' : 'Hombre'; }

// Lesión permanente durante el partido: store.game.lesionados = [ids]. Quien está
// lesionado no se puede elegir y el motor no lo considera, hasta que se habilite.
export function lesionado(id) {
  const g = store.game;
  return !!(g && g.lesionados && g.lesionados.indexOf(id) >= 0);
}
// Marca o quita la lesión. Devuelve true si quedó lesionado.
export function alternarLesion(id) {
  const g = store.game; if (!g) return false;
  g.lesionados = g.lesionados || [];
  const i = g.lesionados.indexOf(id);
  if (i >= 0) { g.lesionados.splice(i, 1); return false; }
  g.lesionados.push(id); return true;
}
// Solo nuestros jugadores se pueden marcar lesionados (no el plantel del rival).
export function esNuestro(id) { return store.roster.some(function (p) { return p.id === id; }); }

// Contenido de un botón de jugador: nombre abreviado grande con el número al lado
// ("Nat #1"). extra = texto opcional debajo (por ejemplo "3p 6'");
// extraHtml = HTML ya armado que va después (por ejemplo, los puntos seguidos).
export function htmlBoton(p, extra, conGenero, extraHtml) {
  const ab = abrev(p), conNombre = p && String(p.name || '').trim();
  return '<span class="ab disp">' + esc(ab) + (conNombre ? '<span class="nro"> #' + esc(p.num) + '</span>' : '') + '</span>' +
    (extra ? '<span class="sub">' + esc(extra) + '</span>' : '') + (extraHtml || '') +
    (conGenero ? '<span class="g ' + letraGenero(p) + '">' + letraGenero(p) + '</span>' : '') +
    (p && lesionado(p.id) ? '<span class="les-x" aria-hidden="true">✚</span>' : '');
}

// Plantel ordenado por número de camiseta.
export function porNumero(lista) {
  return lista.slice().sort(function (a, b) { return (+a.num || 0) - (+b.num || 0); });
}
// Durante el partido: primero las mujeres y luego los hombres, cada grupo por número.
export function porGenero(lista) {
  return lista.slice().sort(function (a, b) {
    const ga = a && a.g === 'F' ? 0 : 1, gb = b && b.g === 'F' ? 0 : 1;
    return ga - gb || (+(a && a.num) || 0) - (+(b && b.num) || 0);
  });
}
// Lo mismo para una lista de ids (los que no se encuentran quedan al final).
export function ordenIds(ids) {
  const hay = ids.filter(function (id) { return P(id); }), faltan = ids.filter(function (id) { return !P(id); });
  return porGenero(hay.map(P)).map(function (p) { return p.id; }).concat(faltan);
}
