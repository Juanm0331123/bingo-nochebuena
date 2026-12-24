import { $, $$, LETRAS, celebrar, dibujoFigura, dinero, el, encabezadoCarton, estrella, letraDe, palabraBingo, pedir, plural } from '/comun.js';
import { Bolillero } from '/bolillero.js';
import { DICHOS } from '/dichos.js';
import { Luces, telon } from '/luces.js';
import { Sonido } from '/sonido.js';

const guardados = JSON.parse(localStorage.getItem('bingo-sonido') ?? '{}');
const sonido = new Sonido(guardados);
const bolillero = new Bolillero($('#bolillero'), {
  alChocar: (fuerza, lado) => sonido.choque(fuerza, lado),
  alCaer: () => sonido.caida(),
  alLlegar: (numero) => { sonido.llegada(); mostrarDicho(numero); },
});

let figuras = {};
let e = null;
let red = null;
let bandaHasta = null;
let relojes = [];
const luces = new Luces($('#luces'));
const luego = (ms, hacer) => relojes.push(setTimeout(hacer, ms));
const olvidar = () => { relojes.forEach(clearTimeout); relojes = []; };

const mandar = async (accion, datos) => {
  try { return await pedir(`/host/${accion}`, datos); } catch (error) { mostrarBanda(error.message); return null; }
};

// -- Sonido ------------------------------------------------------------------

const ajustes = $$('[data-ajuste]');
for (const boton of ajustes) {
  const cual = boton.dataset.ajuste;
  boton.setAttribute('aria-pressed', sonido.activos[cual]);
  boton.addEventListener('click', () => {
    const encendido = !sonido.activos[cual];
    sonido.ajustar(cual, encendido);
    boton.setAttribute('aria-pressed', encendido);
    localStorage.setItem('bingo-sonido', JSON.stringify(sonido.activos));
  });
}
for (const evento of ['pointerdown', 'keydown']) addEventListener(evento, () => sonido.activar(), { capture: true });
addEventListener('click', () => { if (e?.estado === 'sala' && e.ronda === 1) sonido.decir('hola', .3); }, { once: true });

// -- Piezas fijas ------------------------------------------------------------

function opciones(caja, lista, alElegir) {
  caja.replaceChildren(...lista.map(([valor, texto]) =>
    el('button', { type: 'button', role: 'radio', 'data-valor': String(valor), onclick: () => alElegir(valor) }, texto)));
}
const elegir = (caja, valor) => {
  for (const b of caja.children) {
    const si = b.dataset.valor === String(valor);
    b.setAttribute('aria-checked', si);
    b.tabIndex = si ? 0 : -1;
  }
};
document.addEventListener('keydown', (ev) => {
  const salto = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
  if (!salto || ev.target.getAttribute?.('role') !== 'radio') return;
  ev.preventDefault();
  const hermanos = [...ev.target.parentElement.children].filter((b) => !b.disabled);
  const otro = hermanos.at((hermanos.indexOf(ev.target) + salto) % hermanos.length);
  otro.focus();
  otro.click();
});

opciones($('#cartones'), [[1, '1'], [2, '2'], [3, '3']], (cartones) => mandar('configurar', { cartones }));
opciones($('#apuesta'), [[false, 'Sin apuesta'], [true, 'Con apuesta']], async (apuesta) => {
  if (await mandar('configurar', { apuesta }) && apuesta) $('#valor').focus();
});
opciones($('#marcado'), [['manual', 'A mano'], ['auto', 'Automático']], (marcado) => mandar('configurar', { marcado }));
opciones($('#ritmo'), [[0, 'A mano'], [7, 'Cada 7 s'], [10, 'Cada 10 s'], [14, 'Cada 14 s']], (ritmo) => mandar('configurar', { ritmo }));

const casillas = new Map();
$('#tablero').append(...LETRAS.map((letra, f) => el('div', { clase: 'fila', 'data-letra': letra },
  el('span', { clase: 'letra' }, letra),
  ...Array.from({ length: 15 }, (_, i) => {
    const n = f * 15 + i + 1;
    const luz = el('span', { clase: 'luz' }, String(n));
    casillas.set(n, luz);
    return luz;
  }))));

