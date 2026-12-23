import { $, LETRAS, balota, celebrar, dibujoFigura, dinero, el, encabezadoCarton, estrella, letraDe, palabraBingo, pedir, plural } from '/comun.js';
import { Luces, telon } from '/luces.js';
import { Sonido } from '/sonido.js';

const memoria = {
  get clave() { return localStorage.getItem('bingo-clave'); },
  set clave(v) { v ? localStorage.setItem('bingo-clave', v) : localStorage.removeItem('bingo-clave'); },
};
const sonido = new Sonido({ efectos: localStorage.getItem('bingo-efectos') !== 'no', voz: false, musica: false });

let figuras = {};
let e = null;
let canal = null;
let cartones = [];
let tapados = 0;
let faltabanMarcas = null;

const accion = (nombre, datos) => pedir(`/api/${nombre}`, { clave: memoria.clave, ...datos });

// -- Entrada -----------------------------------------------------------------

$('#titular').append(palabraBingo());
new Luces($('#luces'));

function mostrarEntrada(texto = '') {
  canal?.close();
  canal = null;
  e = null;
  cartones = [];
  tapados = 0;
  $('#cartones').replaceChildren();
  memoria.clave = null;
  $('#mesa').hidden = true;
  $('#corte').hidden = true;
  $('#entrada').hidden = false;
  $('#error').textContent = texto;
  $('#nombre').value = localStorage.getItem('bingo-nombre') ?? '';
}

$('#formulario').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const nombre = $('#nombre').value;
  try {
    const { clave } = await pedir('/api/entrar', { nombre });
    memoria.clave = clave;
    localStorage.setItem('bingo-nombre', nombre.trim());
    $('#nombre').blur();
    conectar();
  } catch (error) {
    $('#error').textContent = error.message;
    $('#nombre').focus();
  }
});

// -- Celular despierto -------------------------------------------------------
// Sin HTTPS el navegador no deja usar Wake Lock; un video mudo en bucle hace lo mismo.

const video = el('video', { src: '/despierto.mp4', loop: true, playsinline: true, 'aria-hidden': 'true', tabindex: '-1', style: 'position:fixed;width:1px;height:1px;opacity:.01;pointer-events:none' });
document.body.append(video);
const despertar = () => {
  sonido.activar();
  if (e && matchMedia('(pointer: coarse)').matches && video.paused) video.play().catch(() => {});
};
for (const evento of ['pointerup', 'keydown']) addEventListener(evento, despertar, { capture: true });

const botonSonido = $('#sonido');
const pintarSonido = () => botonSonido.setAttribute('aria-pressed', sonido.activos.efectos);
pintarSonido();
botonSonido.addEventListener('click', () => {
  sonido.ajustar('efectos', !sonido.activos.efectos);
  localStorage.setItem('bingo-efectos', sonido.activos.efectos ? 'si' : 'no');
  pintarSonido();
});

// -- Cartones ----------------------------------------------------------------

const marcada = (carton, i) => (e.marcado === 'auto' ? carton.celdas[i] === 0 || e.cantadas.includes(carton.celdas[i]) : carton.marcas[i]);
const faltan = (carton) => Math.min(...figuras[e.figura].formas.map((f) => f.filter((i) => !marcada(carton, i)).length));

// Los cartones que faltan por pagar se ven tapados.
const cartonTapado = () => el('div', { clase: 'carton tapado', role: 'img', 'aria-label': 'Cartón tapado: se destapa al pagar' },
  encabezadoCarton(), el('div', { clase: 'tapa' }, estrella(), el('strong', {}, 'Se destapa al pagar')),
  el('div', { clase: 'carton-pie' }, 'Sin pagar'));

function repartir() {
  const nuevos = e.yo.cartones;
  const porTapar = e.apuesta && e.estado === 'sala' ? e.yo.pide - e.yo.pagado : 0;
  const iguales = porTapar === tapados && nuevos.length === cartones.length && nuevos.every((c, i) => c.serie === cartones[i].serie);
  if (iguales) return;
  const conocidos = new Set(cartones.map((c) => c.serie));
  const entrada = e.apuesta && tapados ? ' destapa' : ' reparte';
  cartones = nuevos;
  tapados = porTapar;
  faltabanMarcas = null;
  $('#mesa').classList.toggle('dos', cartones.length + tapados > 1);
  $('#mesa').classList.toggle('tres', cartones.length + tapados > 2);
  $('#cartones').replaceChildren(...cartones.map((carton, k) => el('div', { clase: `carton${conocidos.has(carton.serie) ? '' : entrada}` },
    encabezadoCarton(),
    el('div', { clase: 'carton-celdas' }, ...carton.celdas.map((n, i) => (n
      ? el('button', { type: 'button', clase: 'ventana', 'aria-label': `${letraDe(n)} ${n}`, onclick: () => tocar(k, i) }, el('span', {}, String(n)))
      : el('div', { clase: 'ventana cerrada', role: 'img', 'aria-label': 'Casilla libre' }, estrella())))),
    el('div', { clase: 'carton-pie' }, el('span', {}, `N.º ${carton.serie}`),
      el('button', { type: 'button', clase: 'cambiar', onclick: () => cambiar(k) }, 'Cambiar cartón')))), ...Array.from({ length: tapados }, cartonTapado));
}

