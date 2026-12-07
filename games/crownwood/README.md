# Crownwood · La última frontera

Prototipo web de defensa y exploración en 3D. Su inspiración es la mecánica de los anuncios: mover al héroe, llevar una tropa, recoger monedas y construir permaneciendo sobre una zona.

**Objetivo:** sobrevivir a cinco oleadas sin perder al comandante ni la fortaleza. La quinta termina con un jefe. El ejército dispara automáticamente; las monedas caen donde mueren los enemigos.

| Mejora | Coste inicial | Efecto | Límite |
| --- | --- | --- | --- |
| Reclutar | 10 | +2 arqueros; cada compra cuesta 6 más | 5 compras / 13 arqueros |
| Atalaya | 16 | Torre que dispara automáticamente; la segunda compra cuesta 32 | Nivel 2 |
| Forja | 20 | +35% de daño sobre el daño base; cada compra cuesta 12 más | Nivel 3 |
| Reparar | 12 | Recupera 45 puntos de fortaleza, hasta 100 | Solo cuando está dañada |

El comandante empieza con 100 de salud y puede recibir daño por contacto. Las unidades enemigas que alcanzan la retaguardia dañan la fortaleza. Los arqueros aliados no tienen salud individual en esta versión. **Llamada real** daña y empuja a los enemigos en un radio de 9 unidades; tiene 12 segundos de recarga.

## Archivos

- `core.mjs`: toda la lógica; se puede probar con Node sin WebGL.
- `game.js`: escena Three.js, animaciones, joystick, teclado, sonido, HUD y guardado.
- `style.css` / `index.html`: interfaz y menús.
- `sw.js` / `manifest.webmanifest`: funcionamiento offline e instalación cuando el navegador lo permite.
- `vendor/three.module.js`: distribución local minificada de Three.js 0.170.0.

El guardado es un punto de control, no una captura exacta de la partida. Se realiza al iniciar, construir o completar una oleada. No se sincroniza entre dispositivos. El sonido es sintetizado y viene apagado. No hay red ni servicios externos durante el juego.

Requiere un navegador moderno con WebGL. El escenario usa una cámara ortográfica, geometría de pocos polígonos, materiales compartidos y vegetación instanciada. El renderizado limita la resolución a 1,7 veces el tamaño CSS; el rendimiento final depende del dispositivo.
