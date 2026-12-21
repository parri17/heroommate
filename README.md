# HeRoommate

Encuentra compañero de piso entre superhéroes y villanos.
Proyecto final de Diseño Web Avanzado (DWA 2026/27) · Datos: [Superhero API](https://akabab.github.io/superhero-api/api/).

- **Web publicada:** https://parri17.github.io/heroommate/
- **Repositorio:** https://github.com/parri17/heroommate
- **Integrantes:** Nombre 1, Nombre 2, Nombre 3 *(completar)*

## Estructura

```
index.html        → una sola página con 5 secciones (inicio, swipe, explorar, matches, FAQ)
css/styles.css    → estilos (variables CSS, Flexbox, Grid y 3 tamaños: móvil, tablet, escritorio)
js/api.js         → peticiones fetch() a la API y funciones que tratan los datos
js/main.js        → interacciones con jQuery
img/              → logo, favicon e imágenes por defecto (personaje sin foto, sin matches)
```

## Cómo verla en local

Abrir `index.html` con la extensión **Live Server** de VS Code (o cualquier servidor local).

## Git y GitHub (paso a paso)

1. Una persona crea el repositorio **público** `heroommate` en GitHub y sube el código a `main`:
   ```bash
   git init
   git add .
   git commit -m "Estructura inicial de HeRoommate"
   git branch -M main
   git remote add origin https://github.com/parri17/heroommate.git
   git push -u origin main
   ```
2. En GitHub: *Settings → Collaborators* → invitar al resto del grupo.
3. Cada integrante clona el repo y crea **su rama personal**:
   ```bash
   git clone https://github.com/parri17/heroommate.git
   cd heroommate
   git checkout -b dev-nombre
   git push -u origin dev-nombre
   ```
4. Cada uno trabaja y hace commits **en su rama** y, cuando algo funciona, lo fusiona en `main`:
   ```bash
   git add .
   git commit -m "Añade el acordeón de la FAQ"
   git push
   git checkout main
   git pull
   git merge dev-nombre
   git push
   git checkout dev-nombre
   ```
5. **GitHub Pages:** *Settings → Pages → Source: Deploy from a branch → main / (root)*. En un par de minutos la web estará en `https://parri17.github.io/heroommate/`.

> Importante: el profesor mira el historial, así que **todos** deben tener commits propios.
> Un reparto natural es: (1) HTML + CSS + responsive, (2) `api.js` + swipe, (3) Explorar + modal, (4) matches + FAQ + librerías.
