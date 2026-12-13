// Qué pasa al tocar cada botón. Cada botón tiene un atributo data-a="..."
// con el nombre de la acción; aquí se decide qué hacer con cada una.
import { store, save, cfg, DEF_CFG, EQUIPOS, aplicarCategoria, generoFueraDeCategoria, ramasDe } from '../almacen.js';
import { ui } from '../ui.js';
import { derive } from '../modelos/partido.js';
import { teamName, posesionSugerida } from '../modelos/eventos.js';
import { MODOS_APP, modoApp, leerRivales } from '../modos.js';
import { llamadoListo } from './llamados.js';
import { P, label, lesionado, alternarLesion } from '../modelos/jugador.js';
import { uid, slug, fileStamp } from '../util/formato.js';
import { exportFile, statsCSV, eventsCSV } from '../util/exportar.js';
import { render, toast } from './render.js';
import { add, undo } from './acciones.js';
import { marcarSalidaPull, keepAwake } from './reloj.js';
import { suggestLine, currentRatio, revisarLinea, EN_CANCHA, sugerenciaIntacta, resugerir } from './linea.js';
import { hangTick, quienSaca } from './pull.js';
import { leerLineaPlantel, lineaPlantel } from './plantel.js';
import { convocados, convocadosTodos } from '../criterio/recomendador.js';
import { cambiarContexto } from '../criterio/zonas.js';
import { porNumero, porGenero } from '../modelos/jugador.js';
import { archivar, borrar as borrarHist, lista as listaHist, conRegistro } from '../modelos/historial.js';

/* ---------- elegir jugador (modos Planillero y Asistente) ---------- */
// Prepara la pantalla para elegir a un jugador. "lista" = ids entre los que se elige.
function elegir(act, title, lista, sin, tema, extra) {
  return Object.assign({ act: act, title: title, ids: lista, lista: lista, sin: sin, tema: tema,
    titulo: (tema === 'th' ? cfg().rival : cfg().club).toUpperCase() }, extra || {});
}
// Nuestros convocados y el plantel del rival (Planillero): primero mujeres, luego hombres, por número.
// Incluye a los lesionados: se ven bloqueados y se pueden volver a habilitar.
function idsNuestros() { return porGenero(convocadosTodos()).map(function (p) { return p.id; }); }
// Planillero: plantel del rival del partido según el interruptor (vacío = solo cantidades).
function rivalesDelPartido() { return cfg().rivalPlantel ? leerRivales(cfg().rivalLista) : []; }
function actualizarRivales() { if (store.game && store.game.modo === 'planillero') store.game.rivales = rivalesDelPartido(); }
function idsRivales() { return porGenero((store.game && store.game.rivales) || []).map(function (p) { return p.id; }); }
function sinJugador(lista, id) { return lista.filter(function (x) { return x !== id; }); }

/* ---------- convocados ---------- */
function cambiarConvocatoria(p) {
  p.noConv = !p.noConv;
  p.noConvAuto = false; // desde ahora es una decisión manual
  save();
  toast(label(p.id) + (p.noConv ? ' pasa a no convocados' : ' convocado'));
}
// Un jugador nuevo queda convocado si juega en la rama del equipo elegido
// (o, para otro equipo, si corresponde a la categoría).
function convocatoriaInicial(p) {
  const eq = cfg().equipo;
  if (EQUIPOS[eq]) p.noConv = ramasDe(p).indexOf(eq) < 0;
  else if (generoFueraDeCategoria(cfg().division) === p.g) p.noConv = true;
}
// Ramas para jugadores nuevos sin ramas indicadas: la del equipo elegido.
function ramasPorDefecto() { return EQUIPOS[cfg().equipo] ? [cfg().equipo] : ['mix']; }
function alternar(lista, v) { const i = lista.indexOf(v); if (i >= 0) lista.splice(i, 1); else lista.push(v); return lista; }

