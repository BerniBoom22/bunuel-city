<p align="center"><img src="logo.svg" alt="Buñuel City: La ciudad sin ley" width="520"></p>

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
| `J` / botón 📜 | Mostrar u ocultar el **objetivo de misión** (oculto por defecto) |
| `Q` / botón 📻 | **Radio del coche**: jota/guitarra · techno suave · tambores · apagada |
| `Tab` / botón 🗺 | Mapa completo y **teletransporte** (ver abajo) |
| `P` / `Esc` | **Menú de pausa claro**: continuar, progreso y coleccionables, controles, sonido, reiniciar (con confirmación) |
| `M` | Silencio |

En móvil: joystick virtual, un **botón grande ✋ de Acción contextual** (el
aviso en pantalla dice qué hará en cada sitio: recoger, hablar, calibrar,
robar…) y arrastrar para la cámara. Separados quedan solo el puñetazo 👊,
saltar/derrapar, correr y el claxon. Prioridad del contexto: misión →
coche → robo → servicios/recoger/hablar; el carterismo exige estar a la
espalda de la víctima y el atraco, en el lateral de la tienda, así que
ningún delito se activa por accidente al pasar.

### Teletransporte mediante el mapa ⚡

Abre el mapa completo con `Tab` o el botón 🗺. El teletransporte es
**solo mediante etiquetas**: las **etiquetas y puntos de lugar** del mapa
(Plaza de España, Centro Buñuel, La Calandina, Alcañiz 🥙, Andorra ⛏️, su central térmica, tu casa, el embalse…)
son tocables, con zona de toque generosa y resaltado al pasar por encima, y
**tocar una etiqueta te teletransporta directamente a ese lugar**. Tocar
cualquier otro punto del mapa ya no hace nada. También hay **botones de
destino rápido** que van directos: Plaza de España, Centro Buñuel, Templo
del Pilar, La Calandina, Alcañiz 🥙, huerta, almazara, Los Arcos, Puente
Nuevo, orilla del embalse, Desierto, plaza de toros, Monte Calvario,
Andorra ⛏️, Museo Minero MWINAS y tu casa 🏠.

Cada etiqueta tiene su **spawnpoint revisado en un buen sitio** y llegas
**mirando al lugar**: en la plaza frente a la iglesia, en la puerta de La
Calandina mirando al complejo, en la orilla del embalse mirando al agua, a
la entrada de la huerta, frente a la almazara, en el mirador de Los Arcos,
junto al convento del Desierto, en la plaza de Alcañiz frente a los kebabs…
Si vas **en coche, viajas con el coche** a la carretera más cercana, parado
y bien orientado. Las **estrellas no se borran**: la Guardia Civil tendrá
que venir hasta ti. Durante la escena de Mohamed o una conversación, el
teletransporte queda bloqueado, y el marcador de misión no se pierde.

### Alcañiz 🥙

Al noreste, siguiendo la N-420 (con señales de carretera y tráfico que va
y viene), está **Alcañiz**: un pueblo muy pequeño en esta recreación, con su
plaza con fuente, la colegiata de Santa María con su torre, el castillo
calatravo en alto, casitas, vecinos que comentan el tema… y **3 kebabs**
alrededor de la plaza: **Kebab Alcañiz**, **Döner Palace** y **Kebab El
Castillo**. Se puede **entrar caminando** en los tres: dentro hay mostrador
con vitrina de ingredientes, menú con precios, mesas y sillas, nevera de
bebidas y el **rollo de carne girando en su asador**, con la resistencia al
rojo vivo, el cuchillo y la bandeja de virutas. El dependiente saluda y,
con el botón de **Acción/E junto al mostrador**, compras un kebab por
**6 €** que recupera salud (y te lo comes con el dürüm en la mano). Aparece
en el minimapa, en el mapa completo con su etiqueta **ALCAÑIZ 🥙** de
teletransporte, como zona al entrar y con su cartel de punto de interés.

### Andorra (Teruel) ⛏️ y su central térmica 🏭

