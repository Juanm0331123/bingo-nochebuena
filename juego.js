import { randomInt } from 'node:crypto';

export const LETRAS = ['B', 'I', 'N', 'G', 'O'];
export const CENTRO = 12;

const dibujo = (texto) => {
  const celdas = [];
  [...texto.replace(/\s/g, '')].forEach((c, i) => { if (c === 'X') celdas.push(i); });
  return celdas;
};

const LINEAS = [
  ...[0, 1, 2, 3, 4].map((f) => [0, 1, 2, 3, 4].map((c) => f * 5 + c)),
  ...[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((f) => f * 5 + c)),
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

export const FIGURAS = {
  linea: { nombre: 'Línea', detalle: 'Fila, columna o diagonal', formas: LINEAS, muestra: LINEAS[2] },
  esquinas: { nombre: 'Cuatro esquinas', detalle: 'Las cuatro puntas del cartón', formas: [dibujo('X...X ..... ..... ..... X...X')] },
  cruz: { nombre: 'Cruz', detalle: 'La fila y la columna del centro', formas: [dibujo('..X.. ..X.. XXXXX ..X.. ..X..')] },
  equis: { nombre: 'Equis', detalle: 'Las dos diagonales', formas: [dibujo('X...X .X.X. ..X.. .X.X. X...X')] },
  ele: { nombre: 'Letra L', detalle: 'Columna B y fila de abajo', formas: [dibujo('X.... X.... X.... X.... XXXXX')] },
  te: { nombre: 'Letra T', detalle: 'Fila de arriba y columna N', formas: [dibujo('XXXXX ..X.. ..X.. ..X.. ..X..')] },
  u: { nombre: 'Letra U', detalle: 'Columnas B y O, y fila de abajo', formas: [dibujo('X...X X...X X...X X...X XXXXX')] },
  marco: { nombre: 'Marco', detalle: 'Todo el borde del cartón', formas: [dibujo('XXXXX X...X X...X X...X XXXXX')] },
  arbol: { nombre: 'Árbol de Navidad', detalle: 'Copa, ramas y tronco', formas: [dibujo('..X.. .XXX. XXXXX ..X.. ..X..')] },
  corazon: { nombre: 'Corazón', detalle: 'El corazón completo', formas: [dibujo('.X.X. XXXXX XXXXX .XXX. ..X..')] },
  diamante: { nombre: 'Diamante', detalle: 'Las ocho casillas del rombo', formas: [dibujo('..X.. .X.X. X...X .X.X. ..X..')] },
  baston: { nombre: 'Bastón de Navidad', detalle: 'La columna G y el gancho de arriba', formas: [dibujo('.XXX. .X.X. ...X. ...X. ...X.')] },
  regalo: { nombre: 'Regalo', detalle: 'El marco y la cinta en cruz', formas: [dibujo('XXXXX X.X.X XXXXX X.X.X XXXXX')] },
  lleno: { nombre: 'Cartón lleno', detalle: 'Los 24 números', formas: [dibujo('XXXXX XXXXX XXXXX XXXXX XXXXX')] },
};

export const letraDe = (numero) => LETRAS[Math.floor((numero - 1) / 15)];

export function barajar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// El 0 es la casilla libre del centro.
export function crearCarton() {
  const columnas = LETRAS.map((_, c) =>
    barajar(Array.from({ length: 15 }, (_, i) => c * 15 + i + 1)).slice(0, 5));
  const celdas = [];
  for (let f = 0; f < 5; f++) for (let c = 0; c < 5; c++) celdas.push(columnas[c][f]);
  celdas[CENTRO] = 0;
  return celdas;
}

export const huella = (celdas) =>
  [0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((f) => celdas[f * 5 + c]).sort((a, b) => a - b).join('.')).join('|');

const salio = (celdas, cantadas) => (i) => i === CENTRO || cantadas.has(celdas[i]);

export function formaCompleta(celdas, cantadas, figura) {
  return FIGURAS[figura].formas.find((forma) => forma.every(salio(celdas, cantadas))) ?? null;
}

export function cuantosFaltan(celdas, cantadas, figura) {
  const ya = salio(celdas, cantadas);
  return Math.min(...FIGURAS[figura].formas.map((forma) => forma.filter((i) => !ya(i)).length));
}
