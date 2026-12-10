// ============================================================================
//  CARTAS DE JUEGO · PÁGINA
//  Paso 1 Plantel (y evaluación) → 2 Partido (variantes de inicio y criterio)
//  → 3 Tablero (navegar el partido gol a gol) → 4 Imprimir (cuadernillo).
//  Usa el mismo motor de sugerencia que la app (js/criterio/).
//  Guarda sus datos aparte (clave 'ufs-cartas-v1'); puede traer el plantel
//  de la app, que vive en el mismo sitio, sin modificarlo.
// ============================================================================
import { generarCartas, llegada, MAX_RACHA } from './motor.js';
import { ZONAS, MODALIDADES, margenes, ajusteMargen, cambiarContexto } from '../criterio/zonas.js';
import { HABILIDADES, evaluado } from '../coach/evaluacion.js';
import { esc } from '../util/formato.js';

const KEY = 'ufs-cartas-v1';
const RAIZ = document.getElementById('cartas');

const CFG_BASE = {
  meta: 15, halfAt: 8, inicio: 'ataque', division: 'open', startRatio: '4M3F', abba: true,
  lineMode: 'competencia', compModo: 'auto', rivalNivel: 'similar', crucial: false,
  margenVentaja: 3, margenDesventaja: 6, maxSeguidosHom: 3, maxSeguidosMuj: 4, minPct: 15, motorVer: 3
};

/* ---------- datos ---------- */
function cargar() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d) {
      const c0 = d.cfg || {};
      // 2026-12-09: máximo de seguidos por género y margen de ventaja 3 (se respeta lo cambiado a mano).
      if (!c0.motorVer) {
        if (c0.margenVentaja === 4) c0.margenVentaja = 3;
        if (c0.maxSeguidos != null && c0.maxSeguidos !== 4) { c0.maxSeguidosHom = c0.maxSeguidos; c0.maxSeguidosMuj = c0.maxSeguidos; }
        delete c0.maxSeguidos; c0.motorVer = 2;
      }
      // 2026-12-10: el ajuste por nivel del rival / crucial se escribe en el margen de ventaja.
      if ((c0.motorVer || 0) < 3) { c0.margenVentaja = Math.max(1, (c0.margenVentaja || 3) + ajusteMargen(c0)); c0.motorVer = 3; }
      d.cfg = c0;
    }
    if (d) return { roster: d.roster || [], cfg: Object.assign({}, CFG_BASE, d.cfg || {}), ruta: d.ruta || [], rachaImp: d.rachaImp || MAX_RACHA, paso: d.paso || 'plantel' };
  } catch (e) {}
  return { roster: [], cfg: Object.assign({}, CFG_BASE), ruta: [], rachaImp: MAX_RACHA, paso: 'plantel' };
}
const st = cargar();
function guardar() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

let cartas = null;          // resultado del motor (se recalcula si cambian plantel o ajustes)
let celdaVista = null;      // casilla tocada en el tablero ("8-5")
let aviso = null, avisoTimer = null;
let copiaQue = 'todo';      // qué parte del plantel copiar como texto
let textoCopia = null;      // texto a la vista si el teléfono no deja copiar solo
function sucio() { cartas = null; }
function calcular() {
  if (!cartas) cartas = generarCartas(convocados(), st.cfg);
  return cartas;
}
function convocados() { return st.roster.filter(function (p) { return !p.noConv; }); }
function P(id) { return st.roster.find(function (p) { return p.id === id; }); }
function abrev(p) {
  if (!p) return '?';
  const w = String(p.name || '').trim().split(/\s+/)[0];
  if (!w) return '#' + p.num;
  const l = Array.from(w).slice(0, 3).join('');
  return l.charAt(0).toUpperCase() + l.slice(1);
}
function letraG(p) { return p && p.g === 'F' ? 'M' : 'H'; }
function avisar(t) { aviso = t; clearTimeout(avisoTimer); avisoTimer = setTimeout(function () { aviso = null; const el = document.querySelector('.toast'); if (el) el.remove(); }, 2200); }
function miles(n) { return Number(n).toLocaleString('es-CL'); }

