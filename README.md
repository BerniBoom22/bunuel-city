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
| `E` (o `F`) | Entrar/salir del coche · interactuar |
| `H` | Claxon (los peatones se apartan) |
| `C` | Cambiar distancia de cámara |
| `Tab` | Mapa completo |
| `P` / `Esc` | Pausa |
| `M` | Silencio |

En móvil: joystick virtual, botones en pantalla y arrastrar para la cámara.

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
coche (también tractores y furgonetas) y haz un poco de todo… pero ojo: si
atropellas vecinos o robas coches en marcha, la Guardia Civil te perseguirá
con estrellas de búsqueda. Es la ciudad sin ley, pero no tanto. 🚔

## Sistemas

- **Tercera persona** con cámara orbital suave, zoom, FOV dinámico al
  conducir y personaje articulado que camina, corre y salta.
- **Conducción arcade**: aceleración, freno/marcha atrás, giro según
  velocidad, derrape con freno de mano, daños y humo, faros de noche.
- **Mundo vivo**: tráfico con IA por rutas que frena y pita, 26 peatones que
  pasean y se apartan, policía con sirenas y detención.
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
- [ ] Más vehículos: moto, cosechadora, el coche de la Guardia Civil jugable.
- [ ] Recados entre pueblos (Andorra, Mas de las Matas, Alcañiz).

## Licencia

Código libre para aprender y trastear. Calanda, Buñuel y sus lugares
pertenecen a su gente; este juego es un homenaje.
