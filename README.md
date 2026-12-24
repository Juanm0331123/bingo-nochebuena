# Bingo de Nochebuena

**Autor:** Juan Miguel León Gómez

Bingo de 75 balotas para jugar en familia o con el equipo de trabajo. Un computador hace de **host**: muestra el bolillero, canta las balotas y confirma los bingos. Cada persona abre su cartón en el celular o en el computador, sin instalar nada.

![Pantalla del host con el bolillero, la figura y las balotas cantadas](docs/host.png)

- Animador con voz, música y efectos.
- 14 figuras, de la línea al cartón lleno.
- Apuesta opcional: cada persona elige 1, 2 o 3 cartones y el host marca quién pagó.
- Sin cuentas, sin anuncios y sin paquetes de npm. En la red de la casa funciona aunque no haya internet.

## Empezar

1. Instala [Node.js](https://nodejs.org/es/download) 20 o superior en el computador que hará de host.
2. Descarga el proyecto:

   ```bash
   git clone https://github.com/Juanm0331123/bingo-nochebuena.git
   cd bingo-nochebuena
   ```

   Sin Git: botón **Code**, **Download ZIP**, y descomprime la carpeta.
3. Enciéndelo:

   | Sistema | Cómo |
   |---|---|
   | Windows | Doble clic en `iniciar.bat` |
   | Mac | `npm start` |
   | Linux | `./iniciar.sh` o `npm start` |

Se abre `http://localhost:2412/host`, la pantalla del host. El host también puede jugar en otra ventana, con `http://localhost:2412`.

Falta un paso: **abrir la ruta para que los demás entren**.

## Abrir la ruta para los demás

Recién encendido, el juego puede estar visible solo para tu computador, porque el cortafuegos suele bloquear a los demás equipos. Quien haga de host, o el agente que le ayude, debe abrir el puerto **2412** según desde dónde vayan a jugar.

### Opción 1: todos en la misma red

Es la recomendada: todos conectados al mismo Wi-Fi o al mismo router que el host.

**Windows.** La primera vez aparece un aviso del cortafuegos: marca **Redes privadas** y permite el acceso. Si no apareció, abre PowerShell como administrador:

```powershell
New-NetFirewallRule -DisplayName "Bingo de Nochebuena" -Direction Inbound -Protocol TCP -LocalPort 2412 -Action Allow -Profile Private -RemoteAddress LocalSubnet
```

**Mac.** Si pregunta si `node` puede aceptar conexiones entrantes, elige **Permitir**.

**Linux.** Cambia `192.168.1.0/24` por tu red:

```bash
sudo ufw allow proto tcp from 192.168.1.0/24 to any port 2412    # Ubuntu, Debian y otros con ufw
sudo firewall-cmd --add-port=2412/tcp                            # Fedora y otros con firewalld, hasta reiniciar
```

Después, cada persona escanea el QR de la pantalla del host o escribe la dirección que aparece debajo, por ejemplo `http://192.168.1.10:2412`. Si el computador está en varias redes, la pantalla muestra una dirección por cada una.

### Opción 2: por internet

Sirve cuando alguien está en otra casa. Hace falta una dirección pública que llegue a tu computador, y lo más sencillo es un túnel. Con [Tailscale Funnel](https://tailscale.com/docs/features/tailscale-funnel) solo el host instala algo:

1. Instala [Tailscale](https://tailscale.com/download) e inicia sesión.
2. Abre el túnel. La primera vez muestra un enlace para activar Funnel:

   ```bash
   tailscale funnel 2412
   ```

3. Copia la dirección que entrega, parecida a `https://mi-pc.mi-red.ts.net`, y enciende el bingo con ella para que salga en el QR:

   ```bash
   BINGO_URL=https://mi-pc.mi-red.ts.net npm start            # Mac y Linux
   ```

   ```powershell
   $env:BINGO_URL="https://mi-pc.mi-red.ts.net"; npm start    # Windows, en PowerShell
   ```

### Opción 3: en un servidor de internet (Render)

Sirve cuando la reunión es en otra casa y no quieres depender de su red ni de tu computador. El juego queda en una dirección fija y el host entra a `/host` desde cualquier aparato con una clave.

1. Sube el proyecto a un repositorio de GitHub (un fork sirve).
2. En [Render](https://render.com), **New → Blueprint** y elige el repositorio. Usa `render.yaml`.
3. Render pide `BINGO_CLAVE_HOST`: escribe la clave del host. Sin ella el servidor no arranca.
4. Abre `https://<tu-servicio>.onrender.com/host`, escribe la clave y pon esa pantalla en el TV. El QR ya muestra la dirección pública.

En el plan gratis el servicio se duerme tras 15 minutos sin visitas y tarda cerca de un minuto en despertar: ábrelo un rato antes de jugar. Si se reinicia, la partida empieza de nuevo y hay que volver a escribir la clave.

`BINGO_CLAVE_HOST` también funciona en la casa: con ella, cualquier aparato de la red puede abrir `/host` escribiendo la clave.

También se puede redirigir el puerto TCP 2412 desde el router hacia el computador del host. Esa conexión va sin cifrar, y algunos proveedores de internet no la permiten.

Los túneles rápidos de Cloudflare (`trycloudflare.com`) no sirven aquí: [no admiten la conexión en vivo](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) (SSE) que usa el juego.

### Seguridad

- La pantalla del host y los pagos solo funcionan en el computador del host, también si hay un túnel, salvo para quien escriba `BINGO_CLAVE_HOST` si está puesta.
- Cualquiera que tenga el enlace puede entrar a jugar. Compártelo solo con tu grupo.
- No configures el túnel para que cambie el encabezado `Host` a `localhost`.
- Abre el puerto solo a tu red, no a todo internet, si van a jugar en la misma casa.

### Cerrar la ruta al terminar

```powershell
Remove-NetFirewallRule -DisplayName "Bingo de Nochebuena"         # Windows
```

```bash
sudo ufw delete allow proto tcp from 192.168.1.0/24 to any port 2412
sudo firewall-cmd --remove-port=2412/tcp
tailscale funnel reset
```

### Si alguien no puede entrar

| Qué pasa | Qué revisar |
|---|---|
| Abre en el host, pero en ningún otro equipo | El cortafuegos del host. En Windows, que la red esté como **Privada** y que no haya una regla que bloquee **Node.js** porque se canceló el aviso. |
| Unos entran y otros no | Que todos estén en la misma red. Las redes de invitados suelen aislar los equipos. |
| El host tiene varias direcciones | Probar la otra. Cada una llega a una red distinta. |
| Equipos en redes distintas de una oficina | El router debe permitir el paso entre ellas. Si no, comparte un Wi-Fi desde el computador del host. |
| «Ya hay alguien que se llama…» | En la pantalla del host, tocar ese nombre y elegir **Pasar a otro aparato**. |

### Lista para quien lo configura, persona o agente

1. `node --version` muestra 20 o superior.
2. `npm test` termina sin fallas.
3. `npm start` imprime la dirección del host y las de los jugadores.
4. `http://localhost:2412/` responde 200 en el computador del host.
5. El cortafuegos permite TCP 2412 solo desde la red que va a jugar.
6. Otro equipo abre la dirección de los jugadores. Probarlo desde el mismo host no basta.
7. Abrirlo a internet necesita el permiso del dueño del computador.
8. La carpeta `datos/` tiene los nombres de quienes juegan: no se publica.

## Cómo se juega

1. Cada persona entra y escribe su nombre.
2. El host elige la figura y, si quiere, un premio, y presiona **Empezar la ronda**.
3. Las balotas salen con **Sacar balota**, con la barra espaciadora o solas, cada 7, 10 o 14 segundos.
4. Quien complete la figura presiona **¡Bingo!** y el servidor revisa el cartón.

<p align="center"><img src="docs/carton.png" alt="Cartón en el celular durante una ronda" width="300"></p>

Todas las reglas y el dibujo de cada figura están en [REGLAS.md](REGLAS.md).

### Con apuesta

El host activa **Con apuesta** y escribe solo el valor del cartón. Cada persona elige cuántos quiere, y se destapan cuando el host marca **Pagó**. El premio se calcula solo: valor del cartón por cartones pagados. El programa no mueve dinero: solo lleva la cuenta.

![Lista de personas con sus cartones, el valor y la casilla de pago](docs/cobro.png)

### Reiniciar

| Botón | Qué hace |
|---|---|
| Reiniciar ronda | Vuelven las balotas y todos reciben cartón nuevo. Siguen las personas y los ganadores. |
| Seguir por otra figura | Después de un bingo, continúa con los mismos cartones y balotas. |
| Reiniciar todo | Borra personas, cartones y ganadores. |

La partida se guarda en `datos/partida.json`: si el computador se reinicia, sigue donde iba.

## Ajustes

| Variable | Para qué | Si no se pone |
|---|---|---|
| `BINGO_URL` | Dirección pública que se muestra en el QR | En Render, `RENDER_EXTERNAL_URL`; si no, solo las direcciones de la red local |
| `BINGO_CLAVE_HOST` | Clave para abrir `/host` desde otro aparato o desde internet | Solo el computador del host abre `/host`; en Render es obligatoria |
| `BINGO_PUERTO` | Puerto del servidor con `npm start` | `2412` |
| `BINGO_DATOS` | Carpeta de la partida | `datos/` |

En Linux con systemd, `./iniciar.sh` deja el bingo encendido como servicio:

```bash
systemctl --user stop bingo       # apagar
journalctl --user -u bingo -f     # ver los mensajes del servidor
```

Si tu computador necesita pasos propios de red, ponlos en `red.local.sh`: `iniciar.sh` lo ejecuta y Git lo ignora.

## Archivos

| Archivo | Contenido |
|---|---|
| `juego.js` | Cartones, figuras y verificación |
| `mesa.js` | Rondas, balotas, apuesta, bingos y reinicios |
| `servidor.js`, `red.js` | Servidor, conexión en vivo y direcciones de red |
| `publico/host.*`, `publico/bolillero.js` | Pantalla del host y bolillero |
| `publico/jugador.*` | Cartones de cada persona |
| `publico/luces.js`, `publico/dichos.js` | Luces y telón; dichos de las balotas |
| `publico/sonido.js`, `publico/voz/` | Efectos y música generados en el navegador; voz del animador |
| `publico/entrar-host.html` | Pantalla de la clave del host |
| `render.yaml` | Despliegue en Render |
| `pruebas/` | Pruebas de las reglas, de la red y de la clave del host |

## Licencias

El código tiene licencia [MIT](LICENSE). Lo que viene de otros autores conserva la suya:

- Tipografías Besley y Hanken Grotesk: SIL Open Font License 1.1, incluida en `publico/fuentes/`.
- Generador de QR (`qr.mjs`) de Kazuhiko Arase: MIT.
- Voz del animador sintetizada con Chatterbox Multilingual, de Resemble AI: MIT.
- Timbre y acento a partir de [Crowdsourced high-quality Colombian Spanish speech data set](https://www.openslr.org/72/) (OpenSLR 72), de Google: CC BY-SA 4.0. Las grabaciones de `publico/voz/` se comparten con esa misma licencia.

## Autor

Juan Miguel León Gómez