Al noroeste, siguiendo la **A-1407** (señales «Andorra»/«Calanda» y tráfico
que va y viene), está **Andorra de Teruel, no del país**: plaza con
ayuntamiento e **iglesia de la Natividad** con su torre, calles con casas y
bares con terraza, tienda, panadería, arco de bienvenida, vecinos con
rutinas que hablan de tambores y de la mina, luces de Navidad y la **ermita
de San Macario** en alto. El **Museo Minero MWINAS** tiene castillete con
polea girando y una **vagoneta de carbón** que va y viene por los raíles;
con Acción en su puerta haces la **visita guiada** (+40 € la primera vez).

Y sí, está la **Central Térmica de Andorra** como complejo visitable a pie
y en coche: puerta con rótulo, valla perimetral, **nave de turbinas hueca**
con su turbina dentro, torres de refrigeración con vapor, silos, **parque
de carbón** con montañas negras y **cintas transportadoras** con trozos de
carbón subiendo, y la **chimenea altísima** icónica visible desde lejos.
Un cartel recuerda que en la realidad fue demolida en 2022: aquí sigue en
pie, guiño nostálgico. Andorra y la central tienen zona al entrar, POI,
minimapa/mapa y etiquetas de teletransporte **ANDORRA ⛏️** y
**CENTRAL TÉRMICA 🏭**, más foto en mirador.

### Interiores visitables 🚪 y tu casa 🏠

Se puede **entrar caminando** (puerta abierta, tejado que se oculta y
cámara cercana) en: la **iglesia de Nuestra Señora de la Esperanza** (nave
con bancos, altar y retablo dorado, vidrieras de colores, órgano en el
coro y campana suave al entrar), el **Centro Buñuel Calanda** (sala de
cine con pantalla animada por código —el ojo de Buñuel, la luna y los
tambores—, butacas y carteles; sentarse con Acción da +30 € la primera
vez), el **bar de la Plaza de España** (barra, mesas, camarero y tertulia;
café y bocadillo por 4 € que recupera salud) y **tu casa en la calle
Virgen del Campo** de Calanda, con su rótulo de calle: salón con sofá,
tele con cine de Buñuel, cocina, estantería de libros y cama para
**dormir con Acción** (guardas partida, amaneces a las 8:00 con la salud a
tope y sin estrellas). Junto a la casa, el **garaje**: el coche o bici que
dejes dentro queda **guardado entre sesiones**.

### Nadar y barca en el embalse 🏊🛶

En el agua profunda del embalse el personaje **nada** (brazada de crol,
salpicaduras, más lento y sin ahogarse nunca; en los ríos, vadeo como
siempre). En el embarcadero hay una **barca de remos**: cógela con Acción
y rema por el embalse con estela y remos animados, desembarca con Acción
en la orilla y **pesca desde la barca con F**.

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

## Mundo libre primero 🌍

El **mundo libre y detallado manda**; las misiones son secundarias y sin
prisas. El cuadro de objetivo y el diálogo de misión van **ocultos por
defecto en cada sesión** (nunca aparecen solos en pantalla): cuando llega un
objetivo nuevo aparece un aviso breve («📜 Nuevo objetivo») y lo despliegas
con el botón 📜 o la tecla `J` solo si quieres verlo. El marcador del
minimapa sigue visible siempre. Los temporizadores de misión ya no castigan:
solo dan un **bonus de rapidez** si llegas antes de que se agoten.

- **Vecinos con rutinas**: recados por la mañana (tienda, bar, farmacia),
  plaza y terrazas por la tarde, a casa de noche; abuelos sentados de
  tertulia, niños persiguiendo una pelota, perros acompañando a su dueño,
  conversaciones con bocadillos y reacciones según la hora.
- **Tráfico variado**: coches, furgonetas, camiones hacia La Calandina,
  tractores por la huerta, autobús Calanda·Alcañiz que para en la plaza,
  motos con conductor y **bicis cogibles** (también tractor y autobús, si te
  atreves con las estrellas).
