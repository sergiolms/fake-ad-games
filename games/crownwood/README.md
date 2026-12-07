# Crownwood · La última frontera

Un incremental de defensa en 3D: dirige al comandante, reúne oro, construye un reino y funda dinastías. Funciona como web estática en GitHub Pages, sin backend ni dependencias de red durante el juego.

## El ciclo

**Explora y combate → recoge oro → mejora producción y defensa → supera jefes → consigue coronas de prestigio → empieza un reino más potente.**

Las oleadas continúan sin final prefijado. Hay un jefe cada cinco oleadas y aparecen enemigos rápidos, soldados y brutos. El daño y el botín escalan con la oleada; la cantidad de enemigos simultáneos se limita para contener el coste de renderizado.

## Construcciones

| Zona | Coste inicial | Efecto | Máximo |
| --- | ---: | --- | ---: |
| Reclutar | 12 | +2 arqueros; se empieza con 3 | 12 compras / 27 arqueros |
| Atalaya | 28 | Defensa automática; cada nivel aumenta daño | 20 |
| Forja | 24 | +25% del daño base por nivel | 30 |
| Reparar | 14 | +45 de fortaleza, hasta 100 | Mientras esté dañada |
| Establos | 18 | +12% de velocidad base por nivel | 8 |
| Mina | 30 | Producción acumulativa de oro | 30 |
| Enfermería | 26 | Cura 2 puntos/s por nivel al comandante cercano | 10 |
| Balista | 36 | Proyectiles que dañan a grupos de enemigos | 20 |
| Intendencia | 22 | +0,65 unidades de radio de recogida por nivel | 6 |

La velocidad inicial sube de 5,5 a **6,8 unidades/s**. Las mejoras de establos y dinastía se suman sobre esa base.

Abre **Reino (♛)** para ver los niveles y precios, marcar una zona en el mapa y consultar los logros. Para comprar, permanece en la zona: hay una breve espera inicial y después se deposita oro. Los pagos se aceleran con el precio para que las mejoras caras no tarden minutos. Las inversiones incompletas se mantienen al salir; se devuelven al cambiar de zona o al pulsar **Recuperar inversión** en el panel.

Los edificios tienen ubicaciones fijas. Cada tipo tiene un modelo propio que aparece al construirlo; los niveles posteriores mejoran sus efectos y su señalización.

## Economía

- **20 de oro inicial**, monedas de exploración y tres cofres de 18, 24 y 30 de oro. Los cofres solo se abren una vez por reino.
- El botín tiene menos objetos y valores mayores. Su valor crece con las oleadas; los brutos y los jefes dejan más.
- Las oleadas completadas dan una recompensa creciente. Adelantar una oleada paga 1 de oro por cada 3 segundos restantes, antes del multiplicador de dinastía. Solo se puede cobrar una vez por oleada.
- Los precios crecen por nivel: `ceil(precio inicial × crecimiento^nivel)`. El crecimiento varía entre construcciones: 1,28 para la mina, 1,30 para la forja, 1,38 para las defensas, 1,48 para los establos y 1,55 para reclutas, enfermería e intendencia.
- La mina empieza en aproximadamente **0,33 oro/s**. Su producción es `((1,22^nivel − 1) / 0,22 / 3) × multiplicador de ingresos`. Se acumula en su almacén: vuelve a la zona de la mina para recogerla.
- El almacén admite aproximadamente **dos horas de producción**. Al continuar una partida o reanudar tras al menos un minuto, se calcula lo producido durante la ausencia, con máximo de dos horas y respetando el espacio disponible. Los enemigos no avanzan durante ese tiempo. El progreso offline usa el reloj del dispositivo y no pretende impedir que se modifique localmente.

## Dinastías

Desde la oleada 5 superada puedes reiniciar voluntariamente el reino. La recompensa es `floor(oleadas superadas / 5) + floor(oleadas superadas / 10)`: 1 corona a la 5, 3 a la 10 y 6 a la 20.

El reinicio pide una segunda pulsación y explica qué se pierde. Se reinician oro, edificios, comandante, cofres y oleadas. Se conservan las coronas, los logros y las mejoras permanentes:

| Legado | Bonificación por nivel |
| --- | --- |
| Tesoro real | +20% de ingresos |
| Arsenal ancestral | +10% de daño |
| Sangre de explorador | +5% de velocidad base |

Cada compra cuesta `1 + 2 × nivel actual` coronas, hasta nivel 10. Las coronas se ganan jugando y no se compran con dinero real. Tras una derrota, también se puede fundar una dinastía si se había alcanzado el hito necesario.

## Colisiones y navegación

El comandante, los aliados y los enemigos respetan las empalizadas, los edificios, los troncos y las rocas. El movimiento se divide en pasos pequeños para evitar atravesar obstáculos y permite deslizarse por sus bordes. Un campo de navegación compartido guía a las tropas por la puerta y alrededor de construcciones. Al construir, las unidades que coincidan con el nuevo edificio se recolocan sobre terreno libre.

Las flechas pueden pasar por encima de empalizadas bajas, pero las construcciones y los troncos cortan la línea de tiro. Los aliados no tienen salud individual en esta versión; los enemigos dañan al comandante por contacto o a la fortaleza al alcanzar la retaguardia.

## Logros y guardado

Hay **10 logros**: primera baja, oro, construcción, velocidad, ejército, mina, exploración, 50 bajas, quinto jefe y primera dinastía. No entregan oro y no se vuelven a conceder en cada reinicio.

El guardado automático conserva el estado del reino: enemigos, proyectiles, botín, cofres abiertos, posición, salud, depósitos parciales, tiempos y mejoras. Se guarda cada tres segundos, al pausar, al ocultar/cerrar la página y en compras e hitos. Reino y dinastía se escriben en un mismo registro para evitar cobrar prestigio y recuperar después el reino anterior. Los guardados originales se migran. Todo se almacena en ese navegador; no se sincroniza entre dispositivos.

## Archivos

- `core.mjs`: simulación, economía, logros, guardado y prestigio.
- `world.mjs`: geometría compartida, colisiones y navegación.
- `game.js`: escena Three.js, animaciones, controles, audio y paneles.
- `style.css` / `index.html`: interfaz y adaptación a móvil.
- `sw.js` / `manifest.webmanifest`: caché offline e instalación cuando el navegador lo permite.
- `vendor/three.module.js`: Three.js 0.170.0, incluido bajo licencia MIT.

Requiere WebGL y un navegador moderno. El sonido viene desactivado; se activa desde la pausa. El rendimiento gráfico debe revisarse en dispositivos reales: las pruebas de simulación no validan la GPU ni la respuesta táctil física.