const elecciones = [1, 2, 3].map((n) => {
  const precio = el('small');
  const boton = el('button', { type: 'button', role: 'radio', onclick: () => elegirCuantos(n) }, el('b', {}, String(n)), precio);
  $('#elige').append(boton);
  return { n, precio, boton };
});

async function elegirCuantos(n) {
  if (n === e.yo.pide) return;
  try { await accion('pedir', { cartones: n }); sonido.marcar(true); } catch (error) { decir(error.message); }
}

function pintarEleccion() {
  const enSala = e.apuesta && e.estado === 'sala';
  $('#elige').hidden = !enSala;
  $('#salidas').hidden = enSala;
  for (const { n, precio, boton } of elecciones) {
    boton.setAttribute('aria-checked', n === e.yo.pide);
    boton.disabled = n < e.yo.pagado;
    precio.textContent = e.valor ? dinero(n * e.valor) : '';
  }
}

async function cambiar(k) {
  try { await accion('cambiar', { carton: k }); sonido.marcar(true); } catch (error) { decir(error.message); }
}

function tocar(k, i) {
  if (e.estado === 'sala') return decir('Podrás marcar cuando empiece la ronda.');
  if (e.marcado === 'auto' || !e.yo.enJuego) return;
  const carton = cartones[k];
  carton.marcas[i] = !carton.marcas[i];
  sonido.marcar(carton.marcas[i]);
  const celda = $('#cartones').children[k].children[1].children[i];
  celda.classList.remove('toque');
  void celda.offsetWidth;
  celda.classList.toggle('toque', carton.marcas[i]);
  navigator.vibrate?.(12);
  pintarMarcas();
  accion('marcar', { carton: k, celda: i, marcada: carton.marcas[i] }).catch(() => {});
}

function pintarMarcas() {
  cartones.forEach((carton, k) => {
    const nodo = $('#cartones').children[k];
    [...nodo.children[1].children].forEach((celda, i) => {
      if (carton.celdas[i]) celda.setAttribute('aria-pressed', marcada(carton, i));
    });
    nodo.classList.toggle('gana', e.estado !== 'sala' && faltan(carton) === 0);
    $('.cambiar', nodo).hidden = e.estado !== 'sala';
  });
  pintarMensaje();
}

// -- Mensajes ----------------------------------------------------------------

let dicho = null;
function decir(texto) {
  clearTimeout(dicho);
  $('#mensaje').textContent = texto;
  dicho = setTimeout(() => { dicho = null; pintarMensaje(); }, 4000);
}

function textoPago() {
  const { pide, pagado } = e.yo;
  if (!e.valor) return 'Elige tus cartones. El host todavía no pone el valor.';
  if (pagado === pide) return `Pago recibido: ${plural(pide, 'cartón', 'cartones')} en juego. El host empieza la ronda.`;
  const debe = dinero((pide - pagado) * e.valor);
  return pagado ? `Págale ${debe} más al host para destapar lo que falta.` : `Págale ${debe} al host y se ${pide > 1 ? 'destapan tus cartones' : 'destapa tu cartón'}.`;
}

function pintarMensaje() {
  const boton = $('#bingo');
  const gane = e.ganadores.some((g) => g.yo);
  const menos = cartones.length ? Math.min(...cartones.map(faltan)) : null;
  const enRonda = e.estado !== 'sala' && e.yo.enJuego;
  boton.disabled = !(enRonda && menos === 0 && !gane && !e.yo.castigo);

  if (enRonda && e.estado === 'jugando' && menos === 1 && faltabanMarcas > 1) sonido.aUno();
  faltabanMarcas = menos;
  $('#mesa').classList.toggle('falta-uno', enRonda && e.estado === 'jugando' && menos === 1);
  $('#cartones').classList.toggle('rayos', gane);
  if (dicho) return;

  const otros = new Intl.ListFormat('es').format(e.ganadores.filter((g) => !g.yo).map((g) => g.nombre));
  let texto;
  if (e.estado === 'sala') texto = e.apuesta ? textoPago() : 'Ya estás en la mesa. El host empieza la ronda.';
  else if (!e.yo.enJuego) texto = e.apuesta ? 'La ronda empezó sin tu pago. Juegas en la próxima.' : 'La ronda ya empezó. Entras en la próxima.';
  else if (gane) texto = otros ? `¡Ganaste! Empataste con ${otros.replace(/\.$/, '')}.` : '¡Ganaste! Tu cartón está confirmado.';
  else if (e.estado === 'revision') texto = menos === 0 ? `${otros} cantó primero. Si tu cartón está completo, canta ya.` : `${otros} cantó bingo.`;
  else if (e.yo.castigo) texto = `Falso bingo. Puedes cantar otra vez en ${plural(e.yo.castigo, 'balota', 'balotas')}.`;
  else if (menos === 0) texto = 'Cartón completo. ¡Cántalo!';
  else texto = menos === 1 ? 'Te falta 1 número.' : `Te faltan ${menos} números.`;
  $('#mensaje').textContent = texto;
}