/* ---------- deslizar hacia la derecha en el plantel ---------- */
let desliz = null;
function iniciarDesliz(ev, el) {
  desliz = { id: el.getAttribute('data-swipe'), x: ev.clientX, y: ev.clientY, el: el, dx: 0 };
}
function moverDesliz(ev) {
  if (!desliz) return;
  const dx = ev.clientX - desliz.x, dy = ev.clientY - desliz.y;
  if (Math.abs(dy) > 25 && Math.abs(dy) > Math.abs(dx)) { desliz.el.style.transform = ''; desliz = null; return; } // es un scroll
  desliz.dx = Math.max(0, dx);
  desliz.el.style.transform = 'translateX(' + Math.min(desliz.dx, 140) + 'px)';
  desliz.el.classList.toggle('listo', desliz.dx > 90);
}
function terminarDesliz() {
  if (!desliz) return;
  const d = desliz; desliz = null;
  d.el.style.transform = ''; d.el.classList.remove('listo');
  if (d.dx > 90) {
    const p = P(d.id);
    if (p) cambiarConvocatoria(p);
    ui.ignoreClickUntil = performance.now() + 400; // que no se abra la ficha
    render();
  } else if (d.dx > 10) {
    ui.ignoreClickUntil = performance.now() + 300;
  }
}

function mostrarTexto(name, text) { ui.modal = { kind: 'text', title: name, text: text }; render(); }

/* ---------- cronómetro del pull ---------- */
// Se usa "pointerdown" (el instante en que el dedo toca la pantalla) y no
// "click" (cuando se levanta el dedo), para medir con más precisión.
function cronometro(a) {
  const pu = ui.pull; if (!pu) return;
  if (a === 'hang' && pu.step === 'timing') {
    pu.relT = marcarSalidaPull();
    pu.ms = null; pu.start = performance.now(); pu.step = 'running';
    render(); requestAnimationFrame(hangTick);
  } else if (a === 'hangStop' && pu.step === 'running') {
    pu.ms = Math.round(performance.now() - pu.start); pu.start = null; pu.step = 'land';
    // El mismo toque no debe "apretar" el botón que aparece debajo del dedo.
    ui.ignoreClickUntil = performance.now() + 600;
    render();
  }
}
/* ---------- proporción: mantener presionado 1 segundo para cambiarla ---------- */
/* ---------- jugador: mantener presionado para marcar o quitar lesión ---------- */
let presionTimer = null, presionBoton = null;
function soltarPresion() {
  clearTimeout(presionTimer); presionTimer = null;
  if (presionBoton) presionBoton.classList.remove('pressing');
  presionBoton = null;
}
function presionarLesion(b) {
  soltarPresion();
  presionBoton = b; b.classList.add('pressing');
  presionTimer = setTimeout(function () {
    presionTimer = null;
    ui.ignoreClickUntil = performance.now() + 500; // al soltar no cuenta como toque
    try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
    ui.modal = { kind: 'lesion', id: b.getAttribute('data-id') };
    if (presionBoton) presionBoton.classList.remove('pressing');
    presionBoton = null;
    render();
  }, 650);
}
// Punto 1: cambia la proporción con que parte el partido (de ahí sigue ABBA o fija).
// Puntos siguientes: cambia solo la proporción de este punto.
function cambiarRatio() {
  const s = derive();
  if (s.point === 1) { store.cfg.startRatio = store.cfg.startRatio === '4M3F' ? '3M4F' : '4M3F'; ui.ratioSwap = false; save(); }
  else ui.ratioSwap = !ui.ratioSwap;
  despuesDeCambiar(s.point === 1 ? 'Proporción del primer punto cambiada' : 'Proporción de este punto cambiada');
}
// Punto 1: cambia quién saca el primer pull (y con eso quién recibe en la 2.ª mitad).
// Puntos siguientes: corrige ataque/defensa solo de este punto.
function cambiarAtaque() {
  const g = store.game, s = derive();
  if (s.point === 1) g.firstOffense = g.firstOffense === 'us' ? 'them' : 'us';
  else {
    g.offenseFix = g.offenseFix || {};
    if (g.offenseFix[s.point]) delete g.offenseFix[s.point];
    else g.offenseFix[s.point] = s.offense === 'us' ? 'them' : 'us';
  }
  save();
  despuesDeCambiar(derive().offense === 'us' ? 'Ahora vamos en ataque (recibimos)' : 'Ahora vamos en defensa (sacamos)');
}
// Si la línea marcada era la sugerida, se vuelve a sugerir con el cambio.
function despuesDeCambiar(texto) {
  const intacta = sugerenciaIntacta() || !ui.sel.length;
  if (intacta) resugerir(derive());
  else ui.sug = null;
  toast(texto + (intacta ? '. Línea sugerida de nuevo.' : '.'));
}
function presionarModo(b, fn) {
  soltarPresion();
  presionBoton = b; b.classList.add('pressing');
  presionTimer = setTimeout(function () {
    presionTimer = null;
    // Evita que al soltar el dedo se cuente además como un toque normal.
    ui.ignoreClickUntil = performance.now() + 800;
    try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
    if (presionBoton) presionBoton.classList.remove('pressing');
    presionBoton = null;
    fn();
    render();
  }, 1000);
}