const botonesFigura = (alElegir, vetadas = []) => Object.entries(figuras).map(([id, f]) =>
  el('button', { type: 'button', role: 'radio', 'data-valor': id, disabled: vetadas.includes(id), onclick: () => alElegir(id) },
    dibujoFigura(f.muestra), el('span', {}, f.nombre)));

// -- Pintar ------------------------------------------------------------------

function pintar(antes) {
  const enSala = e.estado === 'sala';
  document.body.dataset.vista = e.estado;
  document.body.dataset.papel = (e.ronda - 1) % 5;
  $('#sala').hidden = !enSala;
  $('#juego').hidden = enSala;
  $('#ronda').textContent = `Ronda ${e.ronda}`;
  if (enSala) pintarSala(antes);
  else pintarJuego(antes);
}

// -- Personas y pagos --------------------------------------------------------
// Cada persona conserva su nodo: si alguien cambia mientras el host hace clic, el clic no se pierde.

const sillas = new Map();

function silla(id) {
  const nombre = el('span');
  const nota = el('small');
  const pago = el('input', { type: 'checkbox' });
  const persona = el('button', { clase: 'puesto', type: 'button', onclick: () => abrirPersona(s.j) }, nombre, nota);
  const cobro = el('label', { clase: 'pago' }, pago, 'Pagó');
  const s = { li: el('li', {}, persona, cobro), persona, nombre, nota, pago, cobro };
  pago.addEventListener('change', async () => {
    if (!await mandar('pagar', { id, pagado: pago.checked, cartones: s.j.pide })) pintarSilla(s);
  });
  return s;
}

function pintarSilla(s) {
  const { j } = s;
  const debe = j.pide - j.pagado;
  const estado = j.liberado ? 'esperando otro aparato' : !j.conectado && !e.apuesta && 'sin conexión';
  const cuenta = e.apuesta && `${plural(j.pide, 'cartón', 'cartones')}${!e.valor ? '' : j.pagado && debe ? `, debe ${dinero(debe * e.valor)}` : `, ${dinero(j.pide * e.valor)}`}`;
  s.nombre.textContent = j.nombre;
  s.nota.textContent = estado || cuenta || '';
  s.persona.title = j.conectado ? '' : 'Sin conexión';
  s.persona.classList.toggle('ausente', !j.conectado);
  s.li.className = e.apuesta ? `cobro${debe ? '' : ' pagado'}` : '';
  s.cobro.hidden = !e.apuesta;
  s.pago.checked = !debe;
  s.pago.indeterminate = debe > 0 && j.pagado > 0;
  s.pago.setAttribute('aria-label', `${j.nombre} pagó`);
}

function pintarGente(antes) {
  const total = e.jugadores.length;
  $('#t-gente').textContent = total ? plural(total, 'persona lista', 'personas listas') : 'Todavía no entra nadie';
  const vigentes = new Set(e.jugadores.map((j) => j.id));
  for (const [id, s] of sillas) if (!vigentes.has(id)) { s.li.remove(); sillas.delete(id); }
  $$('#puestos .vacio').forEach((n) => n.remove());
  for (const j of e.jugadores) {
    if (!sillas.has(j.id)) {
      sillas.set(j.id, silla(j.id));
      $('#puestos').append(sillas.get(j.id).li);
      if (antes) sillas.get(j.id).persona.classList.add('nuevo');
    }
    sillas.get(j.id).j = j;
    pintarSilla(sillas.get(j.id));
  }
  $('#puestos').append(...Array.from({ length: Math.max(0, 12 - total) }, () => el('li', { clase: 'puesto vacio', 'aria-hidden': 'true' })));

  const pedidos = e.jugadores.reduce((n, j) => n + j.pide, 0);
  const pagados = e.jugadores.reduce((n, j) => n + j.pagado, 0);
  $('#sala').classList.toggle('con-apuesta', e.apuesta);
  $('#caja').hidden = !e.apuesta;
  $('#c-cartones').textContent = `${pagados} de ${pedidos}`;
  $('#c-recaudado').textContent = dinero(pagados * e.valor);
  $('#c-falta').textContent = dinero((pedidos - pagados) * e.valor);

  elegir($('#apuesta'), e.apuesta);
  $('#campo-valor').hidden = !e.apuesta;
  $('#campo-cartones').hidden = e.apuesta;
  $('#campo-premio').hidden = e.apuesta;
  $('#campo-pozo').hidden = !e.apuesta;
  $('#pozo').replaceChildren(el('strong', {}, dinero(e.pozo)), el('span', {}, pagados ? `${plural(pagados, 'cartón', 'cartones')} × ${dinero(e.valor)}` : 'Sube con cada pago'));
  $('#valor').disabled = pagados > 0;
  $('#valor').title = pagados ? 'Ya hay pagos marcados con este valor' : '';
  if (document.activeElement !== $('#valor')) $('#valor').value = e.valor ? dinero(e.valor) : '';
  $('#empezar').disabled = e.apuesta ? !pagados : !total;
}

