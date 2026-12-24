export const LETRAS = ['B', 'I', 'N', 'G', 'O'];
export const letraDe = (n) => LETRAS[Math.floor((n - 1) / 15)];
export const $ = (selector, raiz = document) => raiz.querySelector(selector);
export const $$ = (selector, raiz = document) => [...raiz.querySelectorAll(selector)];
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const dinero = (n) => `$${n.toLocaleString('es-CO', { useGrouping: 'always' })}`;
export const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const SVG = 'http://www.w3.org/2000/svg';
const ESTRELLA = Array.from({ length: 16 }, (_, i) => {
  const radio = i % 2 ? 20 : i % 4 ? 36 : 50;
  const giro = (i * Math.PI) / 8 - Math.PI / 2;
  return `${(50 + radio * Math.cos(giro)).toFixed(1)},${(50 + radio * Math.sin(giro)).toFixed(1)}`;
}).join(' ');

export function el(etiqueta, atributos = {}, ...hijos) {
  const nodo = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) {
    if (valor === false || valor == null) continue;
    if (clave.startsWith('on')) nodo.addEventListener(clave.slice(2), valor);
    else if (clave === 'clase') nodo.className = valor;
    else nodo.setAttribute(clave, valor === true ? '' : valor);
  }
  nodo.append(...hijos.filter((h) => h != null && h !== false));
  return nodo;
}

function svg(etiqueta, atributos, ...hijos) {
  const nodo = document.createElementNS(SVG, etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) nodo.setAttribute(clave, valor);
  nodo.append(...hijos);
  return nodo;
}

export const estrella = () => svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, svg('polygon', { points: ESTRELLA }));

export function dibujoFigura(forma) {
  const llenas = new Set(forma);
  return svg('svg', { viewBox: '0 0 58 58', class: 'figura', 'aria-hidden': 'true' },
    ...Array.from({ length: 25 }, (_, i) => svg('rect', {
      x: (i % 5) * 12, y: Math.floor(i / 5) * 12, width: 10, height: 10, rx: 1.5, class: llenas.has(i) ? 'lleno' : '',
    })));
}

export function balota(numero) {
  const letra = letraDe(numero);
  return el('span', { clase: 'balota', 'data-letra': letra, role: 'img', 'aria-label': `${letra} ${numero}` },
    el('span', {}, el('small', {}, letra), el('b', {}, String(numero))));
}

export const encabezadoCarton = () => el('div', { clase: 'carton-letras', 'aria-hidden': 'true' }, ...LETRAS.map((l) => el('span', {}, l)));

export async function pedir(ruta, datos = {}) {
  let respuesta;
  try {
    respuesta = await fetch(ruta, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-bingo': '1' }, body: JSON.stringify(datos),
    });
  } catch {
    throw new Error('No hay conexión con el bingo. Revisa tu internet o que sigas en la misma red.');
  }
  const cuerpo = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw Object.assign(new Error(cuerpo.error ?? 'No se pudo. Intenta otra vez.'), { codigo: respuesta.status });
  return cuerpo;
}

const PAPELES = ['#f8dcd9', '#d3e6ef', '#d5ebda', '#f7e7b3', '#e5dbf1', '#e3b45c', '#c2272d'];
const CHISPAS = ['#7fb0ff', '#ff7d70', '#fff0cf', '#63e0a5', '#ffc152'];