function alPresionar(ev) {
  const fila = ev.target.closest('[data-swipe]');
  if (fila) { iniciarDesliz(ev, fila); return; }
  const r = ev.target.closest('[data-a="swapRatio"]');
  if (r) { presionarModo(r, cambiarRatio); return; }
  const o = ev.target.closest('[data-a="swapOff"]');
  if (o && store.game) { presionarModo(o, cambiarAtaque); return; }
  const pj = ev.target.closest('[data-les]');
  if (pj && store.game) { presionarLesion(pj); return; }
  const b = ev.target.closest('[data-a="hang"],[data-a="hangStop"]'); if (!b) return;
  ev.preventDefault();
  cronometro(b.getAttribute('data-a'));
}

function alTocar(ev) {
  const b = ev.target.closest('[data-a]'); if (!b) return;
  const a = b.getAttribute('data-a'), v = b.getAttribute('data-v'), id = b.getAttribute('data-id');
  if (performance.now() < ui.ignoreClickUntil) return;
  // El cronómetro se maneja en alPresionar; aquí solo si se usó el teclado.
  if (a === 'hang' || a === 'hangStop') { if (ev.detail === 0) cronometro(a); return; }
  // Tocar dentro de la ventana no la cierra; solo tocar el fondo oscuro.
  if (a === 'closeModal' && b.classList.contains('ov') && ev.target !== b) return;
  const s = store.game ? derive() : null;

  switch (a) {
    case 'tab': ui.tab = v; ui.modal = null; if (ui.view === 'ajustes') ui.view = null; window.scrollTo(0, 0); break;
    case 'openAjustes': ui.view = 'ajustes'; ui.modal = null; window.scrollTo(0, 0); break;
    case 'closeAjustes': ui.view = null; break;
    case 'undo': undo(); return;
    case 'closeModal': ui.modal = null; break;
    case 'secc': ui.abiertos[v] = !ui.abiertos[v]; break;
    case 'equipo': {
      // Cambia de equipo: nombre y tipo de partido. No se permite con un partido en curso.
      if (store.game) { toast('Termina o borra el partido para cambiar de equipo'); break; }
      const c = store.cfg, e = EQUIPOS[v];
      c.equipo = v;
      if (e) { c.club = e.nombre; c.division = e.division; }
      else if (/h[uú]sare[sx]/i.test(c.club)) c.club = 'Mi Club';
      c.mixed = c.division === 'mixto';
      aplicarCategoria(store);
      save(); ui.verOtros = false;
      const n = store.roster.filter(function (p) { return !p.noConv; }).length;
      toast((e ? e.nombre : 'Otro equipo') + ' · ' + n + ' convocados');
      break;
    }

    // línea
    case 'selP': {
      if (lesionado(id)) { toast(label(id) + ' está lesionado. Mantén presionado para habilitarlo.'); break; }
      const i = ui.sel.indexOf(id);
      if (i >= 0) ui.sel.splice(i, 1);
      else if (ui.sel.length >= EN_CANCHA) toast('Ya hay 7 en la línea. Quita a alguien primero.');
      else ui.sel.push(id);
      break;
    }
    case 'suggest': suggestLine(s); break;
    case 'lesBloq': toast(label(id) + ' está lesionado. Mantén presionado para habilitarlo.'); break;
    case 'lesion': {
      const quedo = alternarLesion(id), estaba = ui.sel.indexOf(id) >= 0, intacta = sugerenciaIntacta();
      if (quedo) ui.sel = ui.sel.filter(function (x) { return x !== id; });
      ui.sug = null; ui.modal = null; save();
      // Si estaba en la línea sugerida, el motor completa su reemplazo.
      if (quedo && estaba && intacta && s && s.phase === 'line') { try { suggestLine(derive()); } catch (e) { console.error(e); } }
      toast(quedo ? label(id) + ' queda lesionado: no se sugiere en los próximos puntos' : label(id) + ' vuelve a estar disponible');
      break;
    }
    case 'metaTiempo':
      // Marcador esperado por tiempo: el motor cambia el cierre y el mínimo de participación.
      store.cfg.metaTiempoOn = !store.cfg.metaTiempoOn; save();
      ui.sug = null;
      toast(store.cfg.metaTiempoOn ? 'El motor espera terminar por tiempo en ' + store.cfg.metaTiempo + ' (se cambia en Ajustes)' : 'El motor vuelve a esperar ' + store.cfg.pointsToWin + ' puntos');
      break;
    case 'openWhy': ui.modal = { kind: 'why', title: '¿Por qué esta línea?' }; break;
    case 'openLineInfo': ui.modal = { kind: 'lineinfo', title: 'Línea marcada' }; break;
    case 'clearSel': ui.sel = []; ui.sug = null; break;
    case 'swapRatio':
      // Con teclado (Enter) se cambia directo; con el dedo hay que mantener presionado.
      soltarPresion();
      if (ev.detail === 0) { cambiarRatio(); break; }
      toast('Mantén presionado 1 segundo para cambiar la proporción');
      break;
    case 'swapOff':
      soltarPresion();
      if (ev.detail === 0) { cambiarAtaque(); break; }
      toast('Mantén presionado 1 segundo para cambiar ataque/defensa');
      break;
    case 'confirmLine': {
      if (!ui.sel.length) return;
      const avisos = revisarLinea(s);
      if (avisos.length) {
        ui.modal = { kind: 'confirm', title: '¿Confirmar esta línea?', text: avisos.join(' '), ok: 'Confirmar igual', okClass: 'themfill', cancel: 'Volver', action: 'confirmLineOk' };
        break;
      }
    }
    // sin avisos: sigue directo a confirmar
    // falls through
    case 'confirmLineOk':
      ui.modal = null;
      add({ type: 'line', players: ui.sel.slice(), ratio: currentRatio(s) });
      return;

    // pull
    case 'pullPlayer': ui.pull.player = id || null; ui.pull.step = 'timing'; break;
    case 'pullBack': ui.pull.step = ui.pull.step === 'land' ? 'timing' : 'player'; ui.pull.ms = null; break;
    case 'pullNoTime': ui.pull.relT = marcarSalidaPull(); ui.pull.ms = null; ui.pull.step = 'land'; break;
    case 'hangRedo': ui.pull.ms = null; ui.pull.step = 'timing'; break;
    case 'relRival': ui.pull.relT = marcarSalidaPull(); ui.pull.step = 'land'; break;
    case 'pullIn': {
      const p = ui.pull, saca = quienSaca(s);
      ui.pull = null;
      // Con esto el pull queda completo y se pasa directo al juego.
      add({ type: 'pull', team: saca, player: saca === 'us' ? p.player : null, hang: p.ms, inBounds: v === '1', t: p.relT });
      return;
    }

    // juego
    case 'tapP':
      if (!s.holder) { add({ type: 'pickup', player: id }); return; }
      if (s.holder !== id) add({ type: 'pass', from: s.holder, to: id });
      return;
    case 'goal': ui.pick = { act: 'goal', title: '¿Quién atrapó el gol?', ids: s.line.filter(function (x) { return x !== s.holder; }) }; break;
    case 'throwaway': case 'stall': add({ type: a, player: s.holder }); return;
    case 'drop': ui.pick = { act: 'drop', title: '¿A quién se le cayó el disco?', ids: s.line.filter(function (x) { return x !== s.holder; }) }; break;
    case 'block': ui.pick = { act: 'block', title: '¿Quién hizo el block?', ids: s.line }; break;
    case 'themTurn': add({ type: 'themTurn' }); return;
    case 'themGoal': add({ type: 'themGoal' }); return;
    case 'picked': {
      const k = ui.pick; ui.pick = null;
      if (k.act === 'goal') add({ type: 'goal', from: s.holder || null, to: id });
      else add({ type: k.act, player: id });
      return;
    }
    case 'cancelPick': ui.pick = null; break;

    // timeout
    case 'openTO': ui.modal = { kind: 'timeout', title: 'Timeout' }; break;
    case 'timeout': {
      const quedan = cfg().timeouts - s.to[v];
      if (quedan <= 0) { toast(teamName(v) + ' no tiene timeouts'); break; }
      ui.modal = null; ui.view = null;
      add({ type: 'timeout', team: v });
      keepAwake();
      return;
    }
    case 'toResume': s.last.fin = Date.now(); save(); break;

    // llamado
    // antes = quién tenía el disco; possManual = el usuario eligió la posesión a mano.
    case 'openCall': ui.call = { team: 'us', kind: null, res: null, poss: s.possession, antes: s.possession, possManual: false }; ui.view = 'call'; break;
    case 'cancelCall': ui.view = null; break;
    case 'callTeam': case 'callKind': case 'callRes': {
      const k = ui.call;
      if (a === 'callTeam') { k.team = v; k.out = k.in = null; }
      if (a === 'callKind') { k.kind = v; if (v !== 'Lesión') k.out = k.in = null; }
      if (a === 'callRes') k.res = v;
      // La posesión se sugiere sola según el tipo y la resolución, salvo que se haya elegido a mano.
      if (!k.possManual) k.poss = posesionSugerida(k, k.antes).equipo;
      break;
    }
    case 'callPoss': ui.call.poss = v; ui.call.possManual = true; break;
    case 'asCambio': ui.call = { team: 'us', kind: 'Lesión', res: 'lesion', poss: s.possession, antes: s.possession, possManual: true, out: null, in: null }; ui.view = 'cambio'; break;
    case 'cancelCambio': ui.call = null; ui.view = null; break;
    case 'callOut': ui.call.out = ui.call.out === id ? null : id; break;
    case 'callIn': ui.call.in = ui.call.in === id ? null : id; break;
    case 'saveCall': {
      const k = ui.call; if (!llamadoListo(k)) return;
      ui.view = null;
      if (k.kind === 'Lesión') {
        // Cambio por lesión: no tiene resolución y la posesión no cambia.
        add({ type: 'call', team: k.team, kind: 'Lesión', res: 'lesion', possession: k.antes,
          out: k.team === 'us' ? k.out : null, in: k.team === 'us' ? k.in : null });
        toast(k.team === 'us' ? 'Cambio por lesión guardado' : 'Lesión del rival guardada');
        return;
      }
      add({ type: 'call', team: k.team, kind: k.kind, res: k.res, possession: k.poss });
      toast('Llamado guardado');
      return;
    }

    // Planillero y Asistente
    case 'planInicio': case 'pullAsis': {
      // Sale el pull: se guarda sin detalles (en el primero parte el reloj).
      const relT = marcarSalidaPull();
      add({ type: 'pull', team: quienSaca(s), inBounds: true, auto: true, t: relT });
      return;
    }
    case 'asGol': ui.pick = elegir('golNos', '¿Quién anotó?', s.line, 'Sin registrar', 'us', { sub: 'Gol' }); break;
    case 'asTurn': ui.pick = elegir('turn', '¿Quién perdió el disco?', s.line, 'Sin registrar', 'us', { sub: 'Turnover' }); break;
    case 'asBlk': ui.pick = elegir('blk', '¿Quién interceptó?', s.line, 'Sin registrar', 'us', { sub: 'Intercepción' }); break;
    case 'plGol': ui.pick = elegir('golNos', '¿Quién anotó?', idsNuestros(), 'Sin registrar', 'us', { sub: 'Gol' }); break;
    case 'plBlk': ui.pick = elegir('blk', '¿Quién interceptó?', idsNuestros(), 'Sin registrar', 'us', { sub: 'Intercepción' }); break;
    case 'plGolR':
      if (!idsRivales().length) { add({ type: 'themGoal' }); return; } // sin plantel del rival: solo el marcador
      ui.pick = elegir('golRival', '¿Quién anotó?', idsRivales(), 'Sin registrar', 'th', { sub: 'Gol' }); break;
    case 'plBlkR':
      if (!idsRivales().length) { add({ type: 'themBlock' }); return; }
      ui.pick = elegir('blkRival', '¿Quién interceptó?', idsRivales(), 'Sin registrar', 'th', { sub: 'Intercepción' }); break;
    case 'elegido': case 'elegidoSin': {
      const k = ui.pick; if (!k) break;
      const quien = a === 'elegido' ? id : null;
      ui.pick = null;
      if (k.act === 'golNos') { ui.pick = elegir('astNos', '¿Quién asistió?', sinJugador(k.lista, quien), 'Sin asistencia', 'us', { sub: 'Gol', to: quien }); break; }
      if (k.act === 'golRival') { ui.pick = elegir('astRival', '¿Quién asistió?', sinJugador(k.lista, quien), 'Sin asistencia', 'th', { sub: 'Gol', to: quien }); break; }
      if (k.act === 'astNos') add({ type: 'goal', from: quien, to: k.to });
      else if (k.act === 'astRival') add({ type: 'themGoal', from: quien, to: k.to });
      else if (k.act === 'turn') add({ type: 'throwaway', player: quien });
      else if (k.act === 'blk') add({ type: 'block', player: quien });
      else if (k.act === 'blkRival') add({ type: 'themBlock', player: quien });
      return;
    }

    // Modo de la app (Dashboard)
    case 'modoApp':
      if (store.game) { toast('Cierra el partido en curso para cambiar de modo'); break; }
      store.cfg.modoApp = v; save();
      toast('Modo ' + MODOS_APP[v].nombre);
      break;

    // exportar
    case 'expStats':
      if (exportFile('estadisticas-' + slug(cfg().rival) + '-' + fileStamp() + '.csv', statsCSV(s), mostrarTexto)) toast('Archivo descargado');
      break;
    case 'expEvents':
      if (exportFile('eventos-' + slug(cfg().rival) + '-' + fileStamp() + '.csv', eventsCSV(s), mostrarTexto)) toast('Archivo descargado');
      break;
    // exportar un partido del historial (Dashboard → detalle)
    case 'expHistStats':
    case 'expHistEvents': {
      const rec = listaHist().find(function (r) { return String(r.id) === String(id); });
      if (!rec) break;
      const esStats = a === 'expHistStats';
      const texto = conRegistro(rec, function (sh) { return esStats ? statsCSV(sh) : eventsCSV(sh); });
      const nombre = (esStats ? 'estadisticas-' : 'eventos-') + slug(rec.rival || 'rival') + '-' + fileStamp(rec.fecha) + '.csv';
      if (exportFile(nombre, texto, mostrarTexto)) toast('Archivo descargado');
      break;
    }
    case 'copyTxt': {
      const ta = document.getElementById('exptxt'); ta.select();
      const done = function () { toast('Copiado'); render(); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, function () { try { document.execCommand('copy'); done(); } catch (e) {} });
      } else { try { document.execCommand('copy'); done(); } catch (e) {} }
      return;
    }

    // ajustes y plantel
    case 'npG': ui.newP.g = v; break;
    case 'npRama': alternar(ui.newP.ramas, v); break;
    case 'peRama': {
      const p = P(id); if (!p) break;
      p.ramas = alternar(ramasDe(p).slice(), v);
      // Sin partido creado, la convocatoria sigue a la rama del equipo elegido.
      if (!store.game && EQUIPOS[cfg().equipo]) p.noConv = p.ramas.indexOf(cfg().equipo) < 0;
      save();
      break;
    }
    case 'plRama': ui.plRama = v; break;
    // Elegir quiénes juegan el partido (en Nuevo partido).
    case 'convSel': { const p = P(id); if (p) { p.noConv = !p.noConv; save(); } break; }
    case 'convReset': aplicarCategoria(store); save(); toast('Convocatoria según la rama'); break;
    case 'verOtros': ui.verOtros = !ui.verOtros; break;
    case 'addP': {
      const np = ui.newP;
      if (!String(np.num).trim()) { toast('Falta el número'); break; }
      if (!np.ramas.length) { toast('Marca al menos una rama'); break; }
      const nuevo = { id: uid(), num: String(np.num).trim(), name: np.name.trim(), g: np.g, ramas: np.ramas.slice() };
      convocatoriaInicial(nuevo);
      store.roster.push(nuevo);
      save(); ui.newP = { num: '', name: '', g: np.g, ramas: np.ramas.slice() }; toast('Jugador agregado');
      break;
    }
    case 'addBulk': {
      // Formato: "36 Enzo H man5 av5 gol3 def3" (la evaluación es opcional).
      // Si ya existe un jugador con el mismo número y nombre, se actualiza.
      let nuevos = 0, actualizados = 0, malas = 0;
      ui.bulk.split(/\n/).forEach(function (linea) {
        if (!linea.trim()) return;
        const d = leerLineaPlantel(linea); if (!d) { malas++; return; }
        const existe = store.roster.find(function (p) {
          return p.num === d.num && (p.name || '').toLowerCase() === d.name.toLowerCase();
        });
        if (existe) {
          if (d.g) existe.g = d.g;
          if (d.ramas.length) existe.ramas = d.ramas;
          if (Object.keys(d.ev).length) existe.ev = Object.assign({}, existe.ev || {}, d.ev);
          actualizados++;
        } else {
          const p = { id: uid(), num: d.num, name: d.name, g: d.g || 'M', ramas: d.ramas.length ? d.ramas : ramasPorDefecto() };
          if (Object.keys(d.ev).length) p.ev = d.ev;
          convocatoriaInicial(p);
          store.roster.push(p);
          nuevos++;
        }
      });
      save(); ui.bulk = '';
      toast(nuevos + ' agregados' + (actualizados ? ', ' + actualizados + ' actualizados' : '') + (malas ? ', ' + malas + ' líneas sin número' : ''));
      break;
    }
    case 'copyRoster': {
      // Qué copiar: plantel completo, solo convocados o solo no convocados (desplegable en Plantel).
      const que = ui.copiaQue || 'todos';
      const lista = store.roster.filter(function (p) {
        return que === 'conv' ? !p.noConv : que === 'noconv' ? !!p.noConv : true;
      });
      if (!lista.length) { toast('No hay jugadores en esa lista'); break; }
      const texto = porNumero(lista).map(lineaPlantel).join('\n');
      const nombre = { todos: 'Plantel completo copiado', conv: 'Convocados copiados', noconv: 'No convocados copiados' }[que];
      const listo = function () { toast(nombre + ' (' + lista.length + '). Pégalo en una nota o mensaje.'); render(); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).then(listo, function () { mostrarTexto('plantel.txt', texto); });
      } else mostrarTexto('plantel.txt', texto);
      return;
    }
    case 'rankRol': ui.rankRol = v; break;
    case 'convP': { const p = P(id); if (p) cambiarConvocatoria(p); break; }

    // editar jugador y evaluación privada (coach)
    case 'editP': ui.modal = { kind: 'player', id: id, title: 'Editar jugador' }; break;
    case 'peG': { const p = P(id); if (p) { p.g = v; save(); } break; }
    case 'evSet': {
      const p = P(id); if (!p) break;
      p.ev = p.ev || {};
      p.ev[b.getAttribute('data-k')] = +v;
      save();
      break;
    }
    case 'askDelP': {
      const p = P(id); if (!p) break;
      ui.modal = { kind: 'confirm', title: '¿Quitar a ' + label(id) + '?', text: 'Se borra del plantel junto con su evaluación.' + (store.game ? ' Sus estadísticas del partido en curso dejarán de mostrarse.' : ''), ok: 'Quitar', action: 'delP', id: id };
      break;
    }
    case 'delP': store.roster = store.roster.filter(function (p) { return p.id !== id; }); ui.modal = null; save(); toast('Jugador quitado'); break;
    case 'firstPull': store.cfg.firstPull = v; save(); break;
    case 'startGame':
      if (!convocados().length) return;
      // Recibe el primer pull el equipo que NO lo saca.
      store.game = { firstOffense: cfg().firstPull === 'us' ? 'them' : 'us', events: [], start: null, finishedAt: null, created: Date.now(),
        modo: modoApp() }; // cada partido recuerda su modo
      // Planillero: también el plantel del rival.
      if (store.game.modo === 'planillero') store.game.rivales = rivalesDelPartido();
      ui.sel = []; ui.selFor = null; ui.pull = null; ui.pick = null; ui.view = null;
      save(); ui.tab = 'game';
      break;
    case 'askEnd':
      ui.modal = { kind: 'confirm', title: '¿Finalizar el partido?', text: 'El resultado queda ' + s.us + '-' + s.them + (s.us + s.them > 0 ? ' y se guarda en el Dashboard.' : '. Sin puntos, no se guarda en el Dashboard.') + (v === 'tiempo' ? ' Se cumplió el tiempo.' : ''), ok: 'Finalizar', okClass: 'fill', action: 'endGame' };
      break;
    case 'endGame': ui.modal = null; ui.view = null; ui.tab = 'summary'; ui.dash = 'actual'; if (s.us + s.them > 0) toast('Partido guardado en el Dashboard'); add({ type: 'end' }); return;
    case 'askReset': {
      const conPuntos = s && s.us + s.them > 0;
      ui.modal = conPuntos
        ? { kind: 'confirm', title: '¿Cerrar este partido?', text: 'Queda guardado en el Dashboard con el marcador ' + s.us + '-' + s.them + '. El plantel y los ajustes se mantienen.', ok: 'Cerrar partido', okClass: 'fill', action: 'doReset' }
        : { kind: 'confirm', title: '¿Borrar el partido?', text: 'Todavía no tiene puntos, así que no se guarda. El plantel y los ajustes se mantienen.', ok: 'Borrar', action: 'doReset' };
      break;
    }
    case 'doReset': archivar(); store.game = null; ui.modal = null; ui.view = null; ui.dash = null; save(); break;
    case 'askDiscard':
      ui.modal = { kind: 'confirm', title: '¿Descartar el partido?', text: 'Se borran todos sus eventos y no queda en el Dashboard.', ok: 'Descartar', action: 'doDiscard' };
      break;
    case 'doDiscard':
      if (store.game && store.historial) { const gid = store.game.created; store.historial = store.historial.filter(function (r) { return r.id !== gid; }); }
      store.game = null; ui.modal = null; ui.view = null; ui.dash = null; save(); break;

    // dashboard
    case 'dashModo': ui.dash = v; ui.dashVer = null; window.scrollTo(0, 0); break;
    case 'dashEq': ui.dashEq = v; ui.dashVer = null; break;
    case 'dashRank': ui.dashRank = v; break;
    case 'dashVer': ui.dash = 'historial'; ui.dashVer = v; window.scrollTo(0, 0); break;
    case 'dashVolver': ui.dashVer = null; break;
    case 'askBorrarHist':
      ui.modal = { kind: 'confirm', title: '¿Borrar este partido del historial?', text: 'Sus estadísticas dejan de contar en el Dashboard. No se puede deshacer.', ok: 'Borrar', action: 'borrarHist', id: id };
      break;
    case 'borrarHist': borrarHist(id); ui.dashVer = null; ui.modal = null; toast('Partido borrado del historial'); break;
  }
  render();
}