const sinHttp = (r) => r.url.replace(/^https?:\/\//, '');

function ayudaRed(r, varias) {
  if (r.internet) return 'Sirve desde cualquier lugar: apunta la cámara al código o abre la dirección.';
  if (r.wifi) return `Conéctate al ${r.nombre} y apunta la cámara al código.`;
  if (varias) return 'Apunta la cámara al código. Si no carga, prueba con la otra dirección.';
  return 'Conéctate a la misma red de este PC y apunta la cámara al código, o escribe la dirección en el navegador.';
}

function mensajeParaElChat() {
  const internet = e.redes.find((r) => r.internet);
  const cable = e.redes.filter((r) => !r.wifi && !r.internet);
  const wifi = e.redes.find((r) => r.wifi);
  return [
    'Bingo de Nochebuena: abre el enlace en tu celular o en tu computador.',
    internet && `Desde cualquier lugar: ${internet.url}`,
    ...cable.map((r, i) => `${i ? 'Si no carga, abre este' : 'Enlace'}: ${r.url}`),
    wifi && `${cable.length ? 'Si ninguno carga, conéctate' : 'Conéctate'} al ${wifi.nombre} y abre: ${wifi.url}`,
  ].filter(Boolean).join('\n');
}

function pintarSala(antes) {
  red = e.redes.find((r) => r.url === red?.url) ?? e.redes[0];
  if (red) {
    const fuente = `/qr.svg?url=${encodeURIComponent(red.url)}`;
    if ($('#qr').getAttribute('src') !== fuente) $('#qr').src = fuente;
    const varias = e.redes.length > 1;
    $('#direccion').hidden = varias;
    // Una dirección larga (la de internet) se parte después de los puntos, sin que la copia cambie.
    const texto = sinHttp(red);
    $('#direccion').classList.toggle('larga', texto.length > 18);
    $('#direccion').replaceChildren(...texto.split(/(?<=\.)/).flatMap((trozo, i) => (i ? [el('wbr'), trozo] : [trozo])));
    $('#ayuda-red').textContent = ayudaRed(red, varias);
    $('#redes').replaceChildren(...(varias ? e.redes : []).map((r) =>
      el('button', { type: 'button', 'aria-pressed': String(r === red), onclick: () => { red = r; pintarSala(e); } },
        el('span', {}, r.nombre), el('strong', {}, sinHttp(r)))));
  } else {
    $('#ayuda-red').textContent = 'Este PC no está conectado a ninguna red. Conéctalo y recarga la página.';
  }

  pintarGente(antes);

  $('#sala').classList.toggle('con-ganadores', e.historial.length > 0);
  $('#bloque-ganadores').hidden = !e.historial.length;
  $('#historial').replaceChildren(...e.historial.slice().reverse().map((h) => el('li', {},
    el('span', {}, `Ronda ${h.ronda}`), el('strong', {}, h.nombres.join(' y ')),
    el('span', {}, h.premio ? `${figuras[h.figura].nombre}: ${h.premio}` : figuras[h.figura].nombre))));

  if (!$('#figuras').children.length) $('#figuras').append(...botonesFigura((figura) => mandar('configurar', { figura })));
  elegir($('#figuras'), e.figura);
  const f = figuras[e.figura];
  $('#detalle').textContent = `${f.detalle}.`;
  if (!e.apuesta && document.activeElement !== $('#premio')) $('#premio').value = e.premio;
  elegir($('#cartones'), e.cartones);
  elegir($('#marcado'), e.marcado);
  $('#empezar').textContent = `Empezar la ronda ${e.ronda}`;
}

function pintarJuego(antes) {
  const f = figuras[e.figura];
  const revision = e.estado === 'revision';
  $('#jugamos-dibujo').replaceChildren(dibujoFigura(f.muestra));
  $('#jugamos-nombre').textContent = f.nombre;
  $('#jugamos-detalle').textContent = f.detalle;
  $('#jugamos-premio').textContent = e.premio ? `Premio: ${e.premio}` : '';
  $('#van').textContent = `${e.cantadas.length} de 75`;
  $('#a-uno').textContent = e.aUno;
  $('#jugadores').replaceChildren(...e.jugadores.map((j) =>
    el('li', { clase: `${j.conectado ? '' : 'ausente'} ${j.enJuego ? '' : 'espera'}`, title: !j.enJuego ? 'Entra en la próxima ronda' : j.conectado ? 'En juego' : 'Sin conexión' },
      el('span', {}, j.nombre), e.apuesta && j.enJuego && el('b', { title: plural(j.pagado, 'cartón', 'cartones') }, `×${j.pagado}`))));

  const salidas = new Set(e.cantadas);
  const ultima = e.cantadas.at(-1);
  const ganan = new Set(revision ? e.ganadores.flatMap((g) => g.forma.map((i) => g.celdas[i])) : []);
  $$('.fila').forEach((fila) => fila.classList.toggle('activa', !revision && ultima !== undefined && fila.dataset.letra === letraDe(ultima)));
  $('.cuentas').classList.toggle('apura', e.aUno > 0);
  for (const [n, luz] of casillas) {
    luz.className = `luz${salidas.has(n) ? ' salio' : ''}${n === ultima && !revision ? ' ultima' : ''}${ganan.has(n) ? ' gana' : ''}`;
  }

  $('#escena').hidden = $('#lado').hidden = $('#mandos-juego').hidden = $('#nueva').hidden = revision;
  $('#victoria').hidden = $('#mandos-victoria').hidden = !revision;
  $('#seguir').hidden = Object.keys(figuras).every((id) => id === e.figura || e.figurasGanadas.includes(id));
  if (revision && (antes?.estado !== 'revision' || antes.ganadores.length !== e.ganadores.length)) pintarVictoria(antes?.estado === 'jugando');

  elegir($('#ritmo'), e.ritmo);
  const quedan = 75 - e.cantadas.length;
  const sacar = $('#sacar');
  sacar.disabled = Boolean(e.girando) || !quedan;
  $('#sacar-texto').textContent = !quedan ? 'Salieron las 75' : e.girando ? 'Girando…' : 'Sacar balota';
  sacar.classList.remove('cuenta');
  if (e.proximaEn && !e.girando) {
    sacar.style.setProperty('--falta', `${e.proximaEn}ms`);
    void sacar.offsetWidth;
    sacar.classList.add('cuenta');
  }
}

function pintarVictoria(conSuspenso) {
  olvidar();
  const g = e.ganadores;
  const tamano = g.length > 2 ? 'varios' : g.length === 2 ? 'dos' : '';
  const cantadas = new Set(e.cantadas);
  const paso = Math.min(420, 2000 / g[0].forma.length);
  const cierres = [];
  const cartones = el('div', { clase: `victoria-cartones ${tamano}${conSuspenso ? ' por-cerrar' : ''}` }, ...g.slice(0, 3).map((x) => {
    let turno = 0;
    return el('div', { clase: 'carton', role: 'img', 'aria-label': `Cartón ${x.serie} de ${x.nombre}` },
      encabezadoCarton(),
      el('div', { clase: 'carton-celdas' }, ...x.celdas.map((n, i) => {
        const gana = x.forma.includes(i);
        const celda = el('div', { clase: `ventana${gana ? ' cerrada' : !n || cantadas.has(n) ? ' salio' : ''}` }, n ? el('span', {}, String(n)) : estrella());
        if (gana) {
          const cuando = conSuspenso ? 1700 + turno++ * paso : 0;
          celda.style.setProperty('--turno', cuando);
          cierres.push(cuando);
        }
        return celda;
      })),
      el('div', { clase: 'carton-pie' }, el('span', {}, `N.º ${x.serie}`), g.length > 1 && el('span', {}, x.nombre)));
  }));
  const nombres = new Intl.ListFormat('es').format(g.map((x) => x.nombre));
  let letra = 0;
  const titulo = el('h2', { clase: tamano, 'aria-label': nombres }, ...nombres.split(/(?<= )/).map((palabra) => el('span', { 'aria-hidden': 'true', style: `--i:${letra++}` }, palabra)));
  const alto = el('div', { clase: 'victoria-alto' }, conSuspenso ? 'Revisando el cartón…' : palabraBingo());
  const f = figuras[e.figura];
  const caja = $('#victoria');
  caja.classList.toggle('revisando', conSuspenso);
  caja.classList.toggle('festeja', !conSuspenso);
  caja.replaceChildren(
    el('div', { clase: 'victoria-texto' }, alto, titulo,
      el('div', { clase: 'victoria-pie' },
        el('p', {}, `${g.length > 1 ? 'Empate. ' : ''}${f.nombre} con ${e.cantadas.length} balotas.`),
        e.premio && el('p', {}, g.length > 1 ? `Se reparten${e.pozo ? '' : ':'} ${e.premio}${e.pozo ? `: ${dinero(Math.floor(e.pozo / g.length))} para cada persona` : ''}` : `Se lleva: ${e.premio}`))),
    cartones);
  if (!conSuspenso) {
    cartones.classList.add('rayos');
    return;
  }
  requestAnimationFrame(() => requestAnimationFrame(() => cartones.classList.remove('por-cerrar')));
  cierres.forEach((cuando) => luego(cuando, () => sonido.marcar(true)));
  luego(Math.max(...cierres) + 650, () => {
    caja.classList.replace('revisando', 'festeja');
    cartones.classList.add('rayos');
    alto.replaceChildren(palabraBingo());
    festejar('confirmado');
  });
}

function festejar(frase) {
  luces.modo('fiesta');
  celebrar({ cohetes: 9, alEstallar: () => sonido.cohete() });
  sonido.decir(frase, sonido.fanfarria());
}

function mostrarDicho(numero) {
  const cinta = $('#dicho');
  cinta.hidden = true;
  if (!DICHOS[numero]) return;
  const caja = $('#bolillero');
  cinta.style.left = `${caja.offsetLeft + bolillero.gx}px`;
  cinta.style.top = `${caja.offsetTop + bolillero.gy + bolillero.gr * .8}px`;
  cinta.textContent = DICHOS[numero];
  void cinta.offsetWidth;
  cinta.hidden = false;
}

function mostrarBanda(texto) {
  if (e?.estado !== 'jugando') return preguntar({ titulo: 'No se pudo', texto, si: 'Entendido' });
  const banda = $('#banda');
  banda.hidden = true;
  void banda.offsetWidth;
  banda.textContent = texto;
  banda.hidden = false;
  clearTimeout(bandaHasta);
  bandaHasta = setTimeout(() => { banda.hidden = true; }, 5000);
}

// -- Novedades ---------------------------------------------------------------

function novedades(antes) {
  const ultima = e.cantadas.at(-1);
  if (e.estado !== 'revision') luces.modo(e.girando ? 'corre' : e.aUno ? 'tension' : 'calma');
  sonido.musica(e.estado === 'sala');
  if (!antes) {
    bolillero.sincronizar(e.cantadas);
    if (e.estado === 'jugando' && ultima) mostrarDicho(ultima);
    if (e.estado === 'revision') luces.modo('fiesta');
    return;
  }

  if (e.estado === 'sala') {
    if (antes.estado === 'sala' && e.jugadores.length > antes.jugadores.length) sonido.entra();
    if (antes.estado === 'sala' && e.jugadores.some((j) => j.pagado > (antes.jugadores.find((x) => x.id === j.id)?.pagado ?? 0))) sonido.moneda();
    if (antes.estado !== 'sala' && e.jugadores.length) sonido.decir('nueva', .4);
  }
  if (e.cantadas.length < antes.cantadas.length || (e.estado !== 'sala' && antes.estado === 'sala')) {
    bolillero.sincronizar(e.cantadas);
    $('#dicho').hidden = true;
  }
  if (e.estado === 'jugando' && antes.estado !== 'jugando') {
    telon(antes.estado === 'sala' ? `Ronda ${e.ronda}` : 'Seguimos por', figuras[e.figura].nombre, dibujoFigura(figuras[e.figura].muestra));
    sonido.telon();
    sonido.decir(e.figura, 1.1);
  }

  if (e.girando && e.girando !== antes.girando) {
    $('#dicho').hidden = true;
    bolillero.girar(e.girando, e.giroMs);
    sonido.redoble(e.giroMs * .00052);
    if (sonido.listo) sonido.cargarVoz(e.girando);
  }
  if (e.cantadas.length === antes.cantadas.length + 1) {
    sonido.campana(letraDe(ultima));
    sonido.decir(String(ultima), .15);
    $('#vivo').textContent = `${letraDe(ultima)} ${ultima}`;
    if (e.cantadas.length === 75) sonido.decir('fin', .4, true);
    else if (e.aUno && !antes.aUno && e.ritmo !== 7) sonido.decir('auno', .4, true);
  }
  if (antes.girando && !e.girando && e.cantadas.length === antes.cantadas.length) bolillero.cancelar(e.cantadas);

  if (e.aviso && e.aviso.id !== antes.aviso?.id) {
    if (e.aviso.tipo === 'falso') {
      mostrarBanda(`Falso bingo de ${e.aviso.nombre}. El juego sigue.`);
      const escena = $('#escena');
      escena.classList.remove('tiembla');
      void escena.offsetWidth;
      escena.classList.add('tiembla');
      sonido.falso();
      sonido.decir('falso', 1.3);
    } else if (e.aviso.tipo === 'empate') {
      festejar('empate');
    } else {
      luces.modo('corre');
      sonido.llegada();
      sonido.decir('bingo', .1);
    }
  }
}

// -- Diálogos ----------------------------------------------------------------

function preguntar({ titulo, texto, si, no, clase = 'principal', cuerpo, otros = [] }) {
  const dialogo = $('#dialogo');
  $('#dialogo-cuerpo').replaceChildren(
    el('h2', {}, titulo), texto ? el('p', {}, texto) : '', cuerpo ?? '',
    el('div', { clase: 'dialogo-botones' },
      no && el('button', { clase: 'boton', value: '' }, no),
      ...otros.map(([valor, nombre]) => el('button', { clase: 'boton', value: valor }, nombre)),
      el('button', { clase: `boton ${clase}`, value: 'si', autofocus: true }, si)));
  dialogo.returnValue = '';
  if (!dialogo.open) dialogo.showModal();
  return new Promise((resolver) => dialogo.addEventListener('close', () => resolver(dialogo.returnValue), { once: true }));
}

async function abrirPersona(j) {
  const respuesta = await preguntar({
    titulo: j.nombre,
    texto: `Para seguir en otro aparato con el mismo cartón, pásalo y entra allá con el nombre ${j.nombre}.${j.pagado && e.valor ? ` Ya pagó ${dinero(j.pagado * e.valor)}: si lo quitas, ese pago deja de contar.` : ''}`,
    si: 'Quitar de la mesa', clase: 'peligro', no: 'Volver', otros: [['pasar', j.liberado ? 'Ya no pasar' : 'Pasar a otro aparato']],
  });
  if (respuesta === 'si') mandar('quitar', { id: j.id });
  if (respuesta === 'pasar') mandar('liberar', { id: j.id });
}

$('#seguir').addEventListener('click', async () => {
  const vetadas = [...e.figurasGanadas, e.figura];
  let figura = ['lleno', 'marco', 'equis', ...Object.keys(figuras)].find((id) => !vetadas.includes(id));
  const nombre = el('p', {});
  const grilla = el('div', { clase: 'figuras', role: 'radiogroup', 'aria-label': 'Figura' });
  const marcar = (id) => { figura = id; elegir(grilla, id); nombre.textContent = `${figuras[id].detalle}.`; };
  grilla.append(...botonesFigura(marcar, vetadas));
  marcar(figura);
  const premio = el('input', { maxlength: 40, placeholder: 'Opcional', autocomplete: 'off', id: 'otro-premio' });
  const respuesta = await preguntar({
    titulo: 'Seguir por otra figura', texto: `Los cartones y las balotas cantadas se quedan como están.${e.pozo ? ` El premio de ${e.premio} ya se ganó: si quieres, pon otro.` : ''}`,
    cuerpo: el('div', { clase: 'reglas' }, grilla, nombre, el('label', { clase: 'campo', for: 'otro-premio' }, 'Premio', premio)),
    si: 'Seguir jugando', no: 'Volver',
  });
  if (respuesta === 'si') mandar('seguir', { figura, premio: premio.value });
});

$('#nueva').addEventListener('click', async () => {
  const respuesta = await preguntar({
    titulo: '¿Reiniciar la ronda?', texto: `Las balotas vuelven al bolillero y todos reciben un cartón nuevo. Las personas y los ganadores se conservan.${!e.apuesta ? '' : e.ganadores.length || e.figurasGanadas.length ? ' Esta ronda ya tuvo ganador: la próxima se vuelve a cobrar.' : ' Los pagos también.'}`,
    si: 'Reiniciar ronda', no: 'Volver',
  });
  if (respuesta === 'si') mandar('nueva');
});

$('#reiniciar').addEventListener('click', async () => {
  const respuesta = await preguntar({
    titulo: '¿Reiniciar todo?', texto: 'Salen todas las personas y se borran los cartones y los ganadores. Cada quien tendrá que entrar de nuevo.',
    si: 'Reiniciar todo', clase: 'peligro', no: 'Volver',
  });
  if (respuesta === 'si') mandar('reiniciar');
});

// -- Botones y teclado -------------------------------------------------------

$('#empezar').addEventListener('click', async () => {
  const deben = e.apuesta ? e.jugadores.filter((j) => j.pagado < j.pide).map((j) => j.nombre) : [];
  if (deben.length && await preguntar({
    titulo: `${plural(deben.length, 'persona no ha', 'personas no han')} pagado todo`,
    texto: `Falta cobrarle a ${new Intl.ListFormat('es').format(deben)}. Si empiezas ya, solo juegan los cartones pagados.`,
    si: 'Empezar así', no: 'Volver',
  }) !== 'si') return;
  if (!e.apuesta) await mandar('configurar', { premio: $('#premio').value });
  mandar('empezar');
});
$('#premio').addEventListener('change', (ev) => mandar('configurar', { premio: ev.target.value }));
$('#valor').addEventListener('input', (ev) => {
  const cifras = ev.target.value.replace(/\D/g, '').slice(0, 7);
  ev.target.value = cifras ? dinero(Number(cifras)) : '';
});
$('#valor').addEventListener('change', async (ev) => {
  if (!await mandar('configurar', { valor: Number(ev.target.value.replace(/\D/g, '')) })) ev.target.value = e.valor ? dinero(e.valor) : '';
});
$('#valor').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ev.target.blur(); });
$('#cerrar').addEventListener('click', () => mandar('nueva'));
const sacar = () => { if (e?.estado === 'jugando' && !e.girando && e.cantadas.length < 75) mandar('sacar'); };
$('#sacar').addEventListener('click', sacar);
$('#copiar').addEventListener('click', async () => {
  let aviso = 'Copiado. Pégalo en el chat';
  try { await navigator.clipboard.writeText(mensajeParaElChat()); } catch { aviso = 'No se pudo copiar'; }
  $('#copiar').textContent = aviso;
  setTimeout(() => { $('#copiar').textContent = 'Copiar enlaces para el chat'; }, 3000);
});
$('#pantalla').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
document.addEventListener('fullscreenchange', () => { $('#pantalla').textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'; });
document.addEventListener('keydown', (ev) => {
  if (ev.code !== 'Space' || ev.repeat || $('#dialogo').open || ev.target.closest('button, input')) return;
  ev.preventDefault();
  sacar();
});

// -- Conexión ----------------------------------------------------------------

await Promise.all([document.fonts.load('850 20px Besley', '0123456789'), document.fonts.load('800 20px Besley', 'BINGO')]);

function conectar() {
  const canal = new EventSource('/host/eventos');
  canal.addEventListener('figuras', (ev) => { figuras = JSON.parse(ev.data); });
  canal.addEventListener('estado', (ev) => {
    const antes = e;
    e = JSON.parse(ev.data);
    $('#corte').hidden = true;
    if (e.estado !== 'revision') olvidar();
    pintar(antes);
    novedades(antes);
  });
  canal.addEventListener('error', () => {
    $('#corte').hidden = false;
    if (canal.readyState === EventSource.CLOSED) setTimeout(conectar, 2000);
  });
}
conectar();
document.addEventListener('visibilitychange', () => { if (!document.hidden && e && !e.girando) bolillero.sincronizar(e.cantadas); });
