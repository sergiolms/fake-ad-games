<p align="center"><img src="./assets/banner.svg" alt="Fake Ad Games — Los del anuncio. Pero de verdad." width="100%"></p>

<p align="center">
  <a href="https://sergiolms.github.io/fake-ad-games/">🎮 La colección</a> ·
  <a href="#juegos">Juegos</a> ·
  <a href="#desarrollo-local">Desarrollo</a> ·
  <a href="#añadir-un-juego">Añadir un juego</a>
</p>

<p align="center"><b>Ya sabes esos juegos que parecen divertidos hasta que los descargas.</b><br>Esta es una colección de versiones jugables de esas ideas. Sin la trampa.</p>

<p align="center">
  <img alt="Sin anuncios" src="https://img.shields.io/badge/anuncios-0-81945e?style=flat-square">
  <img alt="HTML, CSS, JavaScript" src="https://img.shields.io/badge/web-HTML_·_CSS_·_JS-263e2f?style=flat-square">
  <img alt="GitHub Pages" src="https://img.shields.io/badge/hosting-GitHub_Pages-b59855?style=flat-square">
  <img alt="Mobile and desktop" src="https://img.shields.io/badge/controles-móvil_y_PC-47748b?style=flat-square">
</p>

## Juegos

### ♛ Crownwood · La última frontera

**Incremental · Defensa 3D · Oleadas sin fin · Dinastías · Combate táctico**

<a href="https://sergiolms.github.io/fake-ad-games/games/crownwood/"><img src="./games/crownwood/cover.svg" alt="Crownwood: un reino en miniatura entre pinos, arqueros y monedas" width="720"></a>

**Un pequeño reino. Una última oportunidad.** Lleva a tu comandante al frente, reúne oro, construye y progresa por oleadas sin final prefijado. Cada cinco llega un jefe; al superarlo puedes fundar una dinastía y conseguir mejoras permanentes.

| Mecánica | Cómo funciona |
| --- | --- |
| Explora | Mueve al comandante; tus arqueros lo siguen en formación. |
| Combate | El comandante, los arqueros y las atalayas atacan automáticamente. |
| Reúne | Acércate a las monedas para atraerlas y recogerlas. |
| Recluta | Quédate sobre **RECLUTAR** para comprar dos arqueros. |
| Fortifica | Construye y mejora la **ATALAYA**, aumenta el daño en la **FORJA** y **REPARA** la fortaleza. |
| Resiste | Usa **Llamada real** para dañar y empujar enemigos cercanos. Se recarga en 12 segundos. |

La compra de mejoras es gradual. Puedes dejar una inversión a medias y volver; si cambias de zona, se devuelve el oro pendiente. El guardado automático conserva enemigos, monedas, cofres, tiempos e inversiones. Se migran las partidas anteriores. La mina acumula hasta dos horas de producción al volver. Todo el progreso es local al navegador y al dispositivo.

