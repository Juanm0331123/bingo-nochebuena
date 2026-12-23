// Todo lo que suena se fabrica aquí con osciladores y ruido; solo la voz viene de archivos.
const NOTAS = { B: 392, I: 440, N: 493.88, G: 587.33, O: 659.25 };
const azar = (a, b) => a + Math.random() * (b - a);

export class Sonido {
  constructor({ efectos = true, voz = true, musica = true } = {}) {
    this.activos = { efectos, voz, musica };
    this.voces = new Map();
    this.ultimoChoque = 0;
    this.quiereMusica = false;
    this.hablando = [];
  }

  activar() {
    this.preparar();
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    if (this.quiereMusica) this.musica(true);
  }

  preparar(ctx) {
    if (this.ctx) return;
    this.ctx = ctx ?? new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' });
    const c = this.ctx;
    const limite = c.createDynamicsCompressor();
    limite.threshold.value = -10;
    limite.ratio.value = 12;
    limite.attack.value = .003;
    limite.release.value = .2;
    const salida = c.createGain();
    salida.gain.value = .86;
    limite.connect(salida).connect(c.destination);

    const bus = (volumen, destino = limite) => { const g = c.createGain(); g.gain.value = volumen; g.connect(destino); return g; };
    this.paso = bus(1);
    this.efectos = bus(this.activos.efectos ? .8 : 0, this.paso);
    this.canto = bus(this.activos.voz ? 1 : 0);
    this.fondo = bus(0);

    const sala = c.createConvolver();
    sala.buffer = this.fabricar(1.8, (t) => (Math.random() * 2 - 1) * Math.exp(-t * 3.6), 2);
    this.eco = c.createGain();
    this.eco.gain.value = .22;
    this.eco.connect(sala);
    sala.connect(this.efectos);
    this.ecoFondo = c.createGain();
    this.ecoFondo.gain.value = .35;
    const salaFondo = c.createConvolver();
    salaFondo.buffer = sala.buffer;
    this.ecoFondo.connect(salaFondo);
    salaFondo.connect(this.fondo);

    const golpe = (modos, ruido) => (t) => modos.reduce((s, [f, a, d]) => s + a * Math.sin(6.2832 * f * t) * Math.exp(-t * d), 0)
      + (Math.random() * 2 - 1) * ruido * Math.exp(-t * 900);
    this.plastico = Array.from({ length: 6 }, () => {
      const f = azar(1500, 2300);
      return this.fabricar(.06, golpe([[f, .6, 95], [f * 2.37, .3, 150], [f * 3.9, .15, 230]], .35));
    });
    this.madera = this.fabricar(.16, golpe([[310, .7, 38], [742, .35, 60], [1490, .15, 110]], .25));
    this.chasquido = this.fabricar(.07, golpe([[1250, .5, 110], [2900, .35, 170], [5200, .15, 260]], .5));
    this.soplo = this.fabricar(1, () => Math.random() * 2 - 1);
  }

  fabricar(segundos, onda, canales = 1) {
    const { sampleRate } = this.ctx;
    const buffer = this.ctx.createBuffer(canales, Math.ceil(segundos * sampleRate), sampleRate);
    for (let c = 0; c < canales; c++) {
      const datos = buffer.getChannelData(c);
      for (let i = 0; i < datos.length; i++) datos[i] = onda(i / sampleRate);
    }
    return buffer;
  }

  ajustar(cual, encendido) {
    this.activos[cual] = encendido;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (cual === 'efectos') this.efectos.gain.setTargetAtTime(encendido ? .8 : 0, t, .03);
    if (cual === 'voz') this.canto.gain.setTargetAtTime(encendido ? 1 : 0, t, .03);
    if (cual === 'musica') this.musica(this.quiereMusica);
  }

  get listo() { return this.ctx?.state === 'running'; }

  toca(buffer, { t = this.ctx.currentTime, volumen = 1, paso = 1, lado = 0, eco = false, destino = this.efectos } = {}) {
    const fuente = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    const p = this.ctx.createStereoPanner();
    fuente.buffer = buffer;
    fuente.playbackRate.value = paso;
    g.gain.value = volumen;
    p.pan.value = lado;
    fuente.connect(g).connect(p).connect(destino);
    if (eco) p.connect(this.eco);
    fuente.start(t);
    return fuente;
  }

