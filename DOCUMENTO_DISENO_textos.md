# Textos para el Documento de Diseño (apartados 2, 5 y uso de IA)

Copiad y adaptad estos textos en vuestro PDF. Los apartados 1, 3, 4 y 6 ya los tenéis en vuestros bocetos (referencias, wireframes, paleta y tipografías).

## 2. La API

**Superhero API** (akabab) · Documentación: https://akabab.github.io/superhero-api/api/
Gratuita, sin clave (API key) y con CORS abierto, así que se pide con `fetch()` directamente desde el navegador. Tiene 563 personajes.

| Endpoint | Cuándo se usa | Datos que mostramos |
|---|---|---|
| `GET /all.json` | Al cargar la página y cada vez que se pulsa **Buscar** | `id`, `name`, `images.md/lg`, `biography.publisher`, `biography.alignment`, `biography.fullName`, `biography.aliases`, `powerstats` (test y % de compatibilidad), `appearance` (género, raza, altura, peso, ojos, pelo), `work` (trabajo y dónde vive), `connections` (grupos y familia) |
| `GET /biography/{id}.json` | Al abrir la ficha de un personaje (botón **Info** / **Ver ficha**) | Nombre real, alias, alter egos, lugar de nacimiento, primera aparición, editorial y bando |
| `GET /powerstats/{id}.json` | Al abrir la ficha | Inteligencia, fuerza, velocidad, durabilidad, poder y combate (barras animadas) |

La API no tiene un endpoint de búsqueda, así que al pulsar **Buscar** se pide de nuevo el listado y se filtra por nombre y editorial en JavaScript.

**Datos que faltan:** la API devuelve `"-"`, `""`, `null`, `"0 cm"` o `"No alter egos found."` cuando no sabe un dato. La función `cleanValue()` los cambia por textos como «Desconocido» o «Sin alias». Si una imagen no carga, se pone `img/sin-imagen.svg`. Los personajes sin editorial aparecen como «Editorial desconocida».

**Elige tu usuario:** al entrar, el usuario hace un test de 6 preguntas. Cada respuesta suma puntos a una de las 6 `powerstats` o vota un bando; con eso se crea un perfil (estadísticas de 0 a 100 + bando) y se le asigna el personaje de la API de ese bando cuyas estadísticas se parecen más (afinidad = 100 − media de diferencias × 1,2). Se le enseñan los 5 más parecidos con «Otro parecido», dando un pequeño empujón a los personajes con más alias y grupos en la API (los más conocidos). Como alternativa, puede buscar su personaje por nombre, filtrar por bando o elegirlo al azar. El test se hace una sola vez, a modo de registro. Después, al pulsar su usuario en la cabecera se abre **su ficha de personalidad** (punto fuerte y flojo según sus `powerstats`, su bando, su compi ideal, nº de matches y afinidad del test, más biografía, apariencia, trabajo y conexiones), y desde ahí puede cambiar de personaje buscándolo o al azar. El bando sale del campo `biography.alignment`, que la API da como `good` (héroe), `bad` (villano) o `neutral`; los antihéroes y vigilantes vienen ya clasificados por la API (por ejemplo, Deadpool es `neutral`) y los 6 personajes que llegan con `"-"` se tratan como neutrales.

**Compatibilidad (dato calculado a partir de la API):** se comparan las 6 `powerstats` de tu personaje con las del candidato. Parecido = 100 − media de las diferencias; mismo bando +10; héroe con villano −30; se escala a un resultado entre 1 y 99 %. Al cambiar de personaje se recalculan todas las compatibilidades, y cada personaje guarda sus propios matches. La ficha explica la compatibilidad con frases (mismo bando, % de parecido, en qué os parecéis y dónde chocáis) y compara tus barras de estadísticas con las suyas.

**Ficha de match:** al hacer match se desbloquea la ficha completa del personaje con los datos de `appearance`, `work` y `connections`. Sin match, esa parte sale bloqueada. En «Mis matches» cada tarjeta muestra el %, una frase resumen, los motivos de la compatibilidad, su trabajo, dónde vive y su grupo.

**Estados:** carga (spinner con mensaje), error (mensaje + botón «Reintentar») y sin resultados (mensaje + botón «Limpiar filtros»). También hay estado vacío en Mis matches y cuando se acaba el mazo del swipe.

## 5. Interacciones y librerías

| Interacción | Desarrollada con |
|---|---|
| Menú de navegación responsive (hamburguesa en móvil/tablet, cierre con Esc y al pulsar un enlace) | jQuery |
| Scroll suave entre secciones y enlace activo según la sección visible | jQuery (`animate`, `scroll`) |
| Acordeón de preguntas frecuentes (solo uno abierto a la vez) | jQuery (`slideToggle`, `slideUp`) |
| Ventana modal con la ficha del personaje (cierre con ✕, fondo o Esc; foco atrapado dentro) | jQuery + `fetch()` |
| Pestañas de bando (Todos, Héroes, Neutrales, Villanos) que filtran las tarjetas | jQuery |
| Validación del buscador (mínimo 2 letras, sin símbolos raros) | jQuery |
| Tarjetas, «Cargar más» con aparición en fundido | jQuery (`fadeIn`) |
| Barras de estadísticas animadas en la ficha | jQuery (`animate`) |
| Swipe: arrastrar la tarjeta, botones Rechazar / Info / Match y flechas del teclado | JavaScript (Pointer Events) + jQuery |
| Matches guardados entre visitas | JavaScript (`localStorage`) |
| Like con respuesta: el match depende de la compatibilidad (entre 10 % y 85 % de probabilidad) | JavaScript (`Math.random` + compatibilidad calculada con `powerstats`) |
| Cintas animadas entre secciones | CSS (`@keyframes`) |
| Test de personalidad al entrar: una pregunta cada vez, barra de progreso, volver atrás, resultado con % de afinidad, «Otro parecido» y «Repetir test» | jQuery (`html`, `fadeIn`, `css`, eventos delegados) |
| Pantalla «Elige tu usuario» (modo «Buscar o al azar»): búsqueda en directo, filtro por bando, botón aleatorio y confirmación | jQuery (`on("input")`, `fadeIn`, `fadeOut`) + `localStorage` |
| Ficha de match: estadísticas comparadas (tú vs él/ella), motivos de la compatibilidad e info que se desbloquea al hacer match | jQuery (`html`, `animate`) + JavaScript |
| Ficha de personalidad al pulsar tu usuario en la cabecera y cambio de personaje desde ella | jQuery (`html`, `fadeIn`, `animate`) |
| Ventana «¡Es un match!» con confeti, motivos de la compatibilidad y botón «Ver su ficha completa» | jQuery (`fadeIn`, eventos) + JavaScript (confeti con CSS `@keyframes`) |
| Modo oscuro con interruptor, recordado entre visitas | jQuery (`toggleClass`) + variables CSS + `localStorage` |
| Colores por bando (azul héroes, rojo villanos, gris neutrales) en tarjetas, ficha y barras | JavaScript (clase según el dato `alignment` de la API) + CSS |
| Texto que se escribe y se borra en la portada | **Typed.js** (librería de terceros) |
| Animaciones al aparecer las secciones al hacer scroll | **AOS** (librería de terceros) |

jQuery 3.7.1 se carga desde el CDN oficial (`code.jquery.com`), AOS desde unpkg y Typed.js desde jsDelivr.

## Uso de inteligencia artificial

Se ha usado Claude (IA) como apoyo para [completar: p. ej. generar una primera versión del código a partir de nuestros wireframes y guía de estilo, revisar errores y redactar comentarios]. Todo el código lo hemos revisado y sabemos explicarlo.