**[Jugar a Crownwood](https://sergiolms.github.io/fake-ad-games/games/crownwood/)** · [Código](./games/crownwood/) · [Notas del juego](./games/crownwood/README.md)

> Prototipo jugable. Gráficos originales creados con geometría 3D; las capturas del anuncio se usaron como referencia de mecánicas. No contiene recursos, marcas ni código del juego anunciado.


**El reino ahora es incremental:** establos para correr más, mina de producción creciente, enfermería, balista e intendencia; diez logros persistentes; cofres de exploración; bonificación por adelantar oleadas y coronas para mejorar futuras dinastías. El panel de Reino permite consultar precios, marcar ubicaciones y recuperar inversiones. La pantalla de combate se mantiene limpia; un bestiario en el menú explica cómo contrarrestar a los siete tipos de enemigos. Las construcciones evolucionan visualmente y los ataques peligrosos se anuncian sobre el suelo. Hay tres modos de dificultad que ajustan la presión sin aumentar la salud enemiga. [Economía, límites y fórmulas](./games/crownwood/README.md).

## Controles

| Acción | Móvil | PC |
| --- | --- | --- |
| Mover | Arrastra sobre el escenario: aparece un joystick donde apoyas el dedo | WASD o flechas; también puedes arrastrar con el ratón |
| Llamada real | Botón **✧** | Espacio o botón **✧** |
| Reino, construcciones y logros | Botón **♛** | L o botón **♛** |
| Pausar y ver ayuda | Botón **Ⅱ** | Escape o botón **Ⅱ** |
| Comprar mejoras | Permanece sobre la zona | Permanece sobre la zona |

Al cambiar de pestaña o perder el foco, la partida se pausa. El sonido viene desactivado; se puede activar desde el menú de pausa. No hay cuentas, analítica, compras ni anuncios.

## Desarrollo local

Requiere **Python 3** para servir archivos y **Node.js 22 o superior** para las pruebas. No necesita instalar dependencias.

```bash
git clone https://github.com/sergiolms/fake-ad-games.git
cd fake-ad-games
python3 -m http.server 8080
```

Abre `http://localhost:8080`. Usa un servidor HTTP: los módulos ES no funcionan abriendo `index.html` con `file://`.

```bash
npm test
```

La simulación de Crownwood vive en `core.mjs`, separada del renderizado; `world.mjs` comparte geometría, colisiones y navegación. Las pruebas cubren compras, producción offline, cofres, oleadas, combate, prestigio, bonificaciones permanentes, logros, colisiones y migración del guardado. GitHub Actions las ejecuta en cada push a `main` y en cada pull request.

## Publicar en GitHub Pages

Todo el repositorio es estático y puede servirse directamente, sin build.

1. En **Settings → Pages**, elige **Deploy from a branch**.
2. Selecciona **main** y **/ (root)**; guarda.
3. Espera al despliegue de Pages. La colección estará en `https://sergiolms.github.io/fake-ad-games/`.

Las rutas de los recursos son relativas: también funciona bajo el subdirectorio del repositorio. `.nojekyll` evita que Jekyll procese los archivos. El enlace anterior requiere que Pages esté activado; subir el código por sí solo no activa el alojamiento.

Crownwood incluye manifest y service worker propios. Tras una primera visita completa, su código se puede abrir sin conexión en navegadores compatibles. La portada de la colección no se guarda para uso sin conexión. La opción de instalar la webapp depende del navegador; en iOS se puede usar **Añadir a pantalla de inicio**.

## Estructura

```text
fake-ad-games/
├── index.html                   # Portada de la colección
├── assets/                      # Estilos y recursos de la colección
├── games/
│   └── crownwood/
│       ├── index.html           # Pantalla de juego y menús
│       ├── style.css            # HUD y adaptación a móvil
│       ├── game.js              # Escena 3D, entrada, audio y UI
│       ├── core.mjs             # Simulación, economía y prestigio
│       ├── world.mjs            # Colisiones y navegación
│       ├── sw.js                # Caché offline de este juego
│       └── vendor/              # Three.js y su licencia MIT
├── tests/                       # Pruebas de simulación
└── .github/workflows/check.yml   # Verificación automática
```

## Añadir un juego

Cada juego tiene su propia carpeta `games/<slug>/` y un `index.html` como entrada. Sus estilos, recursos, guardados y service worker deben quedar dentro de esa carpeta. Usa rutas relativas y una clave de guardado y nombre de caché exclusivos para que no interfiera con los demás.

Después, añade una tarjeta en la portada, actualiza el contador y la tabla de juegos de este README, e incorpora las pruebas que necesite. [Guía para nuevos juegos](./CONTRIBUTING.md).

## Tecnología y créditos

- HTML, CSS y JavaScript con módulos ES. Sin framework, backend ni CDN en tiempo de juego.
- **Three.js 0.170.0**, incluido localmente y distribuido bajo su [licencia MIT](./games/crownwood/vendor/THREE-LICENSE.txt).
- Escenario, personajes, construcciones, partículas y sonidos generados por código.
- Ilustraciones vectoriales originales. Las portadas son ilustraciones del juego, no capturas.

---

<p align="center">Hecho por <a href="https://github.com/sergiolms">Sergio</a>.<br><sub>Si el anuncio te dejó con ganas de jugar, aquí sí vas a poder.</sub></p>