- **Detalle**: terrazas con sombrillas, tiendas con nombre (panadería,
  peluquería, estanco, ferretería…), ropa tendida, macetas con geranios,
  grafiti surrealista de Buñuel, matrículas variadas, pájaros en el cielo y
  **luces de Navidad** sobre la plaza y la Calle Mayor que brillan de noche.
- **Ambiente sonoro**: pájaros de día, grillos de noche, agua junto al río y
  el embalse, **campanas de la iglesia a las horas en punto** y radio en el
  coche con `Q`/📻 (jota y guitarra, techno suave, tambores de Calanda o
  apagada). Todo con el botón de silencio 🔊/🔇 o `M`.
- **Actividades tranquilas** con el botón de Acción/E: **pescar** en la
  orilla o la presa del embalse (espera a que pique y tira en el momento
  justo), **tocar el tambor** en la plaza (los vecinos se acercan),
  **fotos en 8 miradores** (+25 € la primera vez), **petanca** con los
  abuelos en la Plaza de la Hoya y **carrera tranquila** por 5 aros verdes,
  sin fallar nunca.

### Coleccionables: los 33 ojos de Buñuel 👁

Escondidos por lugares emblemáticos (plaza, CBC, Pilar, castillo, huerta,
almazara, Los Arcos, embalse, Desierto, La Calandina, Alcañiz y sus kebabs…)
hay **33 ojos de Buñuel** (3 nuevos en Andorra: plaza, museo y ermita; quien tuviera 30/30 pasa a 30/33 sin perder su recompensa) flotando y girando, guiño a «Un perro andaluz». Se
recogen **pasando por encima**, a pie o en vehículo; el contador 👁 va en el
HUD, se guarda en `localStorage` y al completar los 33 hay recompensa de
500 €. El progreso por zonas se ve en el menú de pausa.

### Menú de pausa y progreso ⏸

La pantalla inicial es mínima (título y botón **Jugar**); toda la información
vive en el menú de pausa, repartida por secciones. Con `P`/`Esc` o el botón ⏸:
**Continuar**, **Cómo jugar / Controles** (teclado y móvil), **Mundo** (pueblos,
lugares, teletransporte por etiquetas, casa y actividades), **Misiones y
coleccionables** (explicación y progreso: misiones completadas/total con lista
y estado, ojos por zonas, fotos, peces, redobles, petancas, carreras, dinero y
tiempo jugado), **Sonido y radio**, **Calidad gráfica**, **Reiniciar historia**
(con confirmación en dos toques) y enlace a Buñuel City Classic.

## La historia: 10 misiones por los típicos de Calanda (secundarias, sin prisas)

Con **Buñuel como hilo conductor**, la cadena de misiones recorre la historia
y los típicos del pueblo, con diálogos, marcadores 3D y en el minimapa,
recompensas en euros y guardado de progreso en `localStorage`:

1. **El ojo de Buñuel** — Centro Buñuel Calanda, bobina de película, Casa
   Buñuel y la iglesia sin torre.
2. **El milagro de Pellicer** — Miguel Pellicer, el «cojo de Calanda», y el
   milagro del Pilar de 1640.
3. **La Rompida de la Hora** — recoge tu tambor y sigue la ruta de la
   procesión hasta romper en la Plaza de España.
4. **Melocotón tardío D.O.** — cosecha en la huerta del Guadalope y entrega en la cooperativa (sin prisas: el reloj solo da bonus).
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
    escolta la salida hacia Alcañiz a tu ritmo (bonus si llegas pronto).

Al terminar, el mundo queda libre: recoge melocotones en la huerta, reparte
aceite desde la almazara o melocotones desde la cooperativa, haz **turnos
repetibles en La Calandina** (palet del almacén al muelle, +60 €, hablando
con el encargado en la oficina), coge cualquier coche (también tractores y
furgonetas) y haz un poco de todo. Eso sí: en La Calandina manda
**Don Manolito** y sin su permiso no se trabaja (ver abajo).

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

#### Don Manolito y la TORBA 👓🍑