// Cambios en casillas, números y listas de Ajustes.
function alCambiar(ev) {
  const el = ev.target;
  // Opciones de la pantalla que no se guardan (por ejemplo, qué parte del plantel copiar).
  const opUi = el.getAttribute('data-ui');
  if (opUi) { ui[opUi] = el.value; render(); return; }
  const key = el.getAttribute('data-cfg'); if (!key) return;
  if (key === 'rivalLista') { store.cfg.rivalLista = el.value; actualizarRivales(); save(); return; }
  const c = store.cfg;
  // Nivel del rival y partido crucial corrigen el margen de ventaja escrito.
  if (key === 'rivalNivel' || key === 'crucial') {
    const m0 = c.margenVentaja;
    if (cambiarContexto(c, key, el.type === 'checkbox' ? el.checked : el.value)) toast('Margen de ventaja: +' + m0 + ' → +' + c.margenVentaja);
    save(); render(); return;
  }
  if (el.type === 'checkbox') c[key] = el.checked;
  else if (el.type === 'number') c[key] = Math.max(0, parseInt(el.value, 10) || 0);
  else c[key] = el.value.trim() || DEF_CFG[key];
  if (key === 'margenVentaja' || key === 'margenDesventaja' || key === 'metaTiempo') c[key] = Math.max(1, c[key]);
  if (key === 'minPct') c[key] = Math.min(50, c[key]);
  if (key === 'rivalPlantel') actualizarRivales();
  if (key === 'division') {
    // "mixed" se mantiene para el resto de la app; los del otro género pasan a no convocados.
    c.mixed = c.division === 'mixto';
    if (!store.game) aplicarCategoria(store);
  }
  save(); render();
}

