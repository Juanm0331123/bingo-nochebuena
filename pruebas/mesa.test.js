import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as esperar } from 'node:timers/promises';
import { CENTRO, FIGURAS, crearCarton, cuantosFaltan, formaCompleta, huella, letraDe } from '../juego.js';
import { ErrorDeJuego, Mesa } from '../mesa.js';

const mesaCon = (...nombres) => {
  const mesa = new Mesa({ giroMs: 0 });
  return [mesa, ...nombres.map((n) => mesa.entrar(n))];
};
const falla = (accion, patron) => assert.throws(accion, (e) => e instanceof ErrorDeJuego && patron.test(e.message));
const completar = (mesa, jugador, figura = mesa.figura) => {
  const { celdas } = jugador.cartones[0];
  mesa.cantadas = FIGURAS[figura].formas[0].filter((i) => i !== CENTRO).map((i) => celdas[i]);
};

test('cada columna del cartón respeta su rango y no repite', () => {
  for (let k = 0; k < 2000; k++) {
    const celdas = crearCarton();
    assert.equal(celdas.length, 25);
    assert.equal(celdas[CENTRO], 0);
    assert.equal(new Set(celdas).size, 25);
    celdas.forEach((n, i) => { if (i !== CENTRO) assert.equal(Math.floor((n - 1) / 15), i % 5); });
  }
});

test('los números salen parejos en los cartones', () => {
  const veces = new Array(76).fill(0);
  for (let k = 0; k < 15000; k++) for (const n of crearCarton()) veces[n] += 1;
  for (let n = 1; n <= 75; n++) {
    const esperado = n > 30 && n < 46 ? 4000 : 5000;
    assert.ok(Math.abs(veces[n] - esperado) < esperado * 0.08, `el ${n} salió ${veces[n]} veces`);
  }
});

test('la primera balota sale pareja entre las 75', async () => {
  const veces = new Array(76).fill(0);
  const [mesa] = mesaCon('Ana');
  mesa.empezar();
  for (let k = 0; k < 30000; k++) {
    mesa.sacar();
    veces[mesa.girando] += 1;
    clearTimeout(mesa.reloj);
    mesa.girando = null;
  }
  const chi = veces.slice(1).reduce((s, v) => s + (v - 400) ** 2 / 400, 0);
  assert.ok(chi < 130, `chi cuadrado ${chi.toFixed(1)} con 74 grados de libertad`);
});

test('salen las 75 balotas sin repetir y después no hay más', async () => {
  const [mesa] = mesaCon('Ana');
  mesa.empezar();
  for (let k = 0; k < 75; k++) { mesa.sacar(); clearTimeout(mesa.reloj); mesa.cantarBalota(); }
  assert.deepEqual([...mesa.cantadas].sort((a, b) => a - b), Array.from({ length: 75 }, (_, i) => i + 1));
  falla(() => mesa.sacar(), /75 balotas/);
});

test('las letras van de 15 en 15', () => {
  assert.equal([1, 15, 16, 30, 31, 45, 46, 60, 61, 75].map(letraDe).join(''), 'BBIINNGGOO');
});

test('60 personas con 3 cartones: ninguno repetido', () => {
  const mesa = new Mesa();
  mesa.configurar({ cartones: 3 });
  for (let k = 0; k < 60; k++) mesa.entrar(`Persona ${k}`);
  const todos = [...mesa.jugadores.values()].flatMap((j) => j.cartones);
  assert.equal(todos.length, 180);
  assert.equal(new Set(todos.map((c) => huella(c.celdas))).size, 180);
  assert.equal(new Set(todos.map((c) => c.serie)).size, 180);
  falla(() => mesa.entrar('Uno más'), /llena/);
});

test('cada figura se completa solo con sus casillas', () => {
  const celdas = crearCarton();
  for (const [id, { formas }] of Object.entries(FIGURAS)) {
    for (const forma of formas) {
      const numeros = forma.filter((i) => i !== CENTRO).map((i) => celdas[i]);
      assert.deepEqual(formaCompleta(celdas, new Set(numeros), id), forma);
      assert.equal(cuantosFaltan(celdas, new Set(numeros.slice(1)), id), 1);
      assert.equal(formaCompleta(celdas, new Set(numeros.slice(1)), id), null);
    }
  }
  assert.equal(FIGURAS.linea.formas.length, 12);
  assert.equal(FIGURAS.lleno.formas[0].length, 25);
});