Frente a la puerta del complejo, junto a la báscula —lo primero que ves al llegar o teletransportarte—, está **Don Manolito**,
el **encargado supremo**: gafas grandes redondas, dientes de ratón (dos
paletas), corbata, chaleco y portapapeles. Exige **respeto absoluto** y cada
cosa de La Calandina tiene **su propio permiso**. Al hablar con él se abre su
**diálogo principal** con la lista de actividades y su estado (🔒 sin permiso
/ ✅ con permiso): 🔬 trabajar en el laboratorio, 🍑 usar la TORBA, 🦸 usar la
VULCAPALOTS, 🍑 calibrar melocotones, 🏭 turno de palets / misión y
🚚 cargar camión y muelle. Eliges
una y la pides con la opción educada —«Don Manolito, ¿me da permiso, por
favor?»— y esa acción queda desbloqueada; si vas de sobrado («Eh, Manolito,
voy a lo mío»), te lo deniega con una bronca cómica. Si intentas algo sin su
permiso, salta el banner **«Primero debes pedir permiso a Don Manolito»** y el
marcador te lleva hasta él. Los permisos duran **una visita**: caducan al salir
del complejo (el del turno, también al completarlo). El encargado de la
oficina ya no decide nada: «Lo que diga Don Manolito».

#### El Cristalero, su laboratorio y Don Síndrome 🔬🤔

En el extremo oeste del complejo está el **laboratorio**: sala visitable con
mesas de trabajo, vasos de precipitados y matraces con líquidos de colores
burbujeando, probetas, mechero, pizarra de cristalización, estanterías de
frascos y vitrinas de **cristales minerales** brillantes. Dentro, **El
Cristalero** —bata blanca, gafas de seguridad y guantes azules— mezcla química
de laboratorio escolar sin parar. Hablar con él es libre; para **ayudarle a
hacer un cristal** (mezclar en el burbujeo fuerte, con el botón de Acción)
hace falta el permiso de laboratorio de Don Manolito. Cada cristal que formas
va a tu vitrina del laboratorio y da recompensa, con descanso entre cristales.

Y dando vueltas por el complejo está **Don Síndrome**, un chaval joven con
gorra y sudadera que pregunta tonterías de filósofo de pueblo («¿El melocotón
tiene hueso o el hueso tiene melocotón?», «¿La TORBA es una tolva con complejo
de grandeza?»…). A veces te sigue unos metros preguntando y luego se va a lo
suyo. Escúchale con el botón de Acción.

#### Don Patricio, Don Gitano, Don Juanito y la VULCAPALOTS 🚜🎃🦸

Dos carretilleros con nombre propio mueven palets por el patio, cada uno con
su carretilla distinguible y su rótulo: **Don Patricio**, veterano de mil
muelles, y **Don Gitano**, que al acercarte siempre dice que **mañana es
Halloween, su día favorito del año** 🎃 (lleva hasta una calabaza en el
tejadillo de la carretilla, sea la fecha que sea). Si te pones en su ruta,
frenan y pitan con gracia; háblales con el botón de Acción.

En la sección del melocotón, justo antes de la calibración, está la
**VULCAPALOTS**: el pórtico con brazos hidráulicos que coge una caja, la
eleva y la **vuelca sobre la cinta** que alimenta la calibradora, con su
rótulo gigante. Con el permiso de la VULCAPALOTS de Don Manolito, pulsa
Acción/E junto a ella para volcar una caja (+10 € de propina, con descanso);
sin permiso, banner y grito de Manolito. Sale en el minimapa y tiene etiqueta
propia en el mapa completo.

Y vigilando la sección está **Don Juanito**, encargado del melocotón vestido
de **superhéroe**: capa roja que ondea, antifaz, botas y emblema de
melocotón en el pecho. Pose heroica incluida: «¡Ningún melocotón caerá
mientras yo vigile la calibradora!». Eso sí, rinde cuentas a Don Manolito,
como todo el mundo.

