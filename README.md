# Buñuel City: La ciudad sin ley 🎬🥁🍑🫒

Videojuego web **3D original** de mundo abierto (sandbox urbano en tercera
persona, estilo GTA moderno) ambientado en una **recreación estilizada de
Calanda, Teruel**, el pueblo natal de **Luis Buñuel**. Se juega en el
navegador, en ordenador y en móvil, sin paso de compilación: HTML, CSS y
JavaScript con [Three.js](https://threejs.org/) por CDN (versión fijada) y
WebAudio. Todo el contenido es procedural; no usa nombres, logos, personajes
ni assets de ninguna saga comercial.

> **Nota cartográfica:** no es cartografía GIS ni pretende exactitud
> topográfica, pero la disposición respeta la Calanda real con el norte
> arriba: Plaza de España con el Ayuntamiento renacentista y la iglesia de
> Nuestra Señora de la Esperanza (barroca, **sin torre**, con espadaña),
> Calle Mayor con el Centro Buñuel Calanda (Casa Fortón-Cascajares, Mayor 48)
> y la Casa Buñuel, Templo del Pilar y Museo Miguel Pellicer junto a los
> restos del castillo calatravo en alto, Plaza de la Hoya con la Casa
> Allanegui, la Nevera en la calle Zaragoza, el Arco de San Roque, la Casa de
> Cultura (antiguo convento de Capuchinos), la plaza de toros, el Monte
> Calvario, los ríos Guadalope y Guadalopillo con su huerta, el acueducto de
> Los Arcos, el Puente Nuevo, las carreteras N-211/N-420, la A-226 a Mas de
> las Matas y la A-1407 a Andorra, el embalse al sur entre sierras, el pinar
> del Desierto de Calanda con su convento al noroeste y, al sureste junto a
> la A-226, el mega complejo agroindustrial de La Calandina.

La versión clásica 2D cenital, «Buñuel City Classic», vive en su propio
repositorio: https://berniboom22.github.io/bunuel-city-classic/

## Cómo jugar

Abre `index.html` en el navegador, o sírvelo en local:

```bash
python3 -m http.server 8000
# abre http://localhost:8000
```

### Controles

| Tecla | Acción |
|---|---|
| `W A S D` / flechas | Moverse · conducir (relativo a la cámara) |
| Ratón (arrastrar) | Girar cámara · rueda: zoom |
| `Shift` | Correr |
| `Espacio` | Saltar · freno de mano / derrape |
| `E` / botón ✋ | **Acción contextual única**: recoger objetos y cajas, hablar, usar la calibradora, entrar/salir y robar coches, carterismo (solo por la espalda), atracar la tienda (solo por su lateral), tienda, repartos y turnos. El aviso en pantalla dice siempre qué hará |
| `F` / clic corto | Puñetazo a pie (vecinos, guardias, mobiliario) |
| `G` | Sirena (en una patrulla robada) |
| `H` | Claxon (los peatones se apartan) |
| `C` | Cambiar distancia de cámara |
| `Tab` / botón 🗺 | Mapa completo y **teletransporte** (ver abajo) |
| `P` / `Esc` | Pausa |
| `M` | Silencio |

En móvil: joystick virtual, un **botón grande ✋ de Acción contextual** (el
aviso en pantalla dice qué hará en cada sitio: recoger, hablar, calibrar,
robar…) y arrastrar para la cámara. Separados quedan solo el puñetazo 👊,
saltar/derrapar, correr y el claxon. Prioridad del contexto: misión →
coche → robo → servicios/recoger/hablar; el carterismo exige estar a la
espalda de la víctima y el atraco, en el lateral de la tienda, así que
ningún delito se activa por accidente al pasar.

### Teletransporte mediante el mapa ⚡

Abre el mapa completo con `Tab` o el botón 🗺. Las **etiquetas y puntos
de lugar** del mapa (Plaza de España, Centro Buñuel, La Calandina, el
embalse…) son tocables, con zona de toque generosa y resaltado al pasar
por encima: **tocar una etiqueta te teletransporta directamente a ese
lugar**, a su punto de llegada seguro junto al sitio. También puedes
**tocar cualquier otro punto** para marcar destino libre (al pasar el
ratón ves el nombre de la zona más cercana) y confirmar con el botón
**⚡ Teletransportarse** o con `Enter`; el doble clic va directo. Y hay
**botones de destino rápido** que también van directos: Plaza de España, Centro
Buñuel, Templo del Pilar, La Calandina, huerta, almazara, Los Arcos, Puente
Nuevo, orilla del embalse, Desierto, plaza de toros y Monte Calvario.

El destino siempre es seguro: apareces en suelo firme a la altura del
terreno, y si marcas dentro de un edificio, en el río o en el embalse, el
juego te deja en el **punto libre más cercano** (con aviso). Si vas **en
coche, viajas con el coche** a la carretera más cercana, parado y bien
orientado. Las **estrellas no se borran**: la Guardia Civil tendrá que
venir hasta ti. Durante la escena de Mohamed o una conversación, el
teletransporte queda bloqueado, y el marcador de misión no se pierde.

## Escena inicial: Mohamed 🚬

Nada más empezar una partida nueva, en la Plaza de España se te acerca
**Mohamed** (piel morena, pelo rizado, chándal con franja y nombre sobre la
cabeza) y te pregunta: **«Amego, ¿tienes un segarro?»**. Aparece un menú con
dos opciones (botones, teclas `1`/`2` o flechas + `Enter`):

- **«Sí, toma uno»** — se lo entregas, se lo lleva a la boca con su brasa y
  su humito, y sale el mensaje *«Le has dado un cigarro. Estás a salvo.»*.
  Mohamed se queda por la plaza y la Calle Mayor como un vecino más,
  saludándote con un «¡Amego!» al pasar, y empieza la primera misión.
- **«No tengo»** — Mohamed se enfada («¿Cómo que no, amigo?»), te suelta un
  puñetazo fulminante, pantalla **HAS MUERTO** estilo sandbox y vuelta a
  empezar el juego desde cero, con la escena otra vez. En cierto modo estás
  obligado a decirle que sí.

La escena solo ocurre al empezar de cero (o al reiniciar la historia): si
cargas una partida guardada en la que ya le diste el cigarro, no se repite.

## La historia: 10 misiones por los típicos de Calanda

Con **Buñuel como hilo conductor**, la cadena de misiones recorre la historia
y los típicos del pueblo, con diálogos, marcadores 3D y en el minimapa,
recompensas en euros y guardado de progreso en `localStorage`:

1. **El ojo de Buñuel** — Centro Buñuel Calanda, bobina de película, Casa
   Buñuel y la iglesia sin torre.
2. **El milagro de Pellicer** — Miguel Pellicer, el «cojo de Calanda», y el
   milagro del Pilar de 1640.
3. **La Rompida de la Hora** — recoge tu tambor y sigue la ruta de la
   procesión hasta romper en la Plaza de España.
4. **Melocotón tardío D.O.** — cosecha contrarreloj en la huerta del
   Guadalope y entrega en la cooperativa.
5. **Oro líquido: aceite del Bajo Aragón** — recoge cajas de olivas en el
   olivar, muele en la almazara y reparte el aceite nuevo.
6. **El agua de Los Arcos** — Puente Nuevo, acueducto y la Nevera.
7. **La encomienda calatrava** — castillo, Templo del Pilar y Monte Calvario.
8. **Memoria de 1938** — flores para el memorial de la Guerra Civil, con
   respeto.
9. **Del Desierto al embalse** — gran ruta final en coche.
10. **La Calandina: turno de melocotón** — en el mega complejo agroindustrial
    junto a la A-226: recoge 6 cajas en la huerta, pasa por la báscula,
    descarga en el muelle, calibra melocotones en la línea (Acción/E cuando
    crucen la zona verde), carga el camión frigorífico en expediciones y
    escolta la salida hacia Alcañiz contra reloj.

Al terminar, el mundo queda libre: recoge melocotones en la huerta, reparte
aceite desde la almazara o melocotones desde la cooperativa, haz **turnos
repetibles en La Calandina** (palet del almacén al muelle, +60 €, hablando
con el encargado en la oficina), coge cualquier coche (también tractores y
furgonetas) y haz un poco de todo.

### La Calandina 🏭🍑

Al sureste del pueblo, junto a la A-226, está el mega complejo de la
cooperativa: explanada asfaltada vallada con puerta y arco de bienvenida,
nave principal enorme con rótulo y seis muelles, cámaras frigoríficas, nave
de expediciones, oficinas, silos, báscula de camiones con display, nave
abierta con la **línea de calibrado** (tolva, cinta con rodillos y
melocotones en movimiento, calibradora y salidas por calibre 18-20/21-23/
24-26/27+), palets y cajas apiladas, contenedores, farolas industriales,
**carretillas elevadoras** trabajando en ruta, camiones frigoríficos en los
muelles y uno que entra, pesa, carga y sale en bucle, y trabajadores con
chaleco reflectante. Aparece en el minimapa, en el mapa completo, como zona
al entrar y con su cartel de punto de interés.

## La ciudad sin ley: libertad delictiva 🚔

Como en los sandbox urbanos de toda la vida, puedes portarte mal (sin sangre
ni gore, todo de comedia; los vecinos se tambalean, gritan «¡Eh!» y huyen):

- **Pegar a cualquiera** con `F`, clic corto o el botón 👊 — también a los
  guardias civiles a pie, pero eso sube mucho más la búsqueda.
- **Robar coches**, aparcados o con conductor en tráfico lento (el conductor
  sale asustado gritando «¡Mi coche!» y salta la alarma con intermitentes).
- **Robar la patrulla** aparcada junto a la plaza (o una en persecución):
  2 estrellas y sirena propia con `G`.
- **Carterismo** con el botón de Acción/E por la espalda (si te pillan,
  grito y estrellas) y **atraco a la tienda** con Acción/E en su lateral:
  alarma, botín y 2 estrellas. (`R` sigue valiendo como alias en teclado.)
- **Vandalismo**: romper contenedores, cajas, conos y farolas a puñetazos o
  con el coche (se caen y reaparecen al rato).
- **Atropellos, choques y conducción temeraria** cerca de vecinos también
  suman búsqueda.

**Cómo escalan las estrellas:** cada delito suma «calor» policial; con
testigos (vecinos, guardias o patrullas cerca) suma entero y sin testigos
solo una parte. Cada 3 puntos de calor sube una estrella (máximo 5). Las
estrellas **bajan** con el tiempo sin delinquir y alejándote de la policía
(más rápido cuanto más lejos). Si te detienen —patrullas o guardias a pie—,
pagas una multa proporcional a las estrellas, te **confiscan el botín** y
reapareces en la Plaza de España.

## Sistemas

- **Tercera persona** con cámara orbital suave, zoom, FOV dinámico al
  conducir y personaje articulado que camina, corre y salta.
- **Conducción arcade**: aceleración, freno/marcha atrás, giro según
  velocidad, derrape con freno de mano, daños y humo, faros de noche.
- **Mundo vivo**: tráfico con IA por rutas que frena y pita, peatones que
  pasean, se apartan, gritan con bocadillo y huyen, guardias civiles a pie
  que patrullan y persiguen, policía con sirenas y detención.
- **Ciclo día/noche** con sol, luna, estrellas, nubes, sombras, farolas y
  ventanas encendidas; música de fondo procedural de guitarra española
  suave y efectos (motor, claxon, sirenas, recogidas; el tambor solo suena
  en la misión de la Rompida), activables y desactivables con el botón
  🔊/🔇 o la tecla `M` (el estado se recuerda).
- **HUD moderno**: minimapa circular **giratorio estilo GTA** (el mundo rota
  con la cámara, el jugador siempre mira hacia arriba, con cono de visión y
  la N orbitando por el borde; el mapa completo de `Tab` sigue fijo con el
  norte arriba), zona actual,
  salud, dinero, reloj, estrellas, velocidad, carteles de 21 lugares
  históricos y mapa completo con rótulos.
- **Rendimiento**: instancing para árboles, ventanas, farolas y marcas
  viales; niebla y DPR limitado para ir fluido en un portátil normal.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub (por ejemplo `bunuel-city`) y sube estos
   archivos a la rama `main`.
2. En **Settings → Pages**, elige *Deploy from a branch* → `main` / `/ (root)`.
3. El juego quedará en `https://<tu-usuario>.github.io/bunuel-city/`.

No hay paso de compilación: lo que hay en el repo es lo que se sirve (Three.js
se carga desde CDN con versión fijada en el importmap de `index.html`).

## Estructura

```
index.html   Pantallas, HUD y controles táctiles
style.css    Estilos
game.js      Todo el juego 3D (mundo, entidades, misiones, audio)
README.md    Este archivo
```

## Hoja de ruta

- [ ] Interior visitable del Centro Buñuel con minijuego surrealista.
- [ ] Semana Santa: procesión y rompida multitudinaria en la plaza.
- [ ] Barcas en el embalse y pesca en el Guadalope.
- [ ] Más vehículos: moto y cosechadora.
- [ ] Recados entre pueblos (Andorra, Mas de las Matas, Alcañiz).

## Licencia

Código libre para aprender y trastear. Calanda, Buñuel y sus lugares
pertenecen a su gente; este juego es un homenaje.