test('un bingo de verdad detiene el juego y queda anotado', () => {
  const [mesa, ana] = mesaCon('Ana', 'Beto');
  mesa.configurar({ figura: 'esquinas', premio: 'Ancheta' });
  mesa.empezar();
  completar(mesa, ana);
  assert.equal(mesa.cantarBingo(ana), true);
  assert.equal(mesa.estado, 'revision');
  falla(() => mesa.sacar(), /No hay una ronda/);
  falla(() => mesa.cantarBingo(ana), /confirmado/);
  mesa.nuevaRonda();
  assert.deepEqual(mesa.historial, [{ ronda: 1, figura: 'esquinas', premio: 'Ancheta', balotas: 4, nombres: ['Ana'] }]);
  assert.equal(mesa.ronda, 2);
});

test('falso bingo: el juego sigue y espera dos balotas para volver a cantar', () => {
  const [mesa, ana] = mesaCon('Ana');
  mesa.empezar();
  assert.equal(mesa.cantarBingo(ana), false);
  assert.equal(mesa.estado, 'jugando');
  assert.equal(mesa.vistaJugador(ana).yo.castigo, 2);
  falla(() => mesa.cantarBingo(ana), /falso bingo/);
  completar(mesa, ana);
  assert.equal(mesa.cantarBingo(ana), true);
});

test('las marcas del jugador no cuentan: mandan las balotas cantadas', () => {
  const [mesa, ana] = mesaCon('Ana');
  mesa.empezar();
  for (let i = 0; i < 25; i++) mesa.marcar(ana, 0, i, true);
  assert.equal(mesa.cantarBingo(ana), false);
});

test('una balota que venía girando no cuenta para el bingo y vuelve al bolillero', async () => {
  const [mesa, ana] = mesaCon('Ana');
  mesa.giroMs = 20;
  mesa.empezar();
  completar(mesa, ana);
  const antes = [...mesa.cantadas];
  mesa.sacar();
  assert.ok(mesa.girando);
  mesa.cantarBingo(ana);
  await esperar(50);
  assert.equal(mesa.girando, null);
  assert.deepEqual(mesa.cantadas, antes);
});

test('empate: quien también lo tenga puede cantar antes de cerrar', () => {
  const [mesa, ana, beto, caro] = mesaCon('Ana', 'Beto', 'Caro');
  mesa.empezar();
  beto.cartones[0].celdas = [...ana.cartones[0].celdas];
  completar(mesa, ana);
  mesa.cantarBingo(ana);
  assert.equal(mesa.cantarBingo(beto), true);
  if (!formaCompleta(caro.cartones[0].celdas, new Set(mesa.cantadas), 'linea')) assert.equal(mesa.cantarBingo(caro), false);
  mesa.nuevaRonda();
  assert.deepEqual(mesa.historial[0].nombres, ['Ana', 'Beto']);
});

test('seguir por otra figura conserva cartones y balotas', () => {
  const [mesa, ana] = mesaCon('Ana');
  mesa.empezar();
  completar(mesa, ana);
  mesa.cantarBingo(ana);
  const { serie } = ana.cartones[0];
  falla(() => mesa.seguir({ figura: 'linea' }), /ya se ganó/);
  mesa.seguir({ figura: 'lleno', premio: 'Bono' });
  assert.equal(mesa.estado, 'jugando');
  assert.equal(ana.cartones[0].serie, serie);
  assert.ok(mesa.cantadas.length > 0);
  mesa.nuevaRonda();
  assert.equal(mesa.historial.length, 1);
  assert.equal(mesa.ronda, 2);
  assert.notEqual(ana.cartones[0].serie, undefined);
});

test('quien llega tarde entra en la ronda siguiente', () => {
  const [mesa] = mesaCon('Ana');
  mesa.empezar();
  const tarde = mesa.entrar('Zoe');
  assert.equal(tarde.enJuego, false);
  falla(() => mesa.cantarBingo(tarde), /próxima ronda/);
  mesa.nuevaRonda();
  assert.equal(tarde.enJuego, true);
  assert.equal(tarde.cartones.length, 1);
});

test('cambiar de cartón solo se puede antes de empezar', () => {
  const [mesa, ana] = mesaCon('Ana');
  const { serie } = ana.cartones[0];
  mesa.cambiarCarton(ana, 0);
  assert.notEqual(ana.cartones[0].serie, serie);
  mesa.empezar();
  falla(() => mesa.cambiarCarton(ana, 0), /ya empezó/);
  falla(() => mesa.configurar({ figura: 'lleno' }), /antes de empezar/);
});