Y junto a la línea se alza la **TORBA**, la tolva enorme del complejo, con
su rótulo gigante, boca ancha llena de melocotones, patas metálicas y
canaleta hacia la cinta. Con permiso, pulsa Acción/E junto a ella para
echar una caja y ver los melocotones caer rodando (+8 € de propina, con
descanso entre cajas). Sin su permiso, salta el banner y Manolito grita desde lejos: «¡La TORBA
no se toca sin permiso!». La TORBA sale en el minimapa, tiene etiqueta
propia en el mapa completo y cartel de punto de interés.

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
- **Mundo vivo**: vecinos con rutinas según la hora, perros, niños, abuelos
  de tertulia, terrazas, tráfico variado (autobús con parada, tractores,
  camiones, motos y bicis cogibles), pájaros, luces de Navidad, ambiente
  sonoro (pájaros, grillos, agua, campanas) y radio en el coche.
- **Ciclo día/noche** con sol, luna, estrellas, nubes, sombras, farolas y
  ventanas encendidas; música de fondo procedural de guitarra española
  suave y efectos (motor, claxon, sirenas, recogidas; el tambor solo suena
  en la misión de la Rompida), activables y desactivables con el botón
  🔊/🔇 o la tecla `M` (el estado se recuerda).
- **HUD moderno**: minimapa circular **giratorio estilo GTA** (el mundo rota
  con la cámara, el jugador siempre mira hacia arriba, con cono de visión y
  la N orbitando por el borde; el mapa completo de `Tab` sigue fijo con el
  norte arriba), zona actual,
  salud, dinero, reloj, estrellas, velocidad, carteles de 22 lugares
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

- [x] Interiores visitables: iglesia, Centro Buñuel (cine), bar y casa del jugador con garaje.
- [x] Andorra (Teruel) con Museo Minero y central térmica visitable.
- [ ] Minijuego surrealista dentro del Centro Buñuel.
- [ ] Semana Santa: procesión y rompida multitudinaria en la plaza.
- [x] Nadar y barca de remos en el embalse (con pesca desde la barca).
- [ ] Más vehículos: cosechadora.
- [ ] Recados entre pueblos (Mas de las Matas; Alcañiz y Andorra ya están).

## Licencia

Código libre para aprender y trastear. Calanda, Buñuel y sus lugares
pertenecen a su gente; este juego es un homenaje.


## Paquete gráfico 🎨

Menos poligonal y con más detalle, todo procedural (sin assets externos):

- **Personajes redondeados**: cuerpos de cápsula, cabeza esférica con ojos, cejas,
  nariz, boca y orejas, pelo con volumen (rizado el de Mohamed), manos y zapatos
  con suela. Perros redondeados con hocico, orejas y trufa.
- **Vehículos curvados**: carrocerías por perfil extruido con bisel, cristales
  semirreflectantes, ruedas con neumático, llanta, radios y tapacubos, faros
  ovalados y retrovisores. También furgonetas, autobús, camiones, tractores
  (guardabarros en arco), motos y bicis.
- **Edificios con textura** generada por canvas: enfoscado con manchas, ladrillo
  visto, sillería de piedra, tejas árabes, marcos de ventana y puerta, toldos a
  rayas y chapa nervada en las naves de La Calandina.
- **Suelo y naturaleza**: asfalto, aceras de baldosas con bordillos, plaza
  enlosada, caminos de tierra, hierba con textura, árboles de copa redondeada
  con ruido (melocotoneros, olivos, pinos en pisos) y agua con brillo en
  movimiento en ríos y embalse.
- **Luz y ambiente**: cúpula de cielo con degradado, amaneceres/atardeceres
  dorados, halo del sol y de las farolas, nubes con volumen y sombras suaves.
- **Efectos**: polvo al derrapar, salpicaduras al vadear, hojas cayendo, humo
  de chimeneas y de coches dañados.