  tono({ f, t, dura, volumen, tipo = 'sine', ataque = .004, destino = this.efectos, eco = this.eco, filtro }) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = tipo;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volumen, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0001, t + dura);
    let salida = o;
    if (filtro) {
      const b = this.ctx.createBiquadFilter();
      b.type = 'lowpass';
      b.frequency.setValueAtTime(filtro * .4, t);
      b.frequency.linearRampToValueAtTime(filtro, t + ataque * 1.6);
      b.frequency.exponentialRampToValueAtTime(filtro * .35, t + dura);
      salida = o.connect(b);
    }
    salida.connect(g).connect(destino);
    if (eco) g.connect(eco);
    o.start(t);
    o.stop(t + dura + .05);
    return o;
  }

  vibrafono(f, t, volumen = .3, dura = 1.8, destino = this.efectos, eco = this.eco) {
    this.tono({ f, t, dura, volumen, destino, eco });
    this.tono({ f: f * 4, t, dura: dura * .35, volumen: volumen * .22, destino, eco });
    this.tono({ f: f * 9.2, t, dura: .09, volumen: volumen * .12, destino, eco });
  }

  metal(f, t, dura, volumen) {
    for (const desafina of [-4, 0, 5]) {
      this.tono({ f, t, dura, volumen: volumen / 3, tipo: 'sawtooth', ataque: .035, filtro: Math.min(5200, f * 6) }).detune.value = desafina;
    }
  }

  choque(fuerza, lado = 0) {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    if (t - this.ultimoChoque < .018) return;
    this.ultimoChoque = t;
    const buffer = this.plastico[Math.floor(Math.random() * this.plastico.length)];
    this.toca(buffer, { volumen: Math.min(1, .14 + fuerza * .24), paso: azar(.85, 1.2), lado: lado * .6 });
  }

  caida() {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    [0, .13, .22, .28, .32].forEach((d, i) => this.toca(this.madera, { t: t + d, volumen: .75 * .62 ** i, paso: 1 + i * .06, eco: true }));
  }

  // Redoble que crece mientras gira el bolillero y remata cuando la balota cae.
  redoble(dura) {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(.08, t);
    g.gain.exponentialRampToValueAtTime(1.1, t + dura);
    g.gain.setValueAtTime(0, t + dura + .02);
    g.connect(this.efectos);
    for (let d = 0; d < dura; d += .052) this.toca(this.madera, { t: t + d + azar(0, .008), volumen: azar(.35, .6), paso: azar(.62, .72), destino: g });
  }

  llegada() {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    this.tono({ f: 82, t, dura: .5, volumen: .8 }).frequency.exponentialRampToValueAtTime(44, t + .3);
    this.destello(t, .16, 1.1);
  }

  destello(t, volumen, dura) {
    const filtro = this.ctx.createBiquadFilter();
    filtro.type = 'highpass';
    filtro.frequency.value = 5200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volumen, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dura);
    const aire = this.ctx.createBufferSource();
    aire.buffer = this.soplo;
    aire.loop = true;
    aire.connect(filtro).connect(g).connect(this.efectos);
    aire.start(t);
    aire.stop(t + dura);
  }

  cohete() {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    this.tono({ f: azar(70, 95), t, dura: .45, volumen: .55 }).frequency.exponentialRampToValueAtTime(38, t + .4);
    this.destello(t, .13, .5);
    for (let i = 0; i < 9; i++) this.toca(this.chasquido, { t: t + azar(.1, .7), volumen: azar(.1, .28), paso: azar(1.2, 2), lado: azar(-.8, .8), eco: true });
  }

  telon() {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    for (const [d, sube] of [[0, 1], [1.75, 0]]) {
      const filtro = this.ctx.createBiquadFilter();
      filtro.type = 'bandpass';
      filtro.Q.value = .8;
      filtro.frequency.setValueAtTime(sube ? 300 : 900, t + d);
      filtro.frequency.linearRampToValueAtTime(sube ? 1100 : 300, t + d + .5);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(.0001, t + d);
      g.gain.linearRampToValueAtTime(.2, t + d + .22);
      g.gain.linearRampToValueAtTime(.0001, t + d + .55);
      const aire = this.ctx.createBufferSource();
      aire.buffer = this.soplo;
      aire.connect(filtro).connect(g).connect(this.efectos);
      aire.start(t + d, 0, .6);
    }
    [261.63, 329.63, 392, 523.25].forEach((f) => { this.metal(f, t + .5, .9, .16); this.metal(f / 2, t + .5, .9, .1); });
    this.toca(this.madera, { t: t + .5, volumen: .6, paso: .45, eco: true });
  }

  campana(letra) {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    this.vibrafono(NOTAS[letra], t, .34);
    this.vibrafono(NOTAS[letra] * 1.5, t + .11, .24);
  }

  marcar(cerrada) {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    const roce = this.ctx.createBiquadFilter();
    roce.type = 'bandpass';
    roce.frequency.setValueAtTime(cerrada ? 2200 : 4200, t);
    roce.frequency.linearRampToValueAtTime(cerrada ? 4200 : 2200, t + .07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(.16, t + .03);
    g.gain.linearRampToValueAtTime(.0001, t + .08);
    const aire = this.ctx.createBufferSource();
    aire.buffer = this.soplo;
    aire.connect(roce).connect(g).connect(this.efectos);
    aire.start(t, Math.random() * .8, .09);
    this.toca(this.chasquido, { t: t + (cerrada ? .07 : 0), volumen: cerrada ? .7 : .8, paso: cerrada ? 1 : 1.25 });
  }

  aUno() {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    [659.25, 987.77].forEach((f, i) => this.vibrafono(f, t + .12 + i * .14, .2, 1.1));
  }

  entra() {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    this.toca(this.madera, { volumen: .4, paso: 1.5, eco: true });
    this.vibrafono(587.33, t + .05, .16, .8);
  }

  moneda() {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    this.vibrafono(988, t, .26, .45);
    this.vibrafono(1319, t + .09, .32, 1);
    this.destello(t + .09, .05, .35);
  }

  falso() {
    if (!this.listo) return;
    const t = this.ctx.currentTime;
    [[233.08, 0, .32], [220, .3, .32], [174.61, .6, .8]].forEach(([f, d, dura]) => {
      this.tono({ f, t: t + d, dura, volumen: .3, tipo: 'square', ataque: .02, filtro: 900 });
      this.tono({ f: f / 2, t: t + d, dura, volumen: .22, tipo: 'triangle', ataque: .02 });
    });
  }

  fanfarria() {
    if (!this.listo) return 0;
    const t = this.ctx.currentTime + .03;
    const p = .15;
    [[392, 0, 1], [392, 1, 1], [493.88, 2, 1], [587.33, 3, 2], [493.88, 5, 1], [587.33, 6, 2.4]].forEach(([f, n, d]) => {
      this.metal(f, t + n * p, d * p * 1.5, .34);
      this.metal(f / 2, t + n * p, d * p * 1.5, .2);
    });
    [[261.63, 329.63, 392, 523.25], [293.66, 369.99, 440, 587.33], [293.66, 392, 493.88, 783.99]].forEach((acorde, i) => {
      const inicio = t + [9, 11, 13][i] * p;
      acorde.forEach((f) => this.metal(f, inicio, i === 2 ? 2 : .4, .2));
      this.tono({ f: [65.41, 73.42, 98][i], t: inicio, dura: i === 2 ? 1.6 : .5, volumen: .5 });
      this.toca(this.madera, { t: inicio, volumen: .5, paso: .45, eco: true });
    });
    [783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32].forEach((f, i) => this.vibrafono(f, t + 13 * p + i * .075, .15, 1.6));
    const platillo = this.ctx.createBiquadFilter();
    platillo.type = 'highpass';
    platillo.frequency.value = 6000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(.0001, t + 8 * p);
    g.gain.exponentialRampToValueAtTime(.13, t + 13 * p);
    g.gain.exponentialRampToValueAtTime(.0001, t + 13 * p + 1.8);
    const aire = this.ctx.createBufferSource();
    aire.buffer = this.soplo;
    aire.loop = true;
    aire.connect(platillo).connect(g).connect(this.efectos);
    aire.start(t + 8 * p);
    aire.stop(t + 13 * p + 1.9);
    return 3;
  }

  async cargarVoz(clave) {
    if (!this.voces.has(clave)) {
      this.voces.set(clave, fetch(`/voz/${clave}.mp3?v=2`).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b))
        .catch(() => { this.voces.delete(clave); return null; }));
    }
    return this.voces.get(clave);
  }

  // Con despues, espera a que termine lo que se está diciendo; sin él, lo interrumpe.
  decir(clave, espera = 0, despues = false) {
    if (!this.listo) return;
    const pedido = this.ctx.currentTime;
    if (!despues) this.turno = (this.turno ?? 0) + 1;
    const { turno, fila } = this;
    this.fila = (async () => {
      const buffer = await this.cargarVoz(clave);
      if (despues) await fila;
      if (!buffer || turno !== this.turno) return;
      const desde = despues ? Math.max(this.hastaVoz ?? 0, pedido) : pedido;
      const t = Math.max(desde + espera, this.ctx.currentTime);
      if (!despues) {
        for (const voz of this.hablando) voz.stop(t);
        this.hablando = [];
      }
      this.hablando.push(this.toca(buffer, { t, volumen: 1.2, destino: this.canto }));
      this.hastaVoz = t + buffer.duration;
      if (this.activos.voz) {
        this.paso.gain.setTargetAtTime(.5, t, .06);
        this.paso.gain.setTargetAtTime(1, this.hastaVoz, .3);
      }
      if (this.sonando) {
        this.fondo.gain.setTargetAtTime(.12, t, .1);
        this.fondo.gain.setTargetAtTime(.42, this.hastaVoz, .5);
      }
    })();
  }

  musica(quiere) {
    this.quiereMusica = quiere;
    if (!this.listo) return;
    const suena = quiere && this.activos.musica;
    if (suena === Boolean(this.sonando)) return;
    const t = this.ctx.currentTime;
    this.fondo.gain.cancelScheduledValues(t);
    this.fondo.gain.setTargetAtTime(suena ? .42 : 0, t, suena ? .8 : .35);
    clearInterval(this.sonando);
    this.sonando = null;
    if (!suena) return;
    this.compas = 0;
    this.siguiente = t + .15;
    this.melodia = 4;
    this.sonando = setInterval(() => this.componer(), 250);
    this.componer();
  }

  // Vals lento en re mayor: el bajo y el arpegio son fijos, la melodía camina por la escala.
  componer() {
    const ACORDES = [[146.83, 185, 220], [123.47, 185, 220], [98, 196, 246.94], [110, 196, 277.18], [146.83, 185, 220], [92.5, 185, 220], [98, 164.81, 246.94], [110, 164.81, 277.18]];
    const ESCALA = [440, 493.88, 554.37, 587.33, 659.25, 739.99, 880, 987.77];
    const tiempo = .56;
    while (this.siguiente < this.ctx.currentTime + 1.2) {
      const t = this.siguiente;
      const [bajo, a, b] = ACORDES[this.compas % ACORDES.length];
      const en = { destino: this.fondo, eco: this.ecoFondo };
      this.tono({ f: bajo, t, dura: tiempo * 2.6, volumen: .3, tipo: 'triangle', ataque: .02, ...en });
      [a, b].forEach((f, i) => this.vibrafono(f, t + tiempo * (i + 1), .13, 1.4, this.fondo, this.ecoFondo));
      const ritmos = [[0], [0, 2], [0, 1, 2], [0, 1.5, 2]][this.compas % 4 === 3 ? 0 : Math.floor(Math.random() * 4)];
      for (const pulso of ritmos) {
        this.melodia = Math.max(0, Math.min(7, this.melodia + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
        this.vibrafono(ESCALA[this.melodia], t + pulso * tiempo + azar(0, .012), azar(.15, .21), 2, this.fondo, this.ecoFondo);
      }
      this.compas += 1;
      this.siguiente += tiempo * 3;
    }
  }
}