export function celebrar({ papeles = 170, cohetes = 0, alEstallar = () => {} } = {}) {
  if (sinMovimiento()) return;
  document.querySelector('.confeti')?.remove();
  const lienzo = el('canvas', { clase: 'confeti', 'aria-hidden': 'true' });
  document.body.append(lienzo);
  const escala = Math.min(devicePixelRatio, 2);
  const ancho = lienzo.width = innerWidth * escala;
  const alto = lienzo.height = innerHeight * escala;
  const c = lienzo.getContext('2d');
  const hojas = Array.from({ length: papeles }, (_, i) => ({
    x: Math.random() * ancho, y: -Math.random() * alto * .8 - 20, lado: (6 + Math.random() * 9) * escala,
    cae: (.17 + Math.random() * .2) * alto, vaiven: Math.random() * 6, giro: Math.random() * 6, gira: 2 + Math.random() * 5, color: PAPELES[i % PAPELES.length],
  }));
  const pendientes = Array.from({ length: cohetes }, (_, i) => ({
    sale: .15 + i * .55 + Math.random() * .2, x: (.12 + Math.random() * .76) * ancho, y: (.12 + Math.random() * .3) * alto, color: CHISPAS[i % CHISPAS.length],
  }));
  let subiendo = [];
  let chispas = [];
  const inicio = performance.now();
  let antes = inicio;

  const cuadro = (ahora) => {
    if (!lienzo.isConnected) return;
    const dt = Math.min(.05, (ahora - antes) / 1000);
    const t = (ahora - inicio) / 1000;
    antes = ahora;
    c.clearRect(0, 0, ancho, alto);

    while (pendientes.length && pendientes[0].sale < t) subiendo.push({ ...pendientes.shift(), nace: t });
    c.globalCompositeOperation = 'lighter';
    subiendo = subiendo.filter((q) => {
      const k = (t - q.nace) / .5;
      if (k >= 1) {
        alEstallar();
        for (let i = 0; i < 64; i++) {
          const a = (i / 64) * Math.PI * 2 + Math.random() * .1;
          const v = (i % 2 ? .3 : .19) * alto * (.85 + Math.random() * .3);
          chispas.push({ x: q.x, y: q.y, px: q.x, py: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1, gasta: .55 + Math.random() * .35, color: i % 5 ? q.color : '#fff6dd' });
        }
        return false;
      }
      const y = alto + (q.y - alto) * (1 - (1 - k) ** 2);
      c.strokeStyle = '#ffe2a0';
      c.globalAlpha = .8;
      c.lineWidth = 2.5 * escala;
      c.beginPath();
      c.moveTo(q.x, y);
      c.lineTo(q.x, y + alto * .05 * (1 - k));
      c.stroke();
      return true;
    });
    chispas = chispas.filter((p) => {
      p.vida -= p.gasta * dt;
      if (p.vida <= 0) return false;
      p.px = p.x; p.py = p.y;
      p.vx *= 1 - 1.9 * dt; p.vy = p.vy * (1 - 1.9 * dt) + alto * .13 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      c.globalAlpha = Math.min(1, p.vida * 1.6);
      c.strokeStyle = p.color;
      c.lineWidth = (1 + p.vida * 2.2) * escala;
      c.beginPath();
      c.moveTo(p.px - (p.x - p.px) * 2, p.py - (p.y - p.py) * 2);
      c.lineTo(p.x, p.y);
      c.stroke();
      return true;
    });
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;

    let vivos = 0;
    for (const p of hojas) {
      p.y += p.cae * dt;
      p.giro += p.gira * dt;
      if (p.y > alto + 30) continue;
      vivos += 1;
      c.save();
      c.translate(p.x + Math.sin(p.giro * .6 + p.vaiven) * 22 * escala, p.y);
      c.rotate(p.giro * .5);
      c.scale(1, Math.cos(p.giro));
      c.fillStyle = p.color;
      c.fillRect(-p.lado / 2, -p.lado * .35, p.lado, p.lado * .7);
      c.restore();
    }
    if ((vivos || chispas.length || subiendo.length || pendientes.length) && t < 12) requestAnimationFrame(cuadro);
    else lienzo.remove();
  };
  requestAnimationFrame(cuadro);
}

export const palabraBingo = () => el('div', { clase: 'palabra', role: 'img', 'aria-label': '¡Bingo!' }, ...LETRAS.map((l, i) => {
  const b = el('span', { clase: 'balota letra', 'data-letra': l }, el('span', {}, el('b', {}, l)));
  b.style.setProperty('--i', i);
  return b;
}));
