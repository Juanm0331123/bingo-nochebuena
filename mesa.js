import { randomBytes, randomInt } from 'node:crypto';
import { FIGURAS, crearCarton, cuantosFaltan, formaCompleta, huella } from './juego.js';

export const GIRO_MS = 2600;
export const RITMOS = [0, 7, 10, 14];
const CASTIGO = 2;
const TOPE_JUGADORES = 60;
const TOPE_CARTONES = 3;
const TOPE_VALOR = 1_000_000;

export class ErrorDeJuego extends Error {}
const exigir = (condicion, mensaje) => { if (!condicion) throw new ErrorDeJuego(mensaje); };
const limpiar = (texto, largo) => String(texto ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, largo).trim();
const pesos = (n) => `$${n.toLocaleString('es-CO', { useGrouping: 'always' })}`;
const comparable = (nombre) => nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export class Mesa {
  constructor({ alCambiar = () => {}, giroMs = GIRO_MS } = {}) {
    this.alCambiar = alCambiar;
    this.giroMs = giroMs;
    this.reloj = null;
    this.avisos = 0;
    this.vaciar();
  }

  vaciar() {
    clearTimeout(this.reloj);
    this.estado = 'sala';
    this.ronda = 1;
    this.figura = 'linea';
    this.premio = '';
    this.cartonesPorPersona = 1;
    this.apuesta = false;
    this.valor = 0;
    this.marcado = 'manual';
    this.ritmo = 0;
    this.cantadas = [];
    this.girando = null;
    this.proxima = null;
    this.ganadores = [];
    this.figurasGanadas = [];
    this.historial = [];
    this.aviso = null;
    this.jugadores = new Map();
  }

  // -- Jugadores ---------------------------------------------------------

  entrar(nombreCrudo) {
    const nombre = limpiar(nombreCrudo, 18);
    exigir(nombre.length >= 2, 'Escribe tu nombre, de 2 letras en adelante.');
    const igual = [...this.jugadores.values()].find((j) => comparable(j.nombre) === comparable(nombre));
    if (igual?.liberado) {
      igual.liberado = false;
      igual.clave = randomBytes(18).toString('base64url');
      this.cambio();
      return igual;
    }
    exigir(!igual, `Ya hay alguien que se llama ${nombre}. Agrega tu apellido, o pide al host que pase tu cartón a este aparato.`);
    exigir(this.jugadores.size < TOPE_JUGADORES, 'La sala está llena.');
    const jugador = {
      id: randomBytes(6).toString('hex'),
      clave: randomBytes(18).toString('base64url'),
      nombre, cartones: [], pide: 1, pagado: 0, enJuego: this.estado === 'sala', castigoHasta: 0, conexiones: 0, liberado: false,
    };
    this.jugadores.set(jugador.id, jugador);
    if (jugador.enJuego) this.repartir(jugador);
    this.cambio();
    return jugador;
  }

  porClave(clave) {
    return clave ? [...this.jugadores.values()].find((j) => j.clave === clave) : undefined;
  }

  // Con apuesta solo se reparten los cartones pagados. Los que ya tiene se conservan.
  repartir(jugador) {
    const van = this.apuesta ? jugador.pagado : this.cartonesPorPersona;
    jugador.cartones.length = Math.min(jugador.cartones.length, van);
    while (jugador.cartones.length < van) jugador.cartones.push(this.cartonNuevo(jugador));
  }

  repartirATodos() {
    for (const j of this.jugadores.values()) this.repartir(j);
  }

  cartonNuevo(jugador) {
    const repartidos = [...this.jugadores.values(), jugador].flatMap((j) => j.cartones);
    const huellas = new Set(repartidos.map((c) => huella(c.celdas)));
    const series = new Set(repartidos.map((c) => c.serie));
    let celdas, serie;
    do celdas = crearCarton(); while (huellas.has(huella(celdas)));
    do serie = String(randomInt(10000)).padStart(4, '0'); while (series.has(serie));
    return { serie, celdas, marcas: celdas.map((n) => n === 0) };
  }

  cambiarCarton(jugador, indice) {
    exigir(this.estado === 'sala', 'La ronda ya empezó: este cartón se queda.');
    exigir(jugador.cartones[indice], 'Ese cartón no existe.');
    jugador.cartones[indice] = this.cartonNuevo(jugador);
    this.cambio();
  }

  marcar(jugador, indice, celda, marcada) {
    const carton = jugador.cartones[indice];
    exigir(this.estado !== 'sala' && carton && Number.isInteger(celda) && celda >= 0 && celda < 25, 'Esa casilla no se puede marcar.');
    if (carton.celdas[celda] !== 0) carton.marcas[celda] = Boolean(marcada);
    this.guardar?.();
  }

  // -- Apuesta -----------------------------------------------------------

  pedirCartones(jugador, cuantos) {
    exigir(this.apuesta && this.estado === 'sala', 'Los cartones se eligen antes de empezar la ronda.');
    exigir(Number.isInteger(cuantos) && cuantos >= 1 && cuantos <= TOPE_CARTONES, `Van de 1 a ${TOPE_CARTONES} cartones por persona.`);
    exigir(cuantos >= jugador.pagado, 'Ya pagaste más cartones. Para jugar con menos, pídele al host que quite tu pago.');
    jugador.pide = cuantos;
    this.cambio();
  }

  // El host confirma los cartones que está viendo: si cambiaron mientras cobraba, no se marca.
  pagar(id, pagado, cartones) {
    const jugador = this.jugadores.get(id);
    exigir(jugador, 'Esa persona ya no está.');
    exigir(this.apuesta && this.estado === 'sala', 'Los pagos se marcan antes de empezar la ronda.');
    exigir(this.valor > 0, 'Primero escribe el valor del cartón.');
    exigir(!pagado || cartones === jugador.pide, `${jugador.nombre} acaba de cambiar a ${jugador.pide}. Revisa el valor y marca otra vez.`);
    jugador.pagado = pagado ? jugador.pide : 0;
    this.repartir(jugador);
    this.cambio();
  }

  recaudado() {
    return this.apuesta ? this.valor * [...this.jugadores.values()].reduce((suma, j) => suma + j.pagado, 0) : 0;
  }

  // Con apuesta el premio es todo lo pagado. Si se sigue por otra figura, ya se lo llevó el primer bingo.
  pozo() {
    return this.figurasGanadas.length ? 0 : this.recaudado();
  }

  premioVigente() {
    if (this.apuesta && !this.figurasGanadas.length) return this.pozo() ? pesos(this.pozo()) : '';
    return this.premio;
  }

  quitar(id) {
    exigir(this.jugadores.delete(id), 'Esa persona ya no está.');
    this.cambio();
  }

  liberar(id) {
    const jugador = this.jugadores.get(id);
    exigir(jugador, 'Esa persona ya no está.');
    jugador.liberado = !jugador.liberado;
    this.cambio();
  }

  // -- Ronda -------------------------------------------------------------

  configurar({ figura, premio, cartones, marcado, ritmo, apuesta, valor }) {
    if (ritmo !== undefined) {
      exigir(RITMOS.includes(ritmo), 'Ese ritmo no existe.');
      this.ritmo = ritmo;
      this.programar();
    }
    if (premio !== undefined) this.premio = limpiar(premio, 40);
    if ([figura, cartones, marcado, apuesta, valor].some((v) => v !== undefined)) {
      exigir(this.estado === 'sala', 'Eso se cambia antes de empezar la ronda.');
    }
    if (figura !== undefined) {
      exigir(Object.hasOwn(FIGURAS, figura), 'Esa figura no existe.');
      this.figura = figura;
    }
    if (marcado !== undefined) {
      exigir(['manual', 'auto'].includes(marcado), 'Ese modo no existe.');
      this.marcado = marcado;
    }
    if (cartones !== undefined) {
      exigir([1, 2, 3].includes(cartones), 'Van de 1 a 3 cartones por persona.');
      this.cartonesPorPersona = cartones;
      this.repartirATodos();
    }
    if ((apuesta !== undefined && apuesta !== this.apuesta) || (valor !== undefined && valor !== this.valor)) {
      exigir(!this.recaudado(), 'Ya hay pagos marcados. Quítalos antes de cambiar la apuesta.');
    }
    if (valor !== undefined) {
      exigir(Number.isInteger(valor) && valor >= 0 && valor <= TOPE_VALOR, 'El valor del cartón va hasta $1.000.000.');
      this.valor = valor;
    }
    if (apuesta !== undefined) {
      exigir(typeof apuesta === 'boolean', 'Ese modo no existe.');
      this.apuesta = apuesta;
      this.repartirATodos();
    }
    this.cambio();
  }

  empezar() {
    exigir(this.estado === 'sala', 'La ronda ya empezó.');
    exigir(this.jugadores.size > 0, 'Todavía no ha entrado nadie.');
    if (this.apuesta) {
      exigir(this.recaudado() > 0, 'Todavía no ha pagado nadie.');
      for (const j of this.jugadores.values()) j.enJuego = j.pagado > 0;
    }
    this.estado = 'jugando';
    this.programar(3500);
    this.cambio();
  }

  sacar() {
    exigir(this.estado === 'jugando', 'No hay una ronda en juego.');
    exigir(!this.girando, 'El bolillero todavía está girando.');
    const ya = new Set(this.cantadas);
    const quedan = Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => !ya.has(n));
    exigir(quedan.length > 0, 'Ya salieron las 75 balotas.');
    clearTimeout(this.reloj);
    this.proxima = null;
    this.girando = quedan[randomInt(quedan.length)];
    this.reloj = setTimeout(() => this.cantarBalota(), this.giroMs);
    this.cambio();
  }

  cantarBalota() {
    this.cantadas.push(this.girando);
    this.girando = null;
    this.programar();
    this.cambio();
  }

  programar(espera = this.ritmo * 1000 - this.giroMs) {
    if (this.girando) return;
    clearTimeout(this.reloj);
    this.proxima = null;
    if (this.estado !== 'jugando' || !this.ritmo || this.cantadas.length >= 75) return;
    this.proxima = Date.now() + espera;
    this.reloj = setTimeout(() => this.sacar(), espera);
  }

  cantarBingo(jugador) {
    exigir(this.estado === 'jugando' || this.estado === 'revision', 'No hay una ronda en juego.');
    exigir(jugador.enJuego, 'Entras en la próxima ronda.');
    exigir(!this.ganadores.some((g) => g.id === jugador.id), 'Tu bingo ya está confirmado.');
    exigir(this.cantadas.length >= jugador.castigoHasta, 'Cantaste un falso bingo: espera a que salgan más balotas.');
    const cantadas = new Set(this.cantadas);
    const buenos = jugador.cartones
      .map((c) => ({ serie: c.serie, celdas: c.celdas, forma: formaCompleta(c.celdas, cantadas, this.figura) }))
      .filter((c) => c.forma);

    if (!buenos.length) {
      jugador.castigoHasta = Math.min(75, this.cantadas.length + CASTIGO);
      this.avisar('falso', jugador.nombre);
      this.cambio();
      return false;
    }

    // La balota que venía girando no alcanzó a cantarse: vuelve al bolillero.
    clearTimeout(this.reloj);
    this.girando = null;
    this.proxima = null;
    this.avisar(this.ganadores.length ? 'empate' : 'bingo', jugador.nombre);
    this.estado = 'revision';
    this.ganadores.push({ id: jugador.id, nombre: jugador.nombre, balotas: this.cantadas.length, ...buenos[0] });
    this.cambio();
    return true;
  }

  anotarGanadores() {
    if (!this.ganadores.length) return;
    this.historial.push({
      ronda: this.ronda, figura: this.figura, premio: this.premioVigente(),
      balotas: this.cantadas.length, nombres: this.ganadores.map((g) => g.nombre),
    });
    this.figurasGanadas.push(this.figura);
    this.ganadores = [];
  }

  seguir({ figura, premio }) {
    exigir(this.estado === 'revision', 'Primero alguien tiene que cantar bingo.');
    exigir(Object.hasOwn(FIGURAS, figura ?? ''), 'Esa figura no existe.');
    exigir(figura !== this.figura && !this.figurasGanadas.includes(figura), 'Esa figura ya se ganó en esta ronda.');
    this.anotarGanadores();
    this.figura = figura;
    this.premio = limpiar(premio, 40);
    this.estado = 'jugando';
    this.programar(3500);
    this.cambio();
  }

  nuevaRonda() {
    clearTimeout(this.reloj);
    this.anotarGanadores();
    // Una ronda que se repite sin ganador conserva los pagos; una nueva se vuelve a cobrar.
    const cobrar = this.historial.at(-1)?.ronda === this.ronda;
    if (cobrar) this.ronda += 1;
    this.estado = 'sala';
    this.cantadas = [];
    this.girando = null;
    this.proxima = null;
    this.figurasGanadas = [];
    this.premio = '';
    for (const j of this.jugadores.values()) {
      j.cartones = [];
      j.enJuego = true;
      j.castigoHasta = 0;
      if (cobrar) j.pagado = 0;
    }
    this.repartirATodos();
    this.cambio();
  }

  reiniciarTodo() {
    this.vaciar();
    this.cambio();
  }

  // -- Lo que ve cada quien ----------------------------------------------

  avisar(tipo, nombre) {
    this.avisos += 1;
    this.aviso = { id: this.avisos, tipo, nombre };
  }

  cambio() {
    this.guardar?.();
    this.alCambiar();
  }

  comun() {
    return {
      estado: this.estado, ronda: this.ronda, figura: this.figura, premio: this.premioVigente(),
      marcado: this.marcado, cantadas: this.cantadas, aviso: this.aviso, apuesta: this.apuesta, valor: this.valor,
    };
  }

  vistaHost() {
    const cantadas = new Set(this.cantadas);
    const jugadores = [...this.jugadores.values()];
    const aUno = this.estado === 'jugando' && this.cantadas.length
      ? jugadores.filter((j) => j.enJuego && Math.min(...j.cartones.map((c) => cuantosFaltan(c.celdas, cantadas, this.figura))) === 1).length
      : 0;
    return {
      ...this.comun(), pozo: this.pozo(),
      cartones: this.cartonesPorPersona, ritmo: this.ritmo, girando: this.girando, giroMs: this.giroMs, aUno,
      proximaEn: this.proxima ? Math.max(0, this.proxima - Date.now()) : null,
      ganadores: this.ganadores, figurasGanadas: this.figurasGanadas, historial: this.historial,
      jugadores: jugadores.map((j) => ({
        id: j.id, nombre: j.nombre, conectado: j.conexiones > 0, enJuego: j.enJuego, liberado: j.liberado, pide: j.pide, pagado: j.pagado,
      })),
    };
  }

  vistaJugador(jugador) {
    return {
      ...this.comun(),
      girando: Boolean(this.girando),
      jugadores: this.jugadores.size,
      ganadores: this.ganadores.map((g) => ({ nombre: g.nombre, yo: g.id === jugador.id })),
      yo: {
        nombre: jugador.nombre, enJuego: jugador.enJuego, cartones: jugador.cartones, pide: jugador.pide, pagado: jugador.pagado,
        castigo: Math.max(0, jugador.castigoHasta - this.cantadas.length),
      },
    };
  }

  // -- Respaldo ----------------------------------------------------------

  aJSON() {
    const { estado, ronda, figura, premio, cartonesPorPersona, apuesta, valor, marcado, cantadas, ganadores, figurasGanadas, historial, avisos } = this;
    const jugadores = [...this.jugadores.values()].map(({ conexiones, ...resto }) => resto);
    return { estado, ronda, figura, premio, cartonesPorPersona, apuesta, valor, marcado, cantadas, ganadores, figurasGanadas, historial, avisos, jugadores };
  }

  restaurar({ jugadores, ...datos }) {
    this.vaciar();
    Object.assign(this, datos);
    this.jugadores = new Map(jugadores.map((j) => [j.id, { pide: 1, pagado: 0, ...j, conexiones: 0 }]));
  }
}
