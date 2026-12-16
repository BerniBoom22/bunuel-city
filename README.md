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
> las Matas y la A-1407 a Andorra, el embalse al sur entre sierras y el pinar
> del Desierto de Calanda con su convento al noroeste.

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
| `E` | Entrar/salir del coche (también robarlo, ocupado o patrulla) · interactuar |
| `F` / clic corto | Puñetazo a pie (vecinos, guardias, mobiliario) |
| `R` | Carterismo por la espalda · atracar la tienda |
| `G` | Sirena (en una patrulla robada) |
| `H` | Claxon (los peatones se apartan) |
| `C` | Cambiar distancia de cámara |
| `Tab` | Mapa completo |
| `P` / `Esc` | Pausa |
| `M` | Silencio |

En móvil: joystick virtual, botones en pantalla (incluido 👊) y arrastrar
para la cámara; robar coches con el botón `E`.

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

## La historia: 9 misiones por los típicos de Calanda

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

Al terminar, el mundo queda libre: recoge melocotones en la huerta, reparte
aceite desde la almazara o melocotones desde la cooperativa, coge cualquier
coche (también tractores y furgonetas) y haz un poco de todo.

## La ciudad sin ley: libertad delictiva 🚔

Como en los sandbox urbanos de toda la vida, puedes portarte mal (sin sangre
ni gore, todo de comedia; los vecinos se tambalean, gritan «¡Eh!» y huyen):

- **Pegar a cualquiera** con `F`, clic corto o el botón 👊 — también a los
  guardias civiles a pie, pero eso sube mucho más la búsqueda.
- **Robar coches**, aparcados o con conductor en tráfico lento (el conductor
  sale asustado gritando «¡Mi coche!» y salta la alarma con intermitentes).
- **Robar la patrulla** aparcada junto a la plaza (o una en persecución):
  2 estrellas y sirena propia con `G`.
- **Carterismo** con `R` por la espalda (si te pillan, grito y estrellas) y
  **atraco a la tienda** con `R` junto a ella: alarma, botín y 2 estrellas.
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
- **HUD moderno**: minimapa circular con norte y marcadores, zona actual,
  salud, dinero, reloj, estrellas, velocidad, carteles de 20 lugares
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