// Texto que se va escribiendo (se guarda sin redibujar para no perder el cursor).
function alEscribir(ev) {
  const el = ev.target;
  // Datos de un jugador en la ventana de edición: se guardan mientras se escribe.
  const campo = el.getAttribute('data-pe');
  if (campo) {
    const p = P(el.getAttribute('data-id')); if (!p) return;
    const valor = el.value.trim();
    if (campo === 'num' && !valor) return; // el número no puede quedar vacío
    p[campo] = valor;
    save();
    return;
  }
  if (el.getAttribute('data-cfg') === 'rivalLista') { store.cfg.rivalLista = el.value; actualizarRivales(); save(); return; }
  const k = el.getAttribute('data-in'); if (!k) return;
  if (k === 'npNum') ui.newP.num = el.value;
  else if (k === 'npName') ui.newP.name = el.value;
  else if (k === 'bulk') ui.bulk = el.value;
}

export function conectarControles(app) {
  app.addEventListener('pointerdown', alPresionar);
  app.addEventListener('pointerup', function () { soltarPresion(); terminarDesliz(); });
  app.addEventListener('pointercancel', function () {
    soltarPresion();
    if (desliz) { desliz.el.style.transform = ''; desliz = null; }
  });
  app.addEventListener('pointermove', moverDesliz);
  // Evita el menú del navegador al mantener presionado el cuadro de proporción.
  app.addEventListener('contextmenu', function (ev) { if (ev.target.closest('[data-a="swapRatio"],[data-a="swapOff"],[data-les]')) ev.preventDefault(); });
  app.addEventListener('click', alTocar);
  app.addEventListener('change', alCambiar);
  app.addEventListener('input', alEscribir);
}