test('nombres: sin repetidos, sin importar tildes, y traspaso a otro aparato', () => {
  const [mesa, jose] = mesaCon('José');
  falla(() => mesa.entrar(' jose '), /Ya hay alguien/);
  falla(() => mesa.entrar('x'), /2 letras/);
  const { clave } = jose;
  const { serie } = jose.cartones[0];
  mesa.liberar(jose.id);
  const otra = mesa.entrar('jose');
  assert.equal(otra.id, jose.id);
  assert.notEqual(otra.clave, clave);
  assert.equal(otra.cartones[0].serie, serie);
});

test('el jugador nunca recibe la balota que está girando ni cartones ajenos', () => {
  const [mesa, ana, beto] = mesaCon('Ana', 'Beto');
  mesa.giroMs = 1000;
  mesa.empezar();
  mesa.sacar();
  const vista = mesa.vistaJugador(ana);
  assert.equal(vista.girando, true);
  assert.ok(!JSON.stringify(vista).includes(beto.clave));
  assert.ok(!JSON.stringify(vista).includes(beto.cartones[0].serie));
  assert.ok(!JSON.stringify(mesa.vistaHost()).includes(ana.clave));
  clearTimeout(mesa.reloj);
});

test('ritmo automático: saca sola y se detiene con el bingo', async () => {
  const [mesa, ana] = mesaCon('Ana');
  mesa.empezar();
  mesa.ritmo = 0.02;
  mesa.programar();
  await esperar(150);
  assert.ok(mesa.cantadas.length >= 2);
  completar(mesa, ana);
  mesa.girando = null;
  mesa.cantarBingo(ana);
  const { length } = mesa.cantadas;
  await esperar(80);
  assert.equal(mesa.cantadas.length, length);
});

test('reiniciar todo deja la mesa vacía, y el respaldo la recupera', () => {
  const [mesa, ana] = mesaCon('Ana', 'Beto');
  mesa.empezar();
  completar(mesa, ana);
  const copia = new Mesa();
  copia.restaurar(JSON.parse(JSON.stringify(mesa.aJSON())));
  assert.equal(copia.porClave(ana.clave).nombre, 'Ana');
  assert.equal(copia.cantarBingo(copia.porClave(ana.clave)), true);
  mesa.reiniciarTodo();
  assert.equal(mesa.jugadores.size, 0);
  assert.equal(mesa.estado, 'sala');
  assert.deepEqual(mesa.cantadas, []);
});

// -- Apuesta ---------------------------------------------------------------

const conApuesta = (...nombres) => {
  const [mesa, ...gente] = mesaCon(...nombres);
  mesa.configurar({ apuesta: true, valor: 2000 });
  return [mesa, ...gente];
};

test('con apuesta el cartón se habilita al marcar el pago', () => {
  const [mesa, ana, beto] = conApuesta('Ana', 'Beto');
  assert.equal(ana.cartones.length, 0);
  mesa.pedirCartones(ana, 3);
  assert.equal(ana.cartones.length, 0);
  mesa.pagar(ana.id, true, 3);
  assert.equal(ana.cartones.length, 3);
  assert.equal(beto.cartones.length, 0);
  assert.equal(mesa.recaudado(), 6000);
  mesa.pagar(ana.id, false);
  assert.equal(ana.cartones.length, 0);
  assert.equal(mesa.recaudado(), 0);
});

test('pedir más cartones después de pagar conserva los que ya tiene', () => {
  const [mesa, ana] = conApuesta('Ana');
  mesa.pagar(ana.id, true, 1);
  const { serie } = ana.cartones[0];
  mesa.pedirCartones(ana, 2);
  assert.equal(ana.cartones.length, 1);
  falla(() => mesa.pagar(ana.id, true, 1), /acaba de cambiar a 2/);
  mesa.pagar(ana.id, true, 2);
  assert.equal(ana.cartones.length, 2);
  assert.equal(ana.cartones[0].serie, serie);
  falla(() => mesa.pedirCartones(ana, 1), /Ya pagaste/);
  for (const malo of [0, 4, 1.5, '2', undefined]) falla(() => mesa.pedirCartones(ana, malo), /de 1 a 3/);
});