$('#bingo').addEventListener('click', async () => {
  try {
    const { valido } = await accion('bingo');
    if (!valido) {
      sonido.falso();
      navigator.vibrate?.([80, 60, 80]);
    }
  } catch (error) { decir(error.message); }
});

// -- Pintar ------------------------------------------------------------------

function pintarSalidas(antes) {
  const caja = $('#salidas');
  if (e.estado === 'sala') {
    caja.replaceChildren(el('p', {}, e.jugadores === 1 ? 'Eres la primera persona en la mesa.' : `Hay ${e.jugadores} personas en la mesa.`));
    return;
  }
  const ultimas = e.cantadas.slice(-5).reverse();
  const nueva = antes && e.cantadas.length > antes.cantadas.length;
  caja.classList.toggle('corre', Boolean(nueva));
  caja.replaceChildren(...Array.from({ length: 5 }, (_, i) => {
    if (!ultimas[i]) return el('span', { clase: 'hueco' });
    const b = balota(ultimas[i]);
    if (!i && nueva) b.classList.add('nueva');
    return b;
  }));
}

function pintar(antes) {
  document.body.dataset.papel = (e.ronda - 1) % 5;
  $('#entrada').hidden = true;
  $('#mesa').hidden = false;
  $('#corte').hidden = true;
  $('#yo').textContent = e.yo.nombre;
  $('#ronda').textContent = `Ronda ${e.ronda}`;
  const f = figuras[e.figura];
  if (antes?.figura !== e.figura) $('#jugamos-dibujo').replaceChildren(dibujoFigura(f.muestra));
  $('#jugamos-nombre').textContent = f.nombre;
  $('#jugamos-detalle').textContent = !e.premio ? f.detalle : `Premio: ${e.premio}${f.formas.length > 1 ? `. ${f.detalle}` : ''}`;
  $('#ver-todas').hidden = e.estado === 'sala';
  if (!antes || antes.cantadas.length !== e.cantadas.length || antes.estado !== e.estado || antes.jugadores !== e.jugadores) pintarSalidas(antes);
  if ($('#todas').open) pintarTodas();
  pintarEleccion();
  repartir();
  pintarMarcas();
}

function pintarTodas() {
  const salidas = new Set(e.cantadas);
  $('#todas-tablero').replaceChildren(...LETRAS.flatMap((letra, c) => [
    el('span', { clase: 'letra' }, letra),
    ...Array.from({ length: 15 }, (_, i) => { const n = c * 15 + i + 1; return el('span', { clase: salidas.has(n) ? 'salio' : '' }, String(n)); }),
  ]));
}
$('#ver-todas').addEventListener('click', () => { pintarTodas(); $('#todas').showModal(); });

function novedades(antes) {
  if (!antes) return;
  if (e.apuesta && e.yo.pagado > antes.yo.pagado) {
    sonido.moneda();
    navigator.vibrate?.([30, 40, 60]);
  }
  if (e.estado === 'jugando' && antes.estado !== 'jugando') telon(antes.estado === 'sala' ? `Ronda ${e.ronda}` : 'Seguimos por', figuras[e.figura].nombre, dibujoFigura(figuras[e.figura].muestra));
  if (e.cantadas.length > antes.cantadas.length) {
    const n = e.cantadas.at(-1);
    $('#vivo').textContent = `Salió ${letraDe(n)} ${n}`;
  }
  if (e.ganadores.some((g) => g.yo) && !antes.ganadores.some((g) => g.yo)) {
    celebrar({ papeles: 110, cohetes: 6 });
    sonido.fanfarria();
    navigator.vibrate?.([60, 40, 60, 40, 200]);
  }
  if (e.aviso?.tipo === 'falso' && e.aviso.id !== antes.aviso?.id && e.aviso.nombre !== e.yo.nombre) decir(`Falso bingo de ${e.aviso.nombre}. El juego sigue.`);
}

// -- Conexión ----------------------------------------------------------------

function conectar() {
  canal?.close();
  canal = new EventSource(`/eventos?clave=${encodeURIComponent(memoria.clave)}`);
  canal.addEventListener('figuras', (ev) => { figuras = JSON.parse(ev.data); });
  canal.addEventListener('estado', (ev) => {
    const antes = e;
    e = JSON.parse(ev.data);
    pintar(antes);
    novedades(antes);
  });
  canal.addEventListener('fuera', () => mostrarEntrada('El host reinició la mesa o tu cartón pasó a otro aparato. Entra de nuevo.'));
  canal.addEventListener('error', () => {
    if (e) $('#corte').hidden = false;
    if (canal?.readyState === EventSource.CLOSED) setTimeout(() => { if (memoria.clave && canal?.readyState === EventSource.CLOSED) conectar(); }, 2000);
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (memoria.clave) conectar();
  despertar();
});

if (memoria.clave) conectar();
else mostrarEntrada();
