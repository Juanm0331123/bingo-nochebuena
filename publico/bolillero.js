import { letraDe, sinMovimiento } from '/comun.js';

const COLOR = { B: '#2f62b5', I: '#d23b33', N: '#efe4d6', G: '#2c8a5f', O: '#e08a1e' };
const RADIO = .072;
const GRAVEDAD = 13;
const PASO = 1 / 240;
const TAU = Math.PI * 2;

const azar = (a, b) => a + Math.random() * (b - a);
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = (t) => t * t * (3 - 2 * t);
const llega = (t) => 1 - (1 - t) ** 3;
const rebota = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
const BRILLO = { B: '#7fb0ff', I: '#ff8377', N: '#fff0cf', G: '#63e0a5', O: '#ffc152' };

const mezclar = (hex, con, cuanto) => {
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${n.map((v) => Math.round(v + (con - v) * cuanto)).join(' ')})`;
};

function pintarBola(c, numero, r, conLetra) {
  const letra = letraDe(numero);
  const color = COLOR[letra];
  c.fillStyle = color;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  c.fillStyle = '#fffaf3';
  c.beginPath();
  c.arc(0, 0, r * .67, 0, TAU);
  c.fill();
  if (letra === 'N') {
    c.strokeStyle = '#b79f8b';
    c.lineWidth = r * .05;
    c.stroke();
  }
  c.fillStyle = '#2b0713';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  if (conLetra) {
    c.font = `800 ${r * .34}px Besley`;
    c.fillText(letra, 0, -r * .24);
    c.font = `850 ${r * .74}px Besley`;
    c.fillText(numero, 0, r * .37);
  } else {
    c.font = `850 ${r * .84}px Besley`;
    c.fillText(numero, 0, r * .29);
  }
}

function pintarBrillo(c, r) {
  const sombra = c.createRadialGradient(-r * .3, -r * .38, r * .15, 0, 0, r);
  sombra.addColorStop(0, 'rgb(255 255 255 / .2)');
  sombra.addColorStop(.55, 'rgb(40 0 14 / 0)');
  sombra.addColorStop(.86, 'rgb(40 0 14 / .24)');
  sombra.addColorStop(1, 'rgb(40 0 14 / .5)');
  c.fillStyle = sombra;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  const luz = c.createRadialGradient(-r * .42, -r * .6, 0, -r * .42, -r * .6, r * .32);
  luz.addColorStop(0, 'rgb(255 255 255 / .85)');
  luz.addColorStop(1, 'rgb(255 255 255 / 0)');
  c.fillStyle = luz;
  c.beginPath();
  c.arc(-r * .42, -r * .6, r * .32, 0, TAU);
  c.fill();
}

export class Bolillero {
  constructor(lienzo, { alChocar = () => {}, alCaer = () => {}, alLlegar = () => {} } = {}) {
    this.lienzo = lienzo;
    this.c = lienzo.getContext('2d');
    this.alChocar = alChocar;
    this.alCaer = alCaer;
    this.alLlegar = alLlegar;
    this.golpe = null;
    this.chispas = [];
    this.bolas = [];
    this.actores = [];
    this.angulo = 0;
    this.giro = null;
    this.puerta = 0;
    this.quietoDesde = 0;
    new ResizeObserver(() => this.medir()).observe(lienzo);
  }

  medir() {
    const { width: w, height: h } = this.lienzo.getBoundingClientRect();
    if (w < 40 || h < 40) return;
    const techo = document.querySelector('#luces').offsetHeight + 4;
    this.escala = Math.min(devicePixelRatio || 1, 2);
    this.lienzo.width = Math.round(w * this.escala);
    this.lienzo.height = Math.round(h * this.escala);
    this.w = w;
    this.h = h;
    this.rRiel = limitar(h * .062, 14, 40);
    this.R = Math.min((h - techo - this.rRiel * 2 - 44) / 2, w * .27);
    this.cx = this.R + 38;
    this.yRiel = h - this.rRiel - 12;
    this.cy = Math.min(techo + this.R + 12, this.yRiel - this.rRiel - 16 - this.R);
    const libre = w - (this.cx + this.R);
    this.gx = this.cx + this.R + libre / 2;
    this.gr = Math.min((this.yRiel - this.rRiel - 16 - techo) * .47, libre * .4);
    this.gy = techo + (this.yRiel - this.rRiel - 10 - techo) / 2;
    this.x0 = this.cx + this.R * .84 + this.rRiel + 14;
    this.pasoRiel = this.rRiel * 2 + 7;
    this.cupo = Math.max(1, Math.floor((w - this.x0 - this.rRiel - 8) / this.pasoRiel) + 1);
    this.dibujos = new Map();
    this.oro = this.c.createConicGradient(-2.2, this.cx, this.cy);
    ['#fff0bf', '#e3b45c', '#94641d', '#e3b45c', '#ffe7a6', '#c08a34', '#7d5215', '#d9a94f', '#fff0bf'].forEach((color, i) => this.oro.addColorStop(i / 8, color));
    this.brillo = this.estampar(this.R * RADIO, (r) => pintarBrillo(this._c, r));
    for (const a of this.actores) Object.assign(a, this.lugar(a.puesto), { t0: null });
    this.pintar();
  }

  estampar(r, pintor) {
    const lado = Math.ceil((r + 1) * 2 * this.escala);
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = lado;
    this._c = lienzo.getContext('2d');
    this._c.translate(lado / 2, lado / 2);
    this._c.scale(this.escala, this.escala);
    pintor(r);
    return { lienzo, lado: lado / this.escala };
  }

  dibujo(numero) {
    if (!this.dibujos.has(numero)) {
      this.dibujos.set(numero, this.estampar(this.R * RADIO, (r) => pintarBola(this._c, numero, r, false)));
    }
    return this.dibujos.get(numero);
  }

  // puesto -1 es la balota grande; de 0 en adelante, el riel.
  lugar(puesto) {
    if (puesto < 0) return { x: this.gx, y: this.gy, r: this.gr };
    return { x: this.x0 + puesto * this.pasoRiel, y: this.yRiel, r: this.rRiel };
  }

  sincronizar(cantadas) {
    this.giro = null;
    this.golpe = null;
    this.chispas = [];
    this.puerta = 0;
    const fuera = new Set(cantadas);
    this.bolas = [];
    for (let n = 1; n <= 75; n++) {
      if (fuera.has(n)) continue;
      const a = azar(0, TAU);
      const d = Math.sqrt(Math.random()) * .88;
      this.bolas.push({ n, x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, a: azar(-.6, .6), va: 0 });
    }
    this.callado = true;
    for (let i = 0; i < 700; i++) this.avanzar(PASO, 0);
    this.callado = false;
    for (const b of this.bolas) b.a = azar(-.5, .5);
    if (!this.w) this.medir();
    this.actores = cantadas.slice().reverse().slice(0, this.cupo + 1)
      .map((n, i) => ({ n, puesto: i - 1, giro: 0, ...this.lugar(i - 1) }));
    this.pintar();
  }

  girar(numero, duracion) {
    if (!this.w) return;
    const ahora = performance.now();
    for (const a of this.actores) this.mover(a, a.puesto + 1, ahora, a.puesto < 0 ? 620 : 520);
    if (sinMovimiento()) {
      this.bolas = this.bolas.filter((b) => b.n !== numero);
      this.actores.unshift({ n: numero, puesto: -1, giro: 0, ...this.lugar(-1) });
      return this.pintar();
    }
    this.giro = { numero, inicio: ahora, duracion, etapa: 'gira' };
    this.despertar();
  }

  // El bingo llegó con la balota en el aire: se devuelve.
  cancelar(cantadas) { this.sincronizar(cantadas); }

  mover(actor, puesto, inicio, dura, curva = llega) {
    Object.assign(actor, { puesto, t0: inicio, dura, curva, de: { x: actor.x, y: actor.y, r: actor.r, giro: actor.giro } });
  }

  despertar() {
    this.quietoDesde = 0;
    if (this.corriendo) return;
    this.corriendo = true;
    this.antes = performance.now();
    requestAnimationFrame((t) => this.cuadro(t));
  }

  cuadro(ahora) {
    const dt = limitar((ahora - this.antes) / 1000, 0, .034);
    this.antes = ahora;
    const omega = this.velocidad(ahora);
    this.angulo += omega * dt;
    const pasos = Math.max(1, Math.round(dt / PASO));
    for (let i = 0; i < pasos; i++) this.avanzar(PASO, omega);
    this.dirigir(ahora);
    this.pintar();

    const inquietas = this.bolas.some((b) => Math.hypot(b.vx, b.vy) > .12);
    if (this.giro || this.golpe || omega > 0 || this.actores.some((a) => a.t0 !== null && a.t0 !== undefined)) this.quietoDesde = 0;
    else this.quietoDesde ||= ahora;
    const descansa = this.quietoDesde && (ahora - this.quietoDesde > 2200 || (!inquietas && ahora - this.quietoDesde > 300));
    if (descansa) this.corriendo = false;
    else requestAnimationFrame((t) => this.cuadro(t));
  }

  velocidad(ahora) {
    if (!this.giro) return 0;
    const t = (ahora - this.giro.inicio) / this.giro.duracion;
    return 3.5 * suave(limitar(t / .14, 0, 1)) * (1 - suave(limitar((t - .5) / .3, 0, 1)));
  }

  // -- Coreografía de la balota que sale -----------------------------------

  dirigir(ahora) {
    for (const a of this.actores) {
      if (a.t0 === null || a.t0 === undefined || a.guiado) continue;
      const t = limitar((ahora - a.t0) / a.dura, 0, 1);
      const k = a.curva(t);
      const fin = this.lugar(a.puesto);
      const x = a.de.x + (fin.x - a.de.x) * k;
      a.y = a.de.y + (fin.y - a.de.y) * k;
      a.r = a.de.r + (fin.r - a.de.r) * k;
      if (a.puesto > 0) a.giro = (x - fin.x) / a.r;
      if (a.vuela) a.giro = -TAU * 1.5 * (1 - llega(t));
      if (a.vuela && t > .62) { a.vuela = false; a.giro = 0; this.estallar(a, ahora); }
      a.x = x;
      if (t === 1) { a.t0 = null; a.giro = 0; }
    }
    this.actores = this.actores.filter((a) => a.puesto < this.cupo || a.t0 !== null);

    const g = this.giro;
    if (!g) return;
    const t = (ahora - g.inicio) / g.duracion;
    const radio = this.R * RADIO;
    this.puerta = suave(limitar((t - .5) / .06, 0, 1)) * (1 - suave(limitar((t - .8) / .1, 0, 1)));

    if (g.etapa === 'gira' && t > .52) {
      const i = this.bolas.findIndex((b) => b.n === g.numero);
      if (i < 0) { this.giro = null; return; }
      const [b] = this.bolas.splice(i, 1);
      g.bola = { n: b.n, puesto: -1, guiado: true, x: this.cx + b.x * this.R, y: this.cy + b.y * this.R, r: radio, giro: b.a, t0: ahora };
      g.de = { ...g.bola };
      this.actores.unshift(g.bola);
      g.etapa = 'baja';
    }
    if (g.etapa === 'baja') {
      const k = suave(limitar((t - .52) / .13, 0, 1));
      g.bola.x = g.de.x + (this.cx - g.de.x) * k;
      g.bola.y = g.de.y + (this.cy + this.R - radio - g.de.y) * k;
      if (k === 1) { g.etapa = 'cae'; g.desde = g.bola.y; this.alCaer(); }
    }
    if (g.etapa === 'cae') {
      const k = limitar((t - .65) / .09, 0, 1);
      g.bola.y = g.desde + (this.yRiel - this.rRiel * .2 - g.desde) * k * k;
      g.bola.r = radio + (this.rRiel - radio) * k;
      if (k === 1) {
        g.bola.guiado = false;
        this.mover(g.bola, -1, ahora, g.duracion * .25, rebota);
        g.bola.vuela = true;
        g.etapa = 'vuela';
      }
    }
    if (t >= 1) this.giro = null;
  }

  // Destello cuando la balota llega a su puesto.
  estallar(actor, ahora) {
    this.golpe = { inicio: ahora, color: BRILLO[letraDe(actor.n)] };
    this.chispas = Array.from({ length: 34 }, (_, i) => ({ a: (i / 34) * TAU + azar(-.08, .08), v: azar(.5, 1.15), r: azar(1.5, 4), gira: azar(-.4, .4) }));
    this.alLlegar(actor.n);
  }

  pintarGolpe(ahora) {
    const { c, gx, gy, gr } = this;
    const t = (ahora - this.golpe.inicio) / 1500;
    if (t >= 1) { this.golpe = null; return; }
    c.save();
    c.translate(gx, gy);
    c.globalCompositeOperation = 'lighter';
    const largo = gr * (1.15 + 1.1 * llega(t));
    const haz = c.createRadialGradient(0, 0, gr * .9, 0, 0, largo);
    haz.addColorStop(0, this.golpe.color);
    haz.addColorStop(1, 'rgb(0 0 0 / 0)');
    c.fillStyle = haz;
    c.globalAlpha = .55 * (1 - t) ** 1.4;
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + t * .5;
      c.moveTo(0, 0);
      c.arc(0, 0, largo, a, a + TAU / 34);
      c.closePath();
    }
    c.fill();
    c.strokeStyle = this.golpe.color;
    c.globalAlpha = .8 * (1 - t) ** 2;
    c.lineWidth = gr * .09 * (1 - t);
    c.beginPath();
    c.arc(0, 0, gr * (1 + .5 * llega(Math.min(1, t * 1.6))), 0, TAU);
    c.stroke();
    c.fillStyle = '#ffeab5';
    for (const p of this.chispas) {
      const d = gr * (1 + p.v * llega(t));
      c.globalAlpha = (1 - t) ** 1.3;
      c.beginPath();
      c.arc(Math.cos(p.a + p.gira * t) * d, Math.sin(p.a + p.gira * t) * d + gr * .5 * t * t, p.r * (1 - t * .7), 0, TAU);
      c.fill();
    }
    c.restore();
  }

  // -- Física ---------------------------------------------------------------

  avanzar(dt, omega) {
    const { bolas } = this;
    const freno = omega > .05 ? .9995 : .992;
    for (const b of bolas) {
      b.vy += GRAVEDAD * dt;
      if (omega > .05) {
        const d = Math.hypot(b.x, b.y);
        const agarre = suave(limitar((d - .35) / .5, 0, 1)) * 9 * dt;
        b.vx += (-omega * b.y * 1.05 - b.vx) * agarre + azar(-1, 1) * .05;
        b.vy += (omega * b.x * 1.05 - b.vy) * agarre + azar(-1, 1) * .05;
      }
      b.vx *= freno;
      b.vy *= freno;
      b.va *= .995;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.va * dt;
    }

    this.separar();
    this.separar();
    this.contener();
  }

  separar() {
    const { bolas } = this;
    const minimo = RADIO * 2;
    for (let i = 0; i < bolas.length; i++) {
      const p = bolas[i];
      for (let j = i + 1; j < bolas.length; j++) {
        const q = bolas[j];
        const dx = q.x - p.x;
        if (dx > minimo || dx < -minimo) continue;
        const dy = q.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minimo * minimo || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const encima = (minimo - d) * .4;
        p.x -= nx * encima; p.y -= ny * encima;
        q.x += nx * encima; q.y += ny * encima;
        const v = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (v <= 0) continue;
        const impulso = v * (v > .5 ? .82 : .5);
        p.vx -= impulso * nx; p.vy -= impulso * ny;
        q.vx += impulso * nx; q.vy += impulso * ny;
        const roce = ((q.vx - p.vx) * -ny + (q.vy - p.vy) * nx) * .4;
        p.va += roce; q.va += roce;
        if (v > 1 && !this.callado) this.alChocar(v, p.x);
      }
    }

  }

  contener() {
    const borde = 1 - RADIO - .012;
    for (const b of this.bolas) {
      const d = Math.hypot(b.x, b.y);
      if (d <= borde) continue;
      const nx = b.x / d;
      const ny = b.y / d;
      b.x = nx * borde;
      b.y = ny * borde;
      const v = b.vx * nx + b.vy * ny;
      if (v > 0) {
        const devuelve = v * (v > .5 ? 1.45 : 1);
        b.vx -= devuelve * nx;
        b.vy -= devuelve * ny;
        if (v > 1.1 && !this.callado) this.alChocar(v, b.x);
      }
      b.va += ((b.vx * -ny + b.vy * nx) / RADIO - b.va) * .06;
    }
  }

  // -- Dibujo ---------------------------------------------------------------

  pintar() {
    if (!this.w) return;
    const { c, cx, cy, R } = this;
    c.setTransform(this.escala, 0, 0, this.escala, 0, 0);
    c.clearRect(0, 0, this.w, this.h);

    const ahora = performance.now();
    const piso = this.yRiel + this.rRiel + 5;

    // Patas y base
    c.fillStyle = this.oro;
    for (const lado of [-1, 1]) {
      c.beginPath();
      c.moveTo(cx + lado * R * .3, cy + R * .5);
      c.lineTo(cx + lado * R * .4, cy + R * .5);
      c.lineTo(cx + lado * R * .84, piso);
      c.lineTo(cx + lado * R * .72, piso);
      c.fill();
    }

    // Riel
    c.lineCap = 'butt';
    c.fillStyle = '#290611';
    c.fillRect(0, piso - 10, this.w, 11);
    const barra = c.createLinearGradient(0, piso - 3, 0, piso + 3);
    ['#fff0bf', '#e3b45c', '#8a5f1e'].forEach((color, i) => barra.addColorStop(i / 2, color));
    c.fillStyle = barra;
    c.fillRect(0, piso - 3, this.w, 6);

    // Cuna de la balota grande
    c.strokeStyle = '#7a3447';
    c.lineWidth = 3;
    c.fillStyle = '#290611';
    c.beginPath();
    c.arc(this.gx, this.gy, this.gr + 5, 0, TAU);
    c.fill();
    c.stroke();

    // Jaula: fondo y alambre de atrás
    const hondo = c.createRadialGradient(cx - R * .25, cy - R * .35, R * .1, cx, cy, R);
    hondo.addColorStop(0, '#4d1526');
    hondo.addColorStop(1, '#1c030b');
    c.fillStyle = hondo;
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    c.fill();
    this.alambre(.34, 1.2);

    const r = R * RADIO;
    for (const b of this.bolas) {
      const d = this.dibujo(b.n);
      const x = cx + b.x * R;
      const y = cy + b.y * R;
      c.save();
      c.translate(x, y);
      c.save();
      c.rotate(b.a);
      c.drawImage(d.lienzo, -d.lado / 2, -d.lado / 2, d.lado, d.lado);
      c.restore();
      c.drawImage(this.brillo.lienzo, -this.brillo.lado / 2, -this.brillo.lado / 2, this.brillo.lado, this.brillo.lado);
      c.restore();
    }
    this.alambre(.3, 1.6);

    // Reflejo del vidrio
    c.save();
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    c.clip();
    const vidrio = c.createLinearGradient(cx - R * .8, cy - R, cx + R * .1, cy + R * .1);
    vidrio.addColorStop(0, 'rgb(255 255 255 / .22)');
    vidrio.addColorStop(1, 'rgb(255 255 255 / 0)');
    c.fillStyle = vidrio;
    c.beginPath();
    c.arc(cx, cy, R * .95, Math.PI * .98, Math.PI * 1.62);
    c.arc(cx + R * .16, cy + R * .2, R * .98, Math.PI * 1.6, Math.PI * 1.02, true);
    c.fill();
    c.restore();

    // Aro con la puerta abajo
    const abre = Math.asin(limitar((r * 1.5) / R, 0, 1)) * this.puerta;
    for (const [color, grosor, corre] of [['#5e3b0d', R * .078, 0], [this.oro, R * .056, 0]]) {
      c.strokeStyle = color;
      c.lineWidth = grosor;
      c.beginPath();
      c.arc(cx, cy, R + corre, Math.PI / 2 + abre, Math.PI / 2 + TAU - abre);
      c.stroke();
    }
    c.fillStyle = '#5e3b0d';
    for (let i = 0; i < 24; i++) {
      const a = this.angulo + (i * TAU) / 24;
      if (Math.abs(Math.atan2(Math.cos(a), Math.sin(a))) < abre + .04 && this.puerta > 0) continue;
      c.beginPath();
      c.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, R * .011, 0, TAU);
      c.fill();
    }

    // Manivela
    const mx = cx + Math.cos(this.angulo) * R * .27;
    const my = cy + Math.sin(this.angulo) * R * .27;
    c.lineCap = 'round';
    c.strokeStyle = '#e3b45c';
    c.lineWidth = R * .045;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(mx, my);
    c.stroke();
    c.fillStyle = '#e3b45c';
    c.beginPath();
    c.arc(cx, cy, R * .055, 0, TAU);
    c.fill();
    c.fillStyle = '#c2272d';
    c.strokeStyle = '#8f1219';
    c.lineWidth = R * .012;
    c.beginPath();
    c.arc(mx, my, R * .055, 0, TAU);
    c.fill();
    c.stroke();

    if (this.golpe) this.pintarGolpe(ahora);
    for (let i = this.actores.length - 1; i >= 0; i--) {
      const a = this.actores[i];
      if (a.vuela) this.estela(a);
      c.save();
      c.translate(a.x, a.y);
      c.save();
      c.rotate(a.giro);
      pintarBola(c, a.n, a.r, true);
      c.restore();
      pintarBrillo(c, a.r);
      c.restore();
    }
  }

  estela(a) {
    const { c } = this;
    c.save();
    c.fillStyle = COLOR[letraDe(a.n)];
    for (let i = 5; i > 0; i--) {
      const k = i / 6;
      c.globalAlpha = .16 * (1 - k);
      c.beginPath();
      c.arc(a.x + (a.de.x - a.x) * k * .55, a.y + (a.de.y - a.y) * k * .55, a.r * (1 - k * .5), 0, TAU);
      c.fill();
    }
    c.restore();
  }

  alambre(alfa, grosor) {
    const { c, cx, cy, R } = this;
    c.save();
    c.globalAlpha = alfa;
    c.strokeStyle = '#e3b45c';
    c.lineWidth = grosor;
    c.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = this.angulo + (i * TAU) / 12;
      c.moveTo(cx + Math.cos(a) * R * .055, cy + Math.sin(a) * R * .055);
      c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    }
    for (const k of [.45, .74, .92]) {
      c.moveTo(cx + R * k, cy);
      c.arc(cx, cy, R * k, 0, TAU);
    }
    c.stroke();
    c.restore();
  }
}