/* ---------- plantel: texto e importación ---------- */
// "36 Enzo H man5 av5 gol3 def3" (las ramas mix/open/husarex se ignoran aquí).
function leerTexto(t) {
  const lista = [];
  String(t || '').split(/\n/).forEach(function (linea, i) {
    const partes = linea.trim().split(/[\s,;]+/).filter(Boolean);
    if (!partes.length || !/^\d+$/.test(partes[0])) return;
    const p = { id: 'c' + Date.now().toString(36) + i, num: partes[0], name: '', g: 'M', ev: {} }, nombre = [];
    partes.slice(1).forEach(function (x) {
      const hab = x.match(/^(man|av|gol|def)[:=]?([1-5])$/i);
      if (hab) { p.ev[hab[1].toLowerCase()] = +hab[2]; return; }
      if (/^[HhMmFf]$/.test(x)) { p.g = x.toUpperCase() === 'H' ? 'M' : 'F'; return; }
      if (/^(mix|open|husarex|hx)$/i.test(x)) return;
      nombre.push(x);
    });
    p.name = nombre.join(' ');
    lista.push(p);
  });
  return lista;
}
// Plantel guardado por la app en este mismo navegador (solo se lee).
function plantelDeApp(clave) {
  try {
    const d = JSON.parse(localStorage.getItem(clave) || 'null');
    if (!d || !d.roster || !d.roster.length) return null;
    return {
      division: d.cfg && d.cfg.division,
      roster: d.roster.map(function (p) { return { id: p.id, num: p.num, name: p.name, g: p.g, ev: Object.assign({}, p.ev || {}), noConv: !!p.noConv }; })
    };
  } catch (e) { return null; }
}
// Plantel como texto, en el mismo formato que se pega: "36 Enzo H man5 av5 gol3 def4".
function textoPlantel(lista) {
  return lista.slice().sort(function (x, y) { return (+x.num || 0) - (+y.num || 0); }).map(function (p) {
    const ev = p.ev || {};
    return [p.num, p.name || '', letraG(p)].concat(HABILIDADES.filter(function (x) { return ev[x.k]; }).map(function (x) { return x.k + ev[x.k]; }))
      .filter(Boolean).join(' ');
  }).join('\n');
}
const FUENTES = [['ufs-pruebas-v1', 'UltiApp Pruebas'], ['ufs-v1', 'la app Húsares']];

/* ---------- vistas ---------- */
const PASOS = [['plantel', '1 · Plantel'], ['partido', '2 · Partido'], ['tablero', '3 · Tablero'], ['imprimir', '4 · Imprimir']];

function cabecera() {
  return '<header class="sb brand"><div class="brand-row"><div class="brand-t"><span class="title-h">Cartas de juego</span>' +
    '<span class="brand-sub">Una línea sugerida para cada situación del marcador</span></div></div></header>' +
    '<nav class="ct-pasos" aria-label="Pasos">' + PASOS.map(function (p) {
      return '<button data-a="paso" data-v="' + p[0] + '" aria-current="' + (st.paso === p[0] ? 'step' : 'false') + '">' + p[1] + '</button>';
    }).join('') + '</nav>';
}

