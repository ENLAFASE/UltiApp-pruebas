// Dibuja la pantalla completa según la pestaña abierta.
// Cada vez que algo cambia se vuelve a llamar a render().
import { store, cfg } from '../almacen.js';
import { ui } from '../ui.js';
import { derive } from '../modelos/partido.js';
import { esc } from '../util/formato.js';
import { viewGame } from './juego.js';
import { viewDashboard } from './dashboard.js';
import { viewSettings } from './ajustes.js';
import { viewPlantel, modalJugador } from './plantel.js';
import { modalPorQue, modalInfoLinea } from './linea.js';
import { icono } from './encabezado.js';
import { label, lesionado } from '../modelos/jugador.js';

const app = document.getElementById('app');

export function render() {
  const y = window.scrollY;
  // Sin partido creado solo existen Partido (crear partido) y Plantel.
  // Ajustes ya no es pestaña: vive dentro de Partido (ui.view = 'ajustes').
  if (ui.tab === 'settings') { ui.tab = 'game'; if (store.game) ui.view = 'ajustes'; }
  if (!store.game && ui.view === 'ajustes') ui.view = null;
  let body;
  if (ui.tab === 'game') body = viewGame();
  else if (ui.tab === 'summary') body = viewDashboard();
  else if (ui.tab === 'roster') body = viewPlantel();
  else body = viewSettings();
  // Durante el partido, la pantalla ocupa exactamente el alto del teléfono (sin desplazar).
  const pantallaFija = ui.tab === 'game' && !!store.game && ui.view !== 'ajustes';
  app.classList.toggle('full', pantallaFija);
  const sinPestanas = pantallaFija && ui.view === 'call';
  app.innerHTML = body + (sinPestanas ? '' : tabs()) + modalHTML() + (ui.toast ? '<div class="toast" role="status">' + esc(ui.toast) + '</div>' : '');
  if (pantallaFija) window.scrollTo(0, 0); else window.scrollTo(0, y);
}

// Aviso breve en la parte inferior ("Llamado guardado").
let toastTimer = null;
export function toast(t) {
  ui.toast = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    ui.toast = null;
    const el = document.querySelector('.toast'); if (el) el.remove();
  }, 1800);
}

// Barra inferior (ícono + nombre): primero Plantel y después Partido.
// Con partido creado se suman Resumen y Ajustes.
function tabs() {
  function t(id, txt) {
    return '<button class="tab" data-a="tab" data-v="' + id + '"' + (ui.tab === id ? ' aria-current="page"' : '') + '>' +
      icono(id) + '<span>' + txt + '</span></button>';
  }
  return '<nav class="tabs" aria-label="Secciones"><div class="tabs-in tres">' +
    (store.game
      ? t('roster', 'Plantel') + t('game', 'Partido') + t('summary', 'Dashboard')
      : t('roster', 'Plantel') + t('game', 'Nuevo partido') + t('summary', 'Dashboard')) + '</div></nav>';
}

// Ventanas que suben desde abajo: timeout, confirmar, texto exportado.
function modalHTML() {
  const m = ui.modal; if (!m) return '';
  let h = '<div class="ov" data-a="closeModal"><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(m.title || '') + '">';
  if (m.kind === 'timeout') {
    const s = derive(), c = cfg();
    const quedan = { us: Math.max(0, c.timeouts - s.to.us), them: Math.max(0, c.timeouts - s.to.them) };
    function boton(t, clase, nombre) {
      return '<button class="btn ' + clase + '" data-a="timeout" data-v="' + t + '"' + (quedan[t] ? '' : ' disabled') + '>' +
        esc(nombre) + '<br><small>' + (quedan[t] ? 'Quedan ' + quedan[t] : 'Sin timeouts') + '</small></button>';
    }
    h += '<h2 class="h2 disp">¿Quién pide timeout?</h2><div class="grid2 team-toggle to-pick">' + boton('us', 'us', c.club) + boton('them', 'th', c.rival) + '</div>' +
      '<p class="muted" style="margin:0">Se activará una cuenta regresiva de ' + (c.toSecs || 60) + ' segundos.</p>' +
      '<button class="btn full" data-a="closeModal">Cancelar</button>';
  } else if (m.kind === 'why') {
    h += modalPorQue();
  } else if (m.kind === 'lineinfo') {
    h += modalInfoLinea(derive());
  } else if (m.kind === 'lesion') {
    const les = lesionado(m.id);
    h += '<h2 class="h2 disp">' + (les ? '✚ ' : '') + esc(label(m.id)) + '</h2>' +
      '<p style="margin:0">' + (les
        ? 'Está marcado como lesionado. Si ya puede jugar, habilítalo: volverá a aparecer en la línea y el motor lo considerará de nuevo.'
        : '¿Se lesionó y no vuelve a jugar? Queda bloqueado por el resto del partido: no se puede elegir y el motor no lo sugiere. Para habilitarlo, mantén presionado de nuevo.') + '</p>' +
      '<div class="grid2"><button class="btn" data-a="closeModal">Cancelar</button>' +
      '<button class="btn ' + (les ? 'fill' : 'danger') + '" data-a="lesion" data-id="' + m.id + '">' + (les ? 'Habilitar' : '✚ Marcar lesionado') + '</button></div>';
  } else if (m.kind === 'player') {
    h += modalJugador(m.id);
  } else if (m.kind === 'confirm') {
    h += '<h2 class="h2 disp">' + esc(m.title) + '</h2><p style="margin:0">' + esc(m.text) + '</p><div class="grid2"><button class="btn" data-a="closeModal">' + esc(m.cancel || 'Cancelar') + '</button><button class="btn ' + (m.okClass || 'danger') + '" data-a="' + m.action + '"' + (m.id ? ' data-id="' + m.id + '"' : '') + '>' + esc(m.ok) + '</button></div>';
  } else if (m.kind === 'text') {
    h += '<h2 class="h2 disp">' + esc(m.title) + '</h2><p class="muted" style="margin:0">La descarga no está disponible aquí. Copia el contenido y pégalo en una hoja de cálculo.</p><textarea readonly id="exptxt">' + esc(m.text) + '</textarea><div class="grid2"><button class="btn" data-a="closeModal">Cerrar</button><button class="btn fill" data-a="copyTxt">Copiar</button></div>';
  }
  return h + '</div></div>';
}
