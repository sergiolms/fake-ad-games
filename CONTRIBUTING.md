# Añadir otro juego

1. Crea `games/<slug>/index.html`. El juego ocupa toda su pantalla y enlaza a `../../` para regresar a la colección.
2. Guarda código, estilos y recursos dentro de su carpeta. No dependas de rutas absolutas desde `/`: Pages sirve esta colección bajo `/fake-ad-games/`.
3. Incluye controles táctiles y de teclado, ayuda breve, pausa y reinicio. Pausa al ocultarse la pestaña; cancela cualquier puntero activo al perder el foco.
4. Usa `fake-ad-games.<slug>.v1` para localStorage y `<slug>-v1` como nombre de caché. Si hay service worker, regístralo desde la carpeta del juego y restringe su alcance a esa carpeta.
5. Separa la simulación del renderizado cuando sea útil y añade pruebas en `tests/<slug>.test.mjs`. `npm test` las encontrará automáticamente.
6. Crea una portada SVG o imagen propia, añade su tarjeta en `index.html`, actualiza el número de juegos y la lista del README.
7. Prueba en móvil y escritorio. Comprueba las rutas bajo un subdirectorio, las condiciones de victoria y derrota, reinicio, pausa y guardado.

No subas recursos de los anuncios, credenciales ni datos de usuarios. Conserva las licencias de cualquier dependencia incluida. Los gráficos y las mecánicas pueden mejorar sin que los juegos compartan estado o controles.