function selectEv(p, k) {
  const v = (p.ev || {})[k] || '';
  return '<select data-ev="' + k + '" data-id="' + p.id + '" aria-label="' + k + ' de ' + esc(p.name) + '"><option value="">–</option>' +
    [1, 2, 3, 4, 5].map(function (n) { return '<option' + (v === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>';
}

function vistaPlantel() {
  const conv = convocados(), sinEv = conv.filter(function (p) { return !evaluado(p); }).length;
  let h = '<section class="pad stack">';
  h += '<div class="card stack"><b class="disp ct-h">¿Cómo funciona?</b>' +
    '<p style="margin:0">Imagina el partido como un tablero de 15×15: la ficha parte en 0-0; cada <b>gol nuestro</b> la mueve a la <b>derecha</b> y cada <b>gol rival</b>, <b>hacia abajo</b>. ' +
    'Para cada situación posible, el motor de juego sugiere la línea del próximo punto. Imprimes las cartas y en el partido solo buscas la del marcador y cómo llegaste.</p></div>';
  h += '<h2 class="h2 disp">Plantel (' + st.roster.length + ')</h2>';
  const fuentes = FUENTES.filter(function (f) { return plantelDeApp(f[0]); });
  if (fuentes.length) {
    h += '<div class="stack" style="gap:6px">' + fuentes.map(function (f) {
      const d = plantelDeApp(f[0]);
      return '<button class="btn full" data-a="importar" data-v="' + f[0] + '">Traer plantel de ' + f[1] + ' (' + d.roster.length + ')</button>';
    }).join('') + '</div>';
  }
  h += '<div class="field"><label class="lbl" for="ct-texto">O pega el plantel (una línea por jugador)</label>' +
    '<textarea id="ct-texto" rows="4" placeholder="36 Enzo H man5 av5 gol3 def4&#10;89 Diego H man3 av5 gol5 def5"></textarea>' +
    '<span class="muted">Número, nombre, H (hombre) o M (mujer) y la evaluación de 1 a 5: man (manejo), av (corte de avance), gol (corte de gol), def (defensa).</span>' +
    '<div class="grid2"><button class="btn" data-a="pegar" data-v="agregar">Agregar</button><button class="btn" data-a="pegar" data-v="reemplazar">Reemplazar todo</button></div></div>';
  if (st.roster.length) {
    h += '<h2 class="h2 disp">Evaluación</h2>';
    h += '<p class="muted" style="margin:0">' + conv.length + ' convocados' + (sinEv ? ' · <b class="txt-warn">' + sinEv + ' sin evaluar</b> (cuentan como 3)' : ' · todos evaluados') + '. ' +
      'Toca el casillero para convocar o no, la letra para cambiar el género y cada número para <b>cambiar la evaluación</b> (1 a 5). Los cambios quedan solo en las cartas: la app no se modifica.</p>';
    h += '<div class="ct-tabla"><div class="ct-fila ct-tit"><span></span><span>Jugador</span><span>G</span>' + HABILIDADES.map(function (x) { return '<span>' + x.corto + '</span>'; }).join('') + '</div>';
    st.roster.slice().sort(function (x, y) { return (+x.num || 0) - (+y.num || 0); }).forEach(function (p) {
      h += '<div class="ct-fila' + (p.noConv ? ' fuera' : '') + '"><input type="checkbox" data-conv="' + p.id + '"' + (p.noConv ? '' : ' checked') + ' aria-label="Convocar a ' + esc(p.name) + '">' +
        '<span class="ct-nom"><b>' + esc(p.name || '#' + p.num) + '</b> <small>#' + esc(p.num) + '</small></span>' +
        '<button class="ct-g g ' + letraG(p) + '" data-a="genero" data-id="' + p.id + '">' + letraG(p) + '</button>' +
        HABILIDADES.map(function (x) { return selectEv(p, x.k); }).join('') + '</div>';
    });
    h += '</div>';
    // Exportar: el plantel (con los cambios de evaluación) como texto, para guardarlo o pegarlo en la app.
    const nConv = conv.length, nFuera = st.roster.length - nConv;
    h += '<h2 class="h2 disp">Exportar plantel</h2>';
    h += '<div class="field"><label class="lbl" for="ct-copia">Copiar como texto</label><select id="ct-copia" data-copia="1">' +
      [['todo', 'Plantel completo (' + st.roster.length + ')'], ['conv', 'Solo convocados (' + nConv + ')'], ['fuera', 'Solo no convocados (' + nFuera + ')']]
        .map(function (o) { return '<option value="' + o[0] + '"' + (copiaQue === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<span class="muted">Mismo formato que se pega arriba y en la pestaña Plantel de la app (con la evaluación).</span></div>';
    h += '<button class="btn full" data-a="copiarPlantel">Copiar plantel</button>';
    if (textoCopia != null) h += '<textarea id="ct-copia-txt" rows="5" readonly>' + esc(textoCopia) + '</textarea><span class="muted">Mantén presionado el texto para copiarlo.</span>';
    h += '<button class="btn danger full" data-a="vaciar">Borrar plantel de las cartas</button>';
  }
  h += '<button class="btn big fill disp full" data-a="paso" data-v="partido"' + (conv.length >= 7 ? '' : ' disabled') + '>Seguir: partido</button>';
  if (conv.length < 7) h += '<p class="muted" style="margin:0">Se necesitan al menos 7 convocados.</p>';
  return h + '</section>';
}

function sel(clave, etiqueta, opciones, ayuda) {
  const v = String(st.cfg[clave]);
  return '<div class="field"><label class="lbl" for="cf-' + clave + '">' + etiqueta + '</label><select id="cf-' + clave + '" data-cf="' + clave + '">' +
    Object.keys(opciones).map(function (k) { return '<option value="' + k + '"' + (v === k ? ' selected' : '') + '>' + opciones[k] + '</option>'; }).join('') +
    '</select>' + (ayuda ? '<span class="muted">' + ayuda + '</span>' : '') + '</div>';
}
function num(clave, etiqueta, ayuda) {
  return '<div class="field"><label class="lbl" for="cf-' + clave + '">' + etiqueta + '</label><input id="cf-' + clave + '" type="number" min="1" inputmode="numeric" data-cf="' + clave + '" value="' + st.cfg[clave] + '">' +
    (ayuda ? '<span class="muted">' + ayuda + '</span>' : '') + '</div>';
}

function vistaPartido() {
  const c = st.cfg, m = margenes(Object.assign({}, c));
  let h = '<section class="pad stack">';
  h += '<p class="muted" style="margin:0">Las cartas cambian según cómo parte el partido. Si no sabes si partirás en ataque o defensa, imprime ambas variantes.</p>';
  h += '<h2 class="h2 disp">Inicio</h2>';
  h += '<div class="grid2 team-toggle"><button class="btn us" data-a="cf" data-k="inicio" data-v="ataque" aria-pressed="' + (c.inicio !== 'defensa') + '">Partimos en ATAQUE</button>' +
    '<button class="btn th" data-a="cf" data-k="inicio" data-v="defensa" aria-pressed="' + (c.inicio === 'defensa') + '">Partimos en DEFENSA</button></div>';
  h += sel('division', 'Tipo de partido', { mixto: 'Mixto', open: 'Open', femenino: 'Femenino' });
  if (c.division === 'mixto') {
    h += sel('startRatio', 'Proporción del primer punto', { '4M3F': '4 hombres / 3 mujeres', '3M4F': '3 hombres / 4 mujeres' });
    h += '<label class="switch">Alternar con regla ABBA<input type="checkbox" data-cfk="abba"' + (c.abba ? ' checked' : '') + '></label>';
  }
  h += '<div class="grid2">' + num('meta', 'Puntos para ganar', 'Tamaño del tablero') + num('halfAt', 'Medio tiempo en', 'En el medio tiempo se invierte quién recibe') + '</div>';
  h += '<h2 class="h2 disp">Criterio (competencia)</h2>';
  h += sel('compModo', 'Modalidad', MODALIDADES, c.compModo === 'auto' ? 'El motor elige según el marcador.' : 'Los márgenes se siguen aplicando.');
  h += sel('rivalNivel', 'Nivel del rival', { menor: 'Menor que el nuestro', similar: 'Similar', mayor: 'Mayor que el nuestro' }, 'Al cambiarlo se corrige el margen de ventaja: mayor +2, menor −1.');
  h += '<label class="switch">Partido crucial (hay que ganar sí o sí)<input type="checkbox" data-cfk="crucial"' + (c.crucial ? ' checked' : '') + '></label>';
  h += '<div class="grid2">' + num('margenVentaja', 'Margen de ventaja (+)') + num('margenDesventaja', 'Margen de desventaja (−)') + '</div>';
  const segNum = function (k, g, txt) {
    return '<div class="field"><label class="lbl" for="cf-' + k + '"><span class="g' + g + '">' + g + '</span> ' + txt + '</label><input id="cf-' + k + '" type="number" min="0" inputmode="numeric" data-cf="' + k + '" value="' + c[k] + '"></div>';
  };
  const segH = c.division !== 'femenino', segM = c.division !== 'open';
  h += '<span class="lbl">Máximo de puntos seguidos</span><div class="grid2">' + (segH ? segNum('maxSeguidosHom', 'H', 'Hombres') : '') + (segM ? segNum('maxSeguidosMuj', 'M', 'Mujeres') : '') + '</div>' +
    '<span class="muted">Quien llega a ese número de puntos seguidos descansa un punto (salvo que no haya reemplazo de su nivel). 0 = sin máximo.</span>';
  h += '<div class="field"><label class="lbl" for="cf-minPct">Mínimo de participación (% de los puntos)</label><input id="cf-minPct" type="number" min="0" max="50" inputmode="numeric" data-cf="minPct" value="' + (c.minPct == null ? 15 : c.minPct) + '">' +
    '<span class="muted">Cada convocado juega al menos este % de los puntos jugados, sin pasar de su cuota según su nivel. 0 = sin mínimo.</span></div>';
  h += '<p class="muted" style="margin:0">Toda línea lleva <b>3 manejos, 2 cortes de avance y 2 cortes de gol</b>.</p>';
  h += '<p class="muted" style="margin:0">Se rota desde <b>+' + m.ventaja + '</b>' + (m.desventaja === Infinity ? ' y nunca descansan las piezas clave.' : ' y descansan las piezas clave desde <b>−' + m.desventaja + '</b>.') + '</p>';
  h += '<button class="btn big fill disp full" data-a="paso" data-v="tablero">Ver el tablero</button>';
  return h + '</section>';
}

/* ---------- tablero ---------- */
// Situación actual siguiendo la ruta (lista de 'us' / 'them').
function situacionDeRuta(k) {
  let a = 0, b = 0, d = null, r = 0;
  for (let i = 0; i < st.ruta.length; i++) {
    const m = st.ruta[i];
    r = d === m ? r + 1 : 1; d = m;
    if (m === 'us') a++; else b++;
  }
  return k.estados.get(a + '-' + b + '-' + (d || 'ini') + '-' + r) || null;
}

// Puntos jugados por cada uno SIGUIENDO LA RUTA marcada en el tablero:
// en cada punto ya jugado se cuenta la línea que sugería la carta de ese momento.
// seguidos = puntos seguidos que lleva jugando hasta el último punto;
// fuera = puntos seguidos que lleva sin jugar.
function puntosDeRuta(k) {
  const res = {}, jugados = [];
  convocados().forEach(function (p) { res[p.id] = { pts: 0, seguidos: 0, fuera: 0 }; });
  let a = 0, b = 0, d = null, r = 0;
  for (let i = 0; i < st.ruta.length; i++) {
    const e = k.estados.get(a + '-' + b + '-' + (d || 'ini') + '-' + r);
    if (!e) break;
    jugados.push(e.linea);
    const m = st.ruta[i];
    r = d === m ? r + 1 : 1; d = m;
    if (m === 'us') a++; else b++;
  }
  Object.keys(res).forEach(function (id) {
    const x = res[id];
    jugados.forEach(function (linea) {
      if (linea.indexOf(id) >= 0) { x.pts++; x.seguidos++; x.fuera = 0; }
      else { x.seguidos = 0; x.fuera++; }
    });
  });
  return { porJugador: res, puntos: jugados.length };
}

// Tabla "Puntos jugados": cómo va la carga de cada uno en el momento actual de la ruta.
function tablaPuntos(k, actual) {
  const t = puntosDeRuta(k), proximos = actual ? actual.linea : [];
  const max = Math.max(1, t.puntos);
  const filas = convocados().slice().sort(function (x, y) {
    return (t.porJugador[y.id].pts - t.porJugador[x.id].pts) || ((+x.num || 0) - (+y.num || 0));
  });
  let h = '<div class="card ct-puntos"><div class="ct-puntos-h"><b class="disp ct-h">Puntos jugados</b>' +
    '<span class="muted">' + t.puntos + (t.puntos === 1 ? ' punto jugado' : ' puntos jugados') + ' en esta ruta</span></div>';
  if (!t.puntos) h += '<p class="muted" style="margin:0">Marca goles con los botones de arriba para ver cómo se reparten los puntos.</p>';
  h += '<div class="ct-pj ct-pj-tit"><span>Jugador</span><span>Puntos</span><span title="Puntos seguidos jugando">Seg.</span><span title="Juega el próximo punto">Próx.</span></div>';
  filas.forEach(function (p) {
    const x = t.porJugador[p.id], juega = proximos.indexOf(p.id) >= 0;
    h += '<div class="ct-pj' + (juega ? ' juega' : '') + '"><span class="ct-nom ' + letraG(p) + '"><b>' + esc(p.name || '#' + p.num) + '</b> <small>#' + esc(p.num) + '</small></span>' +
      '<span class="ct-pj-bar"><span class="barra"><span class="relleno" style="width:' + Math.round(x.pts / max * 100) + '%"></span></span><b>' + x.pts + '</b></span>' +
      '<span class="' + (x.seguidos >= 3 ? 'txt-warn' : '') + '">' + (x.seguidos || (x.fuera && t.puntos ? '−' + x.fuera : '0')) + '</span>' +
      '<span>' + (juega ? '<b class="ct-si">✓</b>' : '') + '</span></div>';
  });
  h += '<p class="muted" style="margin:0">Seg. = puntos seguidos jugando (en ámbar desde 3); −2 = lleva 2 puntos sin jugar. ✓ = está en la línea del próximo punto. ' +
    'Las cartas calculan el desgaste con la ruta más probable a cada marcador, así que en rutas poco comunes la rotación sugerida puede no reflejar exactamente estos números.</p>';
  return h + '</div>';
}

const POS = { man: 'Manejo', av: 'Avance', gol: 'Gol' };
// Orden en pantalla: manejos, avance y gol; dentro de cada posición, el principal primero.
function porPosicion(e) {
  const orden = { man: 0, av: 1, gol: 2 };
  return e.linea.slice().sort(function (x, y) {
    return (orden[e.roles[x]] - orden[e.roles[y]]) || ((e.principales.indexOf(y) >= 0) - (e.principales.indexOf(x) >= 0));
  });
}
function lineaHTML(e, detalle) {
  return '<ol class="ct-linea">' + porPosicion(e).map(function (id) {
    const p = P(id), rol = e.roles[id], nuevo = e.entran.indexOf(id) >= 0 && e.prev, principal = e.principales.indexOf(id) >= 0;
    return '<li class="' + (p && p.g === 'F' ? 'M' : 'H') + '"><span class="ct-pos ' + rol + '">' + POS[rol] + (principal ? ' ★' : '') + '</span>' +
      '<b>' + esc(p ? p.name || '#' + p.num : '?') + '</b> <small>#' + esc(p ? p.num : '?') + '</small>' +
      (e.prev ? (nuevo ? '<span class="ct-tag entra">entra</span>' : '<span class="ct-tag repite">repite</span>') : '') +
      (detalle ? '<span class="muted ct-mot">' + esc(e.motivos[id] || '') + '</span>' : '') + '</li>';
  }).join('') + '</ol>';
}

function cabeceraSituacion(e) {
  return '<div class="ct-sit"><span class="ct-marc num-d">' + e.a + '–' + e.b + '</span>' +
    '<span class="ct-sit-t"><b>Punto ' + (e.a + e.b + 1) + '</b> · ' + llegada(e) + (e.medio ? ' · <b>medio tiempo</b>' : '') + '</span>' +
    '<span class="ct-chips"><span class="ct-od ' + (e.ataque ? 'at' : 'df') + '">' + (e.ataque ? 'ATAQUE' : 'DEFENSA') + '</span>' +
    (e.ratio ? '<span class="ct-ratio ' + (e.ratio === '4M3F' ? 'hom' : 'muj') + '">' + (e.ratio === '4M3F' ? '4H · 3M' : '4M · 3H') + '</span>' : '') +
    '<span class="zona-tag ' + ZONAS[e.zona].clase + '">' + ZONAS[e.zona].corto + '</span></span></div>';
}

function vistaTablero() {
  const k = calcular(), meta = k.meta, actual = situacionDeRuta(k);
  const casillasRuta = {}; let a = 0, b = 0; casillasRuta['0-0'] = true;
  st.ruta.forEach(function (m) { if (m === 'us') a++; else b++; casillasRuta[a + '-' + b] = true; });
  let h = '<section class="pad stack">';
  h += '<p class="muted" style="margin:0">' + Object.keys(k.casillas).length + ' marcadores posibles · ' + miles(k.estados.size) + ' situaciones · ' + miles(k.total) + ' rutas distintas (sin rachas de más de ' + MAX_RACHA + ' goles seguidos).</p>';

  // Tablero: columnas = nuestros goles (→), filas = goles del rival (↓)
  h += '<div class="ct-tablero" style="--n:' + (meta + 1) + '" role="grid" aria-label="Tablero del marcador">';
  h += '<span class="ct-esq">↓ rival<br>nos →</span>';
  for (let x = 0; x < meta; x++) h += '<span class="ct-eje">' + x + '</span>';
  for (let y = 0; y < meta; y++) {
    h += '<span class="ct-eje">' + y + '</span>';
    for (let x = 0; x < meta; x++) {
      const kk = x + '-' + y, cas = k.casillas[kk];
      if (!cas) { h += '<span class="ct-c nada" title="' + x + '-' + y + ': requiere más de ' + MAX_RACHA + ' goles seguidos"></span>'; continue; }
      const z = cas.situaciones[0].zona;
      h += '<button class="ct-c ' + ZONAS[z].clase + (casillasRuta[kk] ? ' ruta' : '') + (actual && actual.a === x && actual.b === y ? ' ficha' : '') + (celdaVista === kk ? ' vista' : '') +
        '" data-a="celda" data-v="' + kk + '" aria-label="Marcador ' + x + ' a ' + y + '"></button>';
    }
  }
  h += '</div>';
  h += '<div class="leyenda">' + Object.keys(ZONAS).map(function (z) { return '<span><i class="mapa-c ' + ZONAS[z].clase + '"></i>' + ZONAS[z].corto + '</span>'; }).join('') +
    '<span><i class="mapa-c ct-leg-ficha"></i>Ficha</span></div>';

  // Navegar la ruta
  h += '<div class="ct-mov"><button class="btn fill disp" data-a="mov" data-v="us">Gol nuestro →</button><button class="btn themfill disp" data-a="mov" data-v="them">Gol rival ↓</button></div>';
  h += '<div class="mini"><button class="btn" data-a="atras"' + (st.ruta.length ? '' : ' disabled') + '>↶ Deshacer gol</button><button class="btn" data-a="reiniciar"' + (st.ruta.length ? '' : ' disabled') + '>Volver a 0-0</button></div>';
  if (st.ruta.length) h += '<div class="ct-ruta">' + st.ruta.map(function (m) { return '<i class="' + m + '">' + (m === 'us' ? '→' : '↓') + '</i>'; }).join('') + '</div>';

  // Carta de la situación actual
  if (actual) {
    h += '<div class="card ct-carta">' + cabeceraSituacion(actual) + lineaHTML(actual, true) +
      '<span class="muted">' + miles(actual.rutas) + ' rutas llegan a esta situación (de ' + miles(k.casillas[actual.a + '-' + actual.b].rutas) + ' que llegan a ' + actual.a + '–' + actual.b + ').</span></div>';
  } else {
    h += '<div class="aviso">' + finDeRuta(k) + '</div>';
  }

  // Carga de cada jugador en este momento de la ruta
  h += tablaPuntos(k, actual);

  // Carta completa de una casilla tocada
  if (celdaVista && k.casillas[celdaVista]) h += cartaCasilla(k.casillas[celdaVista], true);
  return h + '</section>';
}

function finDeRuta(k) {
  let a = 0, b = 0;
  st.ruta.forEach(function (m) { if (m === 'us') a++; else b++; });
  if (a >= k.meta) return '¡Partido ganado ' + a + '–' + b + '! La ficha salió del tablero por la derecha.';
  if (b >= k.meta) return 'Partido perdido ' + a + '–' + b + '. La ficha salió del tablero por abajo.';
  return 'Ruta fuera de las cartas.';
}

// Carta de una casilla: todas las formas de llegar y la línea para cada una.
function cartaCasilla(cas, enPantalla) {
  const e0 = cas.situaciones[0], k = calcular();
  let h = '<div class="ct-cas' + (enPantalla ? ' card' : '') + '">';
  h += '<div class="ct-cas-h"><span class="ct-marc num-d">' + cas.a + '–' + cas.b + '</span><span>Punto ' + (cas.a + cas.b + 1) +
    (e0.ratio ? ' · ' + (e0.ratio === '4M3F' ? '4H·3M' : '4M·3H') : '') + ' · ' + ZONAS[e0.zona].corto + '<br><small>' + miles(cas.rutas) + ' rutas</small></span></div>';
  h += '<table class="ct-tab"><tbody>';
  cas.situaciones.filter(function (e) { return enPantalla || e.r <= st.rachaImp; }).forEach(function (e) {
    h += '<tr><th class="' + (e.d || 'ini') + '">' + (e.d ? (e.d === 'us' ? '→' : '↓') + (e.r > 1 ? '×' + e.r : '') : '0–0') + '</th>' +
      '<td class="od ' + (e.ataque ? 'at' : 'df') + '">' + (e.ataque ? 'A' : 'D') + '</td><td class="ln">' +
      porPosicion(e).map(function (id) {
        const p = P(id), rol = e.roles[id], principal = e.principales.indexOf(id) >= 0;
        return '<span class="' + (p && p.g === 'F' ? 'M' : 'H') + (principal ? ' r' : '') + '">' + esc(abrev(p)) + '<sup>' + { man: 'M', av: 'A', gol: 'G' }[rol] + '</sup></span>';
      }).join(' ') + '</td></tr>';
  });
  h += '</tbody></table>';
  if (enPantalla) h += '<span class="muted">→ = llegamos con gol nuestro · ↓ = con gol rival · ×2 = segundo seguido. A/D = jugamos el punto en ataque o defensa. Letras chicas: posición (M manejo, A avance, G gol); en negrita, los principales.</span>';
  return h + '</div>';
}

/* ---------- imprimir ---------- */
function resumenVariante() {
  const c = st.cfg;
  return 'Partimos en ' + (c.inicio === 'defensa' ? 'DEFENSA' : 'ATAQUE') + ' · ' + { mixto: 'Mixto', open: 'Open', femenino: 'Femenino' }[c.division] +
    (c.division === 'mixto' ? ' · primer punto ' + (c.startRatio === '4M3F' ? '4H·3M' : '4M·3H') + (c.abba ? ' · ABBA' : '') : '') +
    ' · a ' + c.meta + ' · medio en ' + c.halfAt + ' · ' + MODALIDADES[c.compModo] + ' · rival ' + c.rivalNivel + (c.crucial ? ' · crucial' : '');
}
function vistaImprimir() {
  const k = calcular();
  const casillas = Object.keys(k.casillas).map(function (x) { return k.casillas[x]; })
    .sort(function (x, y) { return (x.a + x.b) - (y.a + y.b) || x.a - y.a; });
  let h = '<section class="pad stack no-imprimir">';
  h += '<p style="margin:0">Se imprime un cuadernillo con <b>una carta por marcador</b> (' + casillas.length + ' cartas), ordenadas por número de punto. Cada carta trae una fila por cada forma de llegar a ese marcador.</p>';
  h += '<div class="field"><label class="lbl" for="ct-racha">Rachas a incluir</label><select id="ct-racha" data-racha="1">' +
    [1, 2, 3, 4, 5, 6].map(function (n) { return '<option value="' + n + '"' + (st.rachaImp === n ? ' selected' : '') + '>' + (n === 1 ? 'Solo sin racha (más corto)' : 'Hasta ' + n + ' goles seguidos') + '</option>'; }).join('') +
    '</select><span class="muted">Menos rachas = menos filas por carta y menos páginas. Con todas: ' + miles(k.estados.size) + ' filas.</span></div>';
  h += '<p class="muted" style="margin:0">Variante: ' + esc(resumenVariante()) + '</p>';
  h += '<button class="btn big fill disp full" data-a="imprimir">Imprimir o guardar PDF</button>';
  h += '<p class="muted" style="margin:0">En el teléfono: "Compartir" → "Imprimir" o "Guardar como PDF". Abajo ves una vista previa.</p>';
  h += '</section>';

  // Cuadernillo (lo único que sale en la impresión)
  h += '<div id="impresion"><div class="ct-portada"><h1 class="disp">Cartas de juego</h1><p><b>' + esc(resumenVariante()) + '</b></p>' +
    '<p>Plantel: ' + convocados().map(function (p) { return esc(abrev(p)) + ' = ' + esc(p.name) + ' #' + esc(p.num); }).join(' · ') + '</p>' +
    '<p><b>Cómo usarlas:</b> busca la carta del marcador actual. Elige la fila según cómo llegaste: <b>→</b> si el último gol fue nuestro, <b>↓</b> si fue del rival; <b>×2, ×3…</b> si es el segundo, tercero… gol seguido del mismo equipo. ' +
    '<b>A/D</b> indica si el próximo punto lo jugamos en ataque o en defensa. Cada línea tiene 3 manejos (M), 2 cortes de avance (A) y 2 cortes de gol (G): la letra chica es la posición y en negrita están los principales. El color indica si es hombre o mujer.</p>' +
    '<p class="leyenda">' + Object.keys(ZONAS).map(function (z) { return '<span><i class="mapa-c ' + ZONAS[z].clase + '"></i>' + ZONAS[z].nombre + '</span>'; }).join('') + '</p></div>';
  h += '<div class="ct-cuaderno">' + casillas.map(function (cas) { return cartaCasilla(cas, false); }).join('') + '</div></div>';
  return h;
}

function render() {
  const y = window.scrollY;
  let cuerpo;
  if (st.paso === 'partido') cuerpo = vistaPartido();
  else if (st.paso === 'tablero') cuerpo = convocados().length >= 7 ? vistaTablero() : vistaPlantel();
  else if (st.paso === 'imprimir') cuerpo = convocados().length >= 7 ? vistaImprimir() : vistaPlantel();
  else cuerpo = vistaPlantel();
  RAIZ.innerHTML = cabecera() + cuerpo + '<p class="muted pad no-imprimir"><a href="./">← Volver a UltiApp</a></p>' +
    (aviso ? '<div class="toast" role="status">' + esc(aviso) + '</div>' : '');
  window.scrollTo(0, y);
}

/* ---------- acciones ---------- */
RAIZ.addEventListener('click', function (ev) {
  const b = ev.target.closest('[data-a]'); if (!b) return;
  const a = b.getAttribute('data-a'), v = b.getAttribute('data-v'), id = b.getAttribute('data-id');
  switch (a) {
    case 'paso': st.paso = v; window.scrollTo(0, 0); break;
    case 'importar': {
      const d = plantelDeApp(v); if (!d) break;
      st.roster = d.roster; if (d.division) st.cfg.division = d.division;
      sucio(); avisar(d.roster.length + ' jugadores traídos (la app no se modifica)'); break;
    }
    case 'pegar': {
      const lista = leerTexto(document.getElementById('ct-texto').value);
      if (!lista.length) { avisar('No encontré líneas con número'); break; }
      st.roster = v === 'reemplazar' ? lista : st.roster.concat(lista);
      sucio(); avisar(lista.length + ' jugadores ' + (v === 'reemplazar' ? 'cargados' : 'agregados')); break;
    }
    case 'copiarPlantel': {
      const lista = st.roster.filter(function (p) { return copiaQue === 'todo' || (copiaQue === 'conv' ? !p.noConv : p.noConv); });
      const texto = textoPlantel(lista);
      if (!texto) { avisar('No hay jugadores en esa parte del plantel'); break; }
      const listo = function () { textoCopia = null; avisar(lista.length + ' jugadores copiados'); guardar(); render(); };
      const mostrar = function () { textoCopia = texto; avisar('Copia el texto de abajo'); guardar(); render(); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(texto).then(listo, mostrar); return; }
      } catch (e) {}
      mostrar(); return;
    }
    case 'genero': { const p = P(id); if (p) { p.g = p.g === 'F' ? 'M' : 'F'; sucio(); } break; }
    case 'vaciar': if (confirm('¿Borrar el plantel de las cartas? (La app no se modifica.)')) { st.roster = []; st.ruta = []; sucio(); } break;
    case 'cf': st.cfg[b.getAttribute('data-k')] = v; sucio(); break;
    case 'celda': celdaVista = celdaVista === v ? null : v; break;
    case 'mov': {
      const k = calcular();
      st.ruta.push(v);
      if (!situacionDeRuta(k)) {
        let a2 = 0, b2 = 0, d = null, r = 0;
        st.ruta.forEach(function (m) { r = d === m ? r + 1 : 1; d = m; if (m === 'us') a2++; else b2++; });
        if (a2 < k.meta && b2 < k.meta && r > MAX_RACHA) { st.ruta.pop(); avisar('Las cartas no incluyen más de ' + MAX_RACHA + ' goles seguidos'); }
      }
      celdaVista = null; break;
    }
    case 'atras': st.ruta.pop(); break;
    case 'reiniciar': st.ruta = []; celdaVista = null; break;
    case 'imprimir': guardar(); window.print(); return;
  }
  guardar(); render();
});
RAIZ.addEventListener('change', function (ev) {
  const el = ev.target;
  if (el.hasAttribute('data-copia')) { copiaQue = el.value; textoCopia = null; render(); return; }
  if (el.hasAttribute('data-conv')) { const p = P(el.getAttribute('data-conv')); if (p) p.noConv = !el.checked; sucio(); }
  else if (el.hasAttribute('data-ev')) {
    const p = P(el.getAttribute('data-id')); if (!p) return;
    p.ev = p.ev || {}; const k = el.getAttribute('data-ev');
    if (el.value) p.ev[k] = +el.value; else delete p.ev[k];
    sucio();
  }
  else if (el.getAttribute('data-cf') === 'rivalNivel') { cambiarContexto(st.cfg, 'rivalNivel', el.value); sucio(); }
  else if (el.getAttribute('data-cfk') === 'crucial') { cambiarContexto(st.cfg, 'crucial', el.checked); sucio(); }
  else if (el.hasAttribute('data-cf')) {
    const k = el.getAttribute('data-cf');
    const n = parseInt(el.value, 10);
    st.cfg[k] = el.type !== 'number' ? el.value : k === 'minPct' ? Math.min(50, Math.max(0, isNaN(n) ? CFG_BASE[k] : n)) : (k === 'maxSeguidosHom' || k === 'maxSeguidosMuj') ? Math.max(0, isNaN(n) ? CFG_BASE[k] : n) : Math.max(1, n || CFG_BASE[k]);
    if (k === 'meta') st.cfg.meta = Math.min(Math.max(st.cfg.meta, 5), 21);
    sucio();
  }
  else if (el.hasAttribute('data-cfk')) { st.cfg[el.getAttribute('data-cfk')] = el.checked; sucio(); }
  else if (el.hasAttribute('data-racha')) { st.rachaImp = +el.value; }
  else return;
  guardar(); render();
});

render();