test('quien no pagó no juega esa ronda y vuelve en la siguiente', () => {
  const [mesa, ana, beto] = conApuesta('Ana', 'Beto');
  falla(() => mesa.empezar(), /no ha pagado nadie/);
  mesa.pagar(ana.id, true, 1);
  mesa.empezar();
  falla(() => mesa.cantarBingo(beto), /próxima ronda/);
  falla(() => mesa.pagar(beto.id, true, 1), /antes de empezar/);
  falla(() => mesa.pedirCartones(beto, 2), /antes de empezar/);
  completar(mesa, ana);
  assert.equal(mesa.vistaHost().aUno, 0);
  mesa.cantarBingo(ana);
  mesa.seguir({ figura: 'lleno' });
  mesa.cantadas = ana.cartones[0].celdas.filter(Boolean);
  mesa.cantarBingo(ana);
  mesa.nuevaRonda();
  assert.deepEqual(mesa.historial.map((h) => h.premio), ['$2.000', '']);
  assert.equal(beto.enJuego, true);
  assert.deepEqual([ana.pagado, ana.cartones.length, ana.pide], [0, 0, 1]);
});

test('con apuesta el premio es el valor por los cartones pagados', () => {
  const [mesa, ana, beto, caro] = conApuesta('Ana', 'Beto', 'Caro');
  mesa.configurar({ premio: '10000' });
  const premio = () => [mesa.vistaHost().premio, mesa.vistaHost().pozo, mesa.vistaJugador(ana).premio];
  assert.deepEqual(premio(), ['', 0, '']);
  mesa.pagar(ana.id, true, 1);
  mesa.pagar(beto.id, true, 1);
  mesa.pedirCartones(caro, 3);
  assert.deepEqual(premio(), ['$4.000', 4000, '$4.000']);
  mesa.pagar(caro.id, true, 3);
  assert.deepEqual(premio(), ['$10.000', 10000, '$10.000']);
  mesa.quitar(beto.id);
  assert.deepEqual(premio(), ['$8.000', 8000, '$8.000']);
  mesa.empezar();
  completar(mesa, ana);
  mesa.cantarBingo(ana);
  assert.equal(mesa.vistaHost().premio, '$8.000');
  mesa.seguir({ figura: 'lleno', premio: 'Ancheta' });
  assert.deepEqual(premio(), ['Ancheta', 0, 'Ancheta']);
  mesa.nuevaRonda();
  assert.deepEqual(premio(), ['', 0, '']);
  assert.deepEqual(mesa.historial.map((h) => h.premio), ['$8.000']);
});

test('repetir una ronda sin ganador conserva los pagos', () => {
  const [mesa, ana] = conApuesta('Ana');
  mesa.pedirCartones(ana, 2);
  mesa.pagar(ana.id, true, 2);
  const { serie } = ana.cartones[0];
  mesa.empezar();
  mesa.nuevaRonda();
  assert.equal(mesa.ronda, 1);
  assert.equal(ana.pagado, 2);
  assert.equal(ana.cartones.length, 2);
  assert.notEqual(ana.cartones[0].serie, serie);
});

test('con pagos marcados no cambian ni el valor ni el modo', () => {
  const [mesa, ana] = conApuesta('Ana');
  mesa.pagar(ana.id, true, 1);
  falla(() => mesa.configurar({ valor: 5000 }), /Ya hay pagos/);
  falla(() => mesa.configurar({ apuesta: false }), /Ya hay pagos/);
  mesa.configurar({ valor: 2000, figura: 'corazon' });
  mesa.pagar(ana.id, false);
  for (const malo of [-1, 1.5, 2_000_000, '2000']) falla(() => mesa.configurar({ valor: malo }), /valor del cartón/);
  mesa.configurar({ apuesta: false });
  assert.equal(ana.cartones.length, 1);
  assert.equal(mesa.recaudado(), 0);
});

test('sin valor no se marcan pagos', () => {
  const [mesa, ana] = mesaCon('Ana');
  mesa.configurar({ apuesta: true });
  falla(() => mesa.pagar(ana.id, true, 1), /valor del cartón/);
});

test('el respaldo guarda la apuesta, y uno viejo sin apuesta también abre', () => {
  const [mesa, ana] = conApuesta('Ana');
  mesa.pagar(ana.id, true, 1);
  const copia = new Mesa();
  copia.restaurar(JSON.parse(JSON.stringify(mesa.aJSON())));
  assert.equal(copia.recaudado(), 2000);
  const viejo = JSON.parse(JSON.stringify(mesaCon('Beto')[0].aJSON()));
  delete viejo.apuesta;
  delete viejo.valor;
  viejo.jugadores.forEach((j) => { delete j.pide; delete j.pagado; });
  copia.restaurar(viejo);
  const [beto] = copia.jugadores.values();
  assert.deepEqual([copia.apuesta, beto.pide, beto.pagado, beto.cartones.length], [false, 1, 0, 1]);
});
