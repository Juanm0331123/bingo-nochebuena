# Reglas del juego

**Autor:** Juan Miguel León Gómez

## Lo básico

- Se juega con 75 balotas y cartones de 5 × 5. Cada columna tiene su rango:

  | B | I | N | G | O |
  |---|---|---|---|---|
  | 1–15 | 16–30 | 31–45 | 46–60 | 61–75 |

- La casilla del centro es libre y cuenta como marcada.
- No hay dos cartones iguales en la misma ronda.
- Cada balota se elige en el momento de sacarla, al azar entre las que faltan y todas con la misma probabilidad. No hay una lista preparada, y el host no puede escogerla. El giro del bolillero es la animación de una balota que ya se eligió.
- Las balotas y los cartones salen del generador criptográfico del sistema (`crypto.randomInt`).

## Una ronda

1. El host elige la figura y, si quiere, un premio. Con apuesta, el premio se calcula solo.
2. Mientras no empiece la ronda, cada persona puede cambiar de cartón.
3. El host empieza y salen las balotas: a mano, o solas cada 7, 10 o 14 segundos.
4. Cada persona marca sus números. El host también puede activar la marca automática.
5. Quien complete la figura presiona **¡Bingo!**. Hay que cantarlo: tener la figura completa no basta.
6. El servidor compara el cartón con las balotas cantadas. Las marcas de la persona no cuentan para decidir.

## Casos especiales

- **Empate:** mientras el host no cierre la ronda, otra persona con bingo puede cantarlo y el premio se reparte.
- **Falso bingo:** el juego sigue y esa persona espera dos balotas para volver a cantar.
- **Bingo con el bolillero girando:** la balota que venía en camino no cuenta y vuelve al bolillero.
- **Quien llega tarde** entra en la ronda siguiente.
- **Seguir por otra figura:** después de un bingo se puede continuar con los mismos cartones y balotas.

## Apuesta

Es opcional, y el programa no mueve dinero: solo lleva la cuenta de lo que se cobra en persona.

1. El host activa **Con apuesta** y escribe el valor del cartón.
2. Cada persona elige 1, 2 o 3 cartones en su pantalla y ve cuánto debe pagar. Sus cartones aparecen tapados.
3. El host recibe el pago y marca **Pagó**. Los cartones de esa persona se destapan de inmediato.
4. Si alguien pide más cartones después de pagar, conserva los que tiene y solo debe la diferencia.
5. **El premio es el valor del cartón por los cartones pagados.** Con cartones de $1.000 y 12 pagados, el premio es de $12.000. Sube con cada pago y lo ven todos.
6. El host ve siempre los cartones pagados, lo recaudado y lo que falta por cobrar.
7. Al empezar solo juegan los cartones pagados.
8. Si hay empate, el premio se divide en partes iguales. Si se sigue por otra figura, el premio ya se entregó y el host puede poner otro.
9. Si se reinicia una ronda sin ganador, los pagos se conservan. Una ronda nueva se vuelve a cobrar.

## Figuras

El cuadro lleno (■) es una casilla que hay que completar.

| Línea | Cuatro esquinas | Cruz | Equis | Letra L |
|:---:|:---:|:---:|:---:|:---:|
| □ □ □ □ □<br>□ □ □ □ □<br>■ ■ ■ ■ ■<br>□ □ □ □ □<br>□ □ □ □ □ | ■ □ □ □ ■<br>□ □ □ □ □<br>□ □ □ □ □<br>□ □ □ □ □<br>■ □ □ □ ■ | □ □ ■ □ □<br>□ □ ■ □ □<br>■ ■ ■ ■ ■<br>□ □ ■ □ □<br>□ □ ■ □ □ | ■ □ □ □ ■<br>□ ■ □ ■ □<br>□ □ ■ □ □<br>□ ■ □ ■ □<br>■ □ □ □ ■ | ■ □ □ □ □<br>■ □ □ □ □<br>■ □ □ □ □<br>■ □ □ □ □<br>■ ■ ■ ■ ■ |

| Letra T | Letra U | Marco | Árbol de Navidad | Corazón |
|:---:|:---:|:---:|:---:|:---:|
| ■ ■ ■ ■ ■<br>□ □ ■ □ □<br>□ □ ■ □ □<br>□ □ ■ □ □<br>□ □ ■ □ □ | ■ □ □ □ ■<br>■ □ □ □ ■<br>■ □ □ □ ■<br>■ □ □ □ ■<br>■ ■ ■ ■ ■ | ■ ■ ■ ■ ■<br>■ □ □ □ ■<br>■ □ □ □ ■<br>■ □ □ □ ■<br>■ ■ ■ ■ ■ | □ □ ■ □ □<br>□ ■ ■ ■ □<br>■ ■ ■ ■ ■<br>□ □ ■ □ □<br>□ □ ■ □ □ | □ ■ □ ■ □<br>■ ■ ■ ■ ■<br>■ ■ ■ ■ ■<br>□ ■ ■ ■ □<br>□ □ ■ □ □ |

| Diamante | Bastón de Navidad | Regalo | Cartón lleno |
|:---:|:---:|:---:|:---:|
| □ □ ■ □ □<br>□ ■ □ ■ □<br>■ □ □ □ ■<br>□ ■ □ ■ □<br>□ □ ■ □ □ | □ ■ ■ ■ □<br>□ ■ □ ■ □<br>□ □ □ ■ □<br>□ □ □ ■ □<br>□ □ □ ■ □ | ■ ■ ■ ■ ■<br>■ □ ■ □ ■<br>■ ■ ■ ■ ■<br>■ □ ■ □ ■<br>■ ■ ■ ■ ■ | ■ ■ ■ ■ ■<br>■ ■ ■ ■ ■<br>■ ■ ■ ■ ■<br>■ ■ ■ ■ ■<br>■ ■ ■ ■ ■ |

La **línea** se gana con cualquier fila, columna o diagonal completa; el dibujo es un ejemplo.