- **Calidad gráfica** Baja/Media/Alta/**Ultra** en el menú de pausa (guardada;
  móvil arranca en Media, PC en Alta y Ultra solo si la eliges). Cada nivel
  cambia de verdad resolución, tamaño y distancia de sombras, niebla,
  partículas, reflejos de entorno, hierba y efectos de cámara. Si el FPS
  cae, el juego baja un escalón solo para seguir fluido. Medidor de FPS
  opcional en la misma sección.

## Motor exprimido 🚀

Segunda pasada gráfica, con niveles reales y medibles:

- **Reflejos de entorno**: mapa PMREM procedural (cielo, horizonte cálido y
  sol) que se refleja en pintura de coches con *clearcoat*, cristales y agua.
- **Relieve procedural** (*bump*) en piedra, ladrillo, teja, asfalto, acera
  y chapa industrial, generado por canvas y compartido.
- **Luz por hora**: ambiente hemisférico que sigue al sol, atardecer dorado
  con sombras largas, noche con farolas cercanas con luz real que tiñe el
  suelo (pool según calidad) y ventanas cálidas. Tone mapping ACES.
- **Naturaleza**: hasta 5.200 matas de hierba instanciadas que se mecen con
  el cierzo (Alta/Ultra), espuma en la orilla y la presa del embalse, niebla
  suave al amanecer sobre el agua y polvo dorado en la huerta al atardecer.
- **Efectos de cámara** (Alta/Ultra, desactivables en Pausa → Calidad):
  viñeta y color cinematográfico, viñeta dinámica al conducir rápido como
  desenfoque de velocidad simulado y refuerzo en diálogos como profundidad
  de campo simulada. Sin postproceso pesado: es un overlay CSS, honesto y
  barato, no un *motion blur* ni un DOF reales.
- **Rendimiento**: LOD por preset (hierba, nubes, partículas, distancia de
  niebla/sombras), texturas y materiales compartidos, instancing existente
  y bajada automática de calidad si el FPS cae.

## Paquete de pulido de gameplay ✨

Comodidad y fluidez en móvil y PC, sin tocar la historia:

- **Cámara amable**: se recoloca sola tras ti o tras el coche si no la tocas
  unos segundos (desactivable), no atraviesa paredes (se acerca al obstáculo),
  en interiores va cercana y estable y el FOV al acelerar es suave.
- **Interacción inteligente**: el botón de Acción elige el objetivo según
  distancia y hacia dónde miras, con anillo verde e icono flotante sobre el
  objetivo actual y el aviso diciendo qué hará. Los delitos siguen con sus
  salvaguardas (carterismo solo por la espalda, atraco solo por el lateral).
- **Móvil cómodo**: joystick flotante que aparece donde pones el dedo en la
  mitad izquierda, botones táctiles de tamaño ajustable y vibración suave al
  chocar, recoger o completar (desactivable).
- **PC**: mando/gamepad (sticks para moverse y cámara, A/Cruz Acción,
  X/Cuadrado puñetazo, gatillos correr/frenar, Select mapa, Start pausa) y
  teclas de Acción, Puñetazo y Saltar reasignables en Ajustes.
- **Guardado y continuar**: guardado automático frecuente con indicador
  discreto «Guardado ✓»; al continuar apareces donde lo dejaste, también en
  el vehículo si ibas en uno. Dormir en casa sigue guardando como siempre.
- **Pin de destino 📌**: en el mapa, «Poner pin» y toca cualquier punto; el
  minimapa te guía con flecha morada y distancia, sin teletransportarte (el
  teletransporte sigue siendo solo por etiquetas). Al llegar, el pin se quita.
- **Diario y ajustes** en pausa: qué te falta (ojos, fotos, lugares
  descubiertos, actividades) con pistas suaves, y accesibilidad (tamaño de
  texto HUD, contraste, reducir movimiento, vibración, cámara automática,
  tamaño de botones y ahorro de batería a 30 fps), todo guardado.
- **Sensación**: fundido breve al subir/bajar del vehículo, sonido posicional
  básico (campana, tambor, claxon y sirena suenan según distancia y lado) y
  tráfico/peatones que frenan con margen, esquivan y saludan.
