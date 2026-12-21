/* =========================================================
   HeRoommate · main.js
   Lógica de la web con jQuery:
     1. Estado de la aplicación
     2. Menú responsive, scroll suave y botón "volver arriba"
     3. Librerías: AOS y Typed.js
     4. Carga inicial de datos (con estados de carga y error)
     5. Swipe (tarjeta que se arrastra)
     6. Explorar (búsqueda, filtros, pestañas y "Cargar más")
     7. Ficha de detalle en ventana modal
     8. Matches guardados en localStorage
     9. Acordeón de preguntas frecuentes
    10. Utilidades (aviso flotante, imágenes rotas, mezclar…)
   ========================================================= */

$(function () {
  "use strict";

  /* =======================================================
     1. ESTADO DE LA APLICACIÓN
     ======================================================= */
  const PAGE_SIZE = 12; // tarjetas que se muestran cada vez en "Explorar"
  const STORAGE_KEY = "heroommate-matches"; // + id de tu personaje
  const LIKES_KEY = "heroommate-likes"; // likes que todavía no son match
  const USER_KEY = "heroommate-user"; // personaje elegido en "Elige tu usuario"
  const TEST_KEY = "heroommate-test"; // resultado del test de registro (afinidad y perfil)

  const state = {
    heroes: [], // todos los personajes que llegan de /all.json
    deck: [], // mazo de tarjetas del swipe
    deckIndex: 0, // tarjeta del mazo que se está viendo
    results: [], // resultados de la búsqueda en "Explorar"
    visible: 0, // cuántos resultados se ven ahora mismo
    tab: "all", // pestaña de bando seleccionada
    user: null, // tu personaje
    matches: [], // personajes con los que has hecho match (cada usuario tiene los suyos)
    likes: [] // ids a los que diste like pero no hubo match
  };

  // Elementos que usamos a menudo (se guardan para no buscarlos cada vez)
  const $header = $(".site-header");
  const $nav = $("#main-nav");
  const $navToggle = $(".nav-toggle");
  const $deck = $("#swipe-deck");
  const $swipeActions = $("#swipe-actions");
  const $grid = $("#explore-grid");
  const $resultsInfo = $("#results-info");
  const $loadMore = $("#btn-load-more");
  const $matchesGrid = $("#matches-grid");
  const $modal = $("#detail-modal");
  const $modalBody = $("#modal-body");
  const $matchModal = $("#match-modal");

  /* =======================================================
     2. MENÚ RESPONSIVE (jQuery) + SCROLL
     ======================================================= */

  // Abrir / cerrar el menú hamburguesa
  $navToggle.on("click", function () {
    const isOpen = $nav.hasClass("is-open");
    toggleMenu(!isOpen);
  });

  function toggleMenu(open) {
    $nav.toggleClass("is-open", open);
    $navToggle.toggleClass("is-open", open).attr({
      "aria-expanded": open,
      "aria-label": open ? "Cerrar menú" : "Abrir menú"
    });
    $("body").toggleClass("menu-open", open);
  }

  // Scroll suave para todos los enlaces internos (#seccion)
  $(document).on("click", 'a[href^="#"]', function (event) {
    const target = $(this).attr("href");
    if (target.length < 2 || !$(target).length) return;
    event.preventDefault();
    toggleMenu(false);
    const top = $(target).offset().top - $header.outerHeight() + 1;
    $("html, body").stop().animate({ scrollTop: top }, 600);
  });

  // Cerrar el menú con la tecla Escape
  $(document).on("keydown", function (event) {
    if (event.key === "Escape" && $nav.hasClass("is-open")) toggleMenu(false);
  });

  // Al hacer scroll: sombra en la cabecera, enlace activo y botón "volver arriba"
  const $sections = $("main > section");
  $(window).on("scroll", onScroll);
  onScroll();

  function onScroll() {
    const scrollTop = $(window).scrollTop();
    $header.toggleClass("is-scrolled", scrollTop > 10);
    $("#back-to-top").toggleClass("is-visible", scrollTop > 600);

    let current = "inicio";
    $sections.each(function () {
      if ($(this).offset().top - $header.outerHeight() - 120 <= scrollTop) {
        current = this.id;
      }
    });
    $nav.find("a").removeClass("is-active").filter(`[href="#${current}"]`).addClass("is-active");
  }

  /* =======================================================
     2b. MODO OSCURO (jQuery + localStorage)
     ======================================================= */
  const $html = $("html");
  const $themeToggle = $("#theme-toggle");

  function updateThemeButton() {
    const dark = $html.hasClass("theme-dark");
    $themeToggle.attr({
      "aria-pressed": dark,
      "aria-label": dark ? "Activar modo claro" : "Activar modo oscuro"
    });
  }
  updateThemeButton();

  $themeToggle.on("click", function () {
    $html.toggleClass("theme-dark");
    const theme = $html.hasClass("theme-dark") ? "dark" : "light";
    try {
      localStorage.setItem("heroommate-theme", theme);
    } catch (e) {
      /* sin localStorage el modo dura hasta recargar */
    }
    updateThemeButton();
  });

  /* =======================================================
     3. LIBRERÍAS DE TERCEROS
     ======================================================= */

  // AOS: animaciones al aparecer en pantalla
  if (window.AOS) {
    AOS.init({ duration: 700, once: true, offset: 60 });
  }

  // Typed.js: texto que se escribe, se borra y vuelve a salir
  if (window.Typed) {
    new Typed("#typed", {
      strings: [
        "Encuentra un compi que pague la luz a tiempo.",
        "Encuentra un compi que no se coma tu yogur.",
        "Encuentra un compi que vuele a por la compra.",
        "Encuentra un compi que controle el clima. ❄️"
      ],
      typeSpeed: 45,
      backSpeed: 25,
      backDelay: 1600,
      loop: true
    });
  } else {
    $("#typed").text("Encuentra un compi que controle el clima.");
  }

  /* =======================================================
     4. CARGA INICIAL DE DATOS
     ======================================================= */

  loadInitialData();

  function loadInitialData() {
    // Mientras llegan los datos, mostramos el estado de carga
    showLoading($deck, "Buscando inquilinos…");
    showLoading($grid, "Cargando personajes…");
    $swipeActions.addClass("is-disabled");

    fetchAllHeroes()
      .then(function (heroes) {
        state.heroes = heroes;
        fillPublisherSelect();

        // ¿Ya habías elegido personaje en otra visita?
        const saved = heroes.find((h) => h.id === getSavedUserId());
        if (saved) setUser(saved);
        else if ($("#picker").prop("hidden")) openPicker();
        else renderPickerResults();
      })
      .catch(function (error) {
        console.error(error);
        showError($("#picker-results"), "No hemos podido cargar los personajes.", loadInitialData);
        showError($deck, "No hemos podido conectar con la Superhero API.", loadInitialData);
        showError($grid, "No hemos podido cargar los personajes.", loadInitialData);
        $resultsInfo.text("");
      });
  }


  // El selector de editoriales se rellena con las editoriales que trae la API
  function fillPublisherSelect() {
    const counts = {};
    state.heroes.forEach(function (hero) {
      const name = publisherName(hero);
      counts[name] = (counts[name] || 0) + 1;
    });

    // Editoriales con 4 o más personajes van solas; el resto, en "Otras"
    const main = Object.keys(counts)
      .filter((name) => counts[name] >= 4 && name !== "Editorial desconocida")
      .sort((a, b) => counts[b] - counts[a]);

    const $select = $("#search-publisher");
    main.forEach(function (name) {
      $select.append($("<option>").val(name).text(`${name} (${counts[name]})`));
    });
    $select.append($("<option>").val("others").text("Otras editoriales"));
    $select.data("main-publishers", main);
  }

  /* =======================================================
     5. SWIPE
     ======================================================= */

  // Cambiar el bando buscado vuelve a crear el mazo
  $("#swipe-alignment").on("change", buildDeck);
  $("#swipe-filter").on("submit", (e) => e.preventDefault());

  function buildDeck() {
    if (!state.heroes.length) return;
    const wanted = $("#swipe-alignment").val();
    const matchedIds = state.matches.map((m) => m.id);
    const myId = state.user ? state.user.id : null;

    state.deck = shuffle(
      state.heroes.filter(function (hero) {
        const okAlignment = wanted === "all" || hero.biography.alignment === wanted;
        return okAlignment && hero.id !== myId && !matchedIds.includes(hero.id) && !state.likes.includes(hero.id);
      })
    );
    state.deckIndex = 0;
    renderSwipeCard();
  }

  function currentCard() {
    return state.deck[state.deckIndex];
  }

  function renderSwipeCard() {
    const hero = currentCard();

    if (!hero) {
      $swipeActions.addClass("is-disabled");
      $deck.html(`
        <div class="state state-empty">
          <p class="state-title">¡Has visto a todos!</p>
          <p>No quedan más inquilinos de este bando.</p>
          <button type="button" class="btn btn-primary" id="btn-restart-deck">Volver a empezar</button>
        </div>`);
      return;
    }

    $swipeActions.removeClass("is-disabled");
    const align = alignmentInfo(hero.biography.alignment);
    const compat = compatibility(hero.powerstats, hero.biography.alignment);
    const next = state.deck[state.deckIndex + 1];

    $deck.html(`
      ${next ? '<div class="swipe-card swipe-card-next" aria-hidden="true"></div>' : ""}
      <article class="swipe-card ${alignClass(hero.biography.alignment)}" id="swipe-card" aria-label="${escapeHTML(hero.name)}">
        <span class="stamp stamp-yes" aria-hidden="true">Like</span>
        <span class="stamp stamp-no" aria-hidden="true">Nope</span>
        <div class="swipe-media">
          <img src="${heroImage(hero, "lg")}" alt="${escapeHTML(hero.name)}" draggable="false">
          <span class="compat-pill">${compat}% compatible</span>
        </div>
        <div class="swipe-info">
          <h3>${escapeHTML(hero.name)}</h3>
          <p class="swipe-pub">${escapeHTML(publisherName(hero))}</p>
          <ul class="tag-list">
            <li class="tag ${align.className}">${align.label}</li>
            <li class="tag">${escapeHTML(publisherName(hero))}</li>
            <li class="tag tag-compat">${compat}% compatible</li>
          </ul>
          <p class="swipe-quote">“${roommateTag(hero.powerstats)}”</p>
        </div>
      </article>
      <p class="sr-only">Tarjeta ${state.deckIndex + 1} de ${state.deck.length}</p>`);

    fixBrokenImages($deck);
    enableDrag($("#swipe-card"));
  }

  $deck.on("click", "#btn-restart-deck", buildDeck);

  // Botones redondos
  $("#btn-reject").on("click", () => swipe("left"));
  $("#btn-match").on("click", () => swipe("right"));
  $("#btn-info").on("click", function () {
    if (currentCard()) openDetail(currentCard().id);
  });

  // Flechas del teclado (solo si la sección swipe está a la vista)
  $(document).on("keydown", function (event) {
    if ($(event.target).is("input, select, textarea") || !$modal.prop("hidden") || !$matchModal.prop("hidden") || !$("#picker").prop("hidden")) return;
    if (!isInViewport(document.getElementById("swipe")) || !currentCard()) return;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      swipe("left");
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      swipe("right");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openDetail(currentCard().id);
    }
  });

  // Saca la tarjeta por un lado y pasa a la siguiente
  let swiping = false;
  function swipe(direction) {
    const hero = currentCard();
    const $card = $("#swipe-card");
    if (!hero || swiping) return;
    swiping = true;

    if (direction === "right") sendLike(hero);

    $card.addClass(direction === "right" ? "is-out-right" : "is-out-left");
    setTimeout(function () {
      state.deckIndex++;
      swiping = false;
      renderSwipeCard();
    }, 350);
  }

  // Arrastrar la tarjeta con ratón o dedo (Pointer Events + jQuery)
  function enableDrag($card) {
    let startX = 0;
    let deltaX = 0;
    let dragging = false;
    const LIMIT = 110; // píxeles que hay que arrastrar para decidir

    $card.on("pointerdown", function (event) {
      dragging = true;
      startX = event.clientX;
      deltaX = 0;
      $card.addClass("is-dragging");
      this.setPointerCapture(event.pointerId);
    });

    $card.on("pointermove", function (event) {
      if (!dragging) return;
      deltaX = event.clientX - startX;
      $card.css("transform", `translateX(${deltaX}px) rotate(${deltaX / 15}deg)`);
      $card.find(".stamp-yes").css("opacity", Math.max(0, deltaX / LIMIT));
      $card.find(".stamp-no").css("opacity", Math.max(0, -deltaX / LIMIT));
    });

    $card.on("pointerup pointercancel", function () {
      if (!dragging) return;
      dragging = false;
      $card.removeClass("is-dragging").css("transform", "");
      $card.find(".stamp").css("opacity", "");

      if (deltaX > LIMIT) swipe("right");
      else if (deltaX < -LIMIT) swipe("left");
    });
  }

  /* =======================================================
     6. EXPLORAR
     ======================================================= */

  // Validación del buscador + nueva petición a la API
  $("#search-form").on("submit", function (event) {
    event.preventDefault();
    const name = $.trim($("#search-name").val());
    const $error = $("#search-error");

    // Validación con jQuery: si escribes algo, mínimo 2 letras y sin símbolos raros
    if (name.length === 1) {
      $error.text("Escribe al menos 2 letras.");
      $("#search-name").addClass("is-invalid").trigger("focus");
      return;
    }
    if (name && !/^[\p{L}\p{N}\s.'\-]+$/u.test(name)) {
      $error.text("Usa solo letras, números, espacios, puntos o guiones.");
      $("#search-name").addClass("is-invalid").trigger("focus");
      return;
    }
    $error.text("");
    $("#search-name").removeClass("is-invalid");

    // La API no tiene endpoint de búsqueda, así que pedimos de nuevo el listado
    // (siempre actualizado) y filtramos aquí los resultados.
    showLoading($grid, "Buscando…");
    $resultsInfo.text("");
    $loadMore.prop("hidden", true);

    fetchAllHeroes()
      .then(function (heroes) {
        state.heroes = heroes;
        applySearch(heroes);
      })
      .catch(function (error) {
        console.error(error);
        showError($grid, "La búsqueda ha fallado. Revisa tu conexión.", () => $("#search-form").trigger("submit"));
      });
  });

  // Quitar el error mientras se escribe
  $("#search-name").on("input", function () {
    $(this).removeClass("is-invalid");
    $("#search-error").text("");
  });

  // Aplica nombre, editorial y orden a la lista que llega de la API
  function applySearch(heroes) {
    const name = $.trim($("#search-name").val()).toLowerCase();
    const publisher = $("#search-publisher").val();
    const order = $("#search-order").val();
    const mainPublishers = $("#search-publisher").data("main-publishers") || [];

    let results = heroes.filter(function (hero) {
      const fullName = cleanValue(hero.biography.fullName, "").toLowerCase();
      const okName = !name || hero.name.toLowerCase().includes(name) || fullName.includes(name);

      const pub = publisherName(hero);
      let okPublisher = true;
      if (publisher === "others") okPublisher = !mainPublishers.includes(pub);
      else if (publisher !== "all") okPublisher = pub === publisher;

      return okName && okPublisher;
    });

    results.sort(function (a, b) {
      if (order === "za") return b.name.localeCompare(a.name, "es");
      if (order === "compat") {
        return (
          compatibility(b.powerstats, b.biography.alignment) - compatibility(a.powerstats, a.biography.alignment)
        );
      }
      return a.name.localeCompare(b.name, "es");
    });

    state.results = results;
    state.visible = 0;
    $grid.empty();
    renderMoreResults();
  }

  // Pestañas por bando: filtran los resultados ya cargados
  $(".tab[data-alignment]").on("click", function () {
    $(".tab[data-alignment]").removeClass("is-active").attr("aria-pressed", "false");
    $(this).addClass("is-active").attr("aria-pressed", "true");
    state.tab = $(this).data("alignment");
    if (!state.heroes.length) return;
    state.visible = 0;
    $grid.empty();
    renderMoreResults();
  });

  function filteredByTab() {
    if (state.tab === "all") return state.results;
    return state.results.filter((hero) => hero.biography.alignment === state.tab);
  }

  // Pinta las siguientes 12 tarjetas
  function renderMoreResults() {
    const list = filteredByTab();

    if (!list.length) {
      const name = $.trim($("#search-name").val());
      $grid.html(`
        <div class="state state-empty">
          <p class="state-title">Sin resultados</p>
          <p>No hay ningún inquilino${name ? ` que se llame «${escapeHTML(name)}»` : ""} con esos filtros.</p>
          <button type="button" class="btn btn-secondary" id="btn-reset-search">Limpiar filtros</button>
        </div>`);
      $resultsInfo.text("0 resultados");
      $loadMore.prop("hidden", true);
      return;
    }

    const slice = list.slice(state.visible, state.visible + PAGE_SIZE);
    const $cards = $(slice.map(cardHTML).join(""));
    $cards.hide();
    $grid.append($cards);
    $cards.fadeIn(400);
    fixBrokenImages($cards);

    state.visible += slice.length;
    $resultsInfo.text(`Mostrando ${state.visible} de ${list.length} inquilinos`);
    $loadMore.prop("hidden", state.visible >= list.length);
  }

  $loadMore.on("click", renderMoreResults);

  $grid.on("click", "#btn-reset-search", function () {
    $("#search-name").val("");
    $("#search-publisher").val("all");
    $("#search-order").val("az");
    $('.tab[data-alignment="all"]').trigger("click");
    $("#search-form").trigger("submit");
  });

  // HTML de una tarjeta (se usa en Explorar y en Mis matches)
  function cardHTML(hero) {
    const align = alignmentInfo(hero.biography.alignment);
    const compat = compatibility(hero.powerstats, hero.biography.alignment);
    const matched = isMatched(hero.id);

    return `
      <article class="hero-card ${alignClass(hero.biography.alignment)}" data-id="${hero.id}">
        <div class="card-media">
          <img src="${heroImage(hero, "md")}" alt="${escapeHTML(hero.name)}" loading="lazy" width="320" height="480">
          <span class="tag ${align.className} card-tag">${align.label}</span>
        </div>
        <div class="card-body">
          <h3>${escapeHTML(hero.name)}</h3>
          <p class="card-meta">${align.label} · ${escapeHTML(publisherName(hero))}</p>
          <div class="compat">
            <div class="compat-bar" role="img" aria-label="${compat}% compatible">
              <span style="width: ${compat}%"></span>
            </div>
            <span class="compat-value">${compat}%</span>
          </div>
          <div class="card-actions">
            <button type="button" class="btn btn-small btn-secondary" data-open-detail="${hero.id}">Ver ficha</button>
            <button type="button" class="heart-btn${matched ? " is-matched" : ""}${isLiked(hero.id) ? " is-liked" : ""}" data-toggle-match="${hero.id}"
              aria-pressed="${matched}" aria-label="${escapeHTML(heartLabel(hero.id, hero.name))}">♥</button>
          </div>
        </div>
      </article>`;
  }

  // Tarjeta grande de "Mis matches": compatibilidad explicada y datos de piso
  function matchCardHTML(hero, compat) {
    const align = alignmentInfo(hero.biography.alignment);
    const work = hero.work || {};
    const con = hero.connections || {};
    const reasons = compatibilityDetails(hero.powerstats, hero.biography.alignment, hero.name).reasons.slice(0, 3);
    const first = (text, fallback) =>
      cleanValue(text, fallback).split(/[;,]/)[0].replace(/\(.*?\)|"/g, "").replace(/^\s*(currently|formerly)\s+/i, "").trim() || fallback;

    return `
      <article class="match-card ${alignClass(hero.biography.alignment)}" data-id="${hero.id}">
        <div class="match-card-media">
          <img src="${heroImage(hero, "md")}" alt="${escapeHTML(hero.name)}" loading="lazy" width="320" height="480">
          <span class="match-card-compat">${compat}%</span>
        </div>
        <div class="match-card-body">
          <h3>${escapeHTML(hero.name)}</h3>
          <p class="card-meta">${escapeHTML(cleanValue(hero.biography.fullName, "Nombre real desconocido"))} · ${align.label}</p>
          <p class="match-card-verdict">${compatVerdict(compat)}</p>
          <ul class="reasons reasons-small">
            ${reasons.map((r) => `<li class="${r.good ? "is-good" : "is-bad"}"><span aria-hidden="true">${r.good ? "✓" : "✗"}</span> ${escapeHTML(r.text)}</li>`).join("")}
          </ul>
          <dl class="mini-facts">
            <dt>Trabajo</dt><dd>${escapeHTML(first(work.occupation, "En paro"))}</dd>
            <dt>Vive en</dt><dd>${escapeHTML(first(work.base, "Desconocido"))}</dd>
            <dt>Grupo</dt><dd>${escapeHTML(first(con.groupAffiliation, "Va por libre"))}</dd>
          </dl>
          <div class="card-actions">
            <button type="button" class="btn btn-small btn-primary" data-open-detail="${hero.id}">Ficha completa</button>
            <button type="button" class="heart-btn is-matched" data-toggle-match="${hero.id}"
              aria-pressed="true" aria-label="${escapeHTML(heartLabel(hero.id, hero.name))}">♥</button>
          </div>
        </div>
      </article>`;
  }

  // Abrir ficha y match desde cualquier tarjeta (delegación de eventos)
  $(document).on("click", "[data-open-detail]", function () {
    openDetail(Number($(this).data("open-detail")));
  });

  $(document).on("click", "[data-toggle-match]", function () {
    const id = Number($(this).data("toggle-match"));
    const hero = findHero(id);
    if (!hero) return;
    if (isMatched(id)) removeMatch(id);
    else if (isLiked(id)) showToast(`Ya le diste like a ${hero.name}. Toca esperar su respuesta…`);
    else sendLike(hero);
  });

  /* =======================================================
     7. FICHA DE DETALLE (ventana modal)
     ======================================================= */
  let lastFocus = null;

  function openDetail(id) {
    const hero = findHero(id);
    if (!hero) return;

    lastFocus = document.activeElement;
    $modal.prop("hidden", false);
    $("body").addClass("modal-open");
    $modal.find(".modal-dialog").hide().fadeIn(200).scrollTop(0).trigger("focus");

    showLoading($modalBody, `Cargando la ficha de ${hero.name}…`);

    // Nueva petición a la API: biografía + estadísticas del personaje
    Promise.all([fetchBiography(id), fetchPowerstats(id)])
      .then(function ([biography, powerstats]) {
        renderDetail(hero, biography, powerstats);
      })
      .catch(function (error) {
        console.error(error);
        showError($modalBody, "No hemos podido cargar la ficha.", () => openDetail(id));
      });
  }

  let lastDetail = null; // última ficha pintada (para repintarla si hay match)

  function renderDetail(hero, bio, powerstats) {
    lastDetail = { hero: hero, bio: bio, powerstats: powerstats };
    const align = alignmentInfo(bio.alignment);
    const compat = compatibility(powerstats, bio.alignment);
    const details = compatibilityDetails(powerstats, bio.alignment, hero.name);
    const matched = isMatched(hero.id);
    const isMe = state.user && state.user.id === hero.id;

    // Estadísticas: tus barras al lado de las suyas
    const statsHTML = details.stats
      .map(function (s) {
        return `
          <li>
            <span class="stat-name">${s.name}</span>
            <span class="stat-pair">
              ${state.user && !isMe ? `<span class="stat-bar stat-mine" title="Tú: ${s.mine}"><span style="width: ${s.mine}%"></span></span>` : ""}
              <span class="stat-bar"><span style="width: ${s.theirs}%"></span></span>
            </span>
            <span class="stat-value">${state.user && !isMe ? `<span class="stat-mine-value">${s.mine}</span> ` : ""}${s.theirs}</span>
          </li>`;
      })
      .join("");

    const reasonsHTML = details.reasons
      .map((r) => `<li class="${r.good ? "is-good" : "is-bad"}"><span aria-hidden="true">${r.good ? "✓" : "✗"}</span> ${escapeHTML(r.text)}</li>`)
      .join("");

    const matchInfo = fullInfoHTML(hero);

    const lockedInfo = `
      <div class="locked">
        <p class="locked-title"><span aria-hidden="true">🔒</span> Ficha completa bloqueada</p>
        <p>Haz match con ${escapeHTML(hero.name)} para ver su apariencia, su trabajo, dónde vive, sus grupos y su familia.</p>
      </div>`;

    $modalBody.html(`
      <div class="detail ${alignClass(bio.alignment)}">
        <div class="detail-media" style="--photo: url('${heroImage(hero, "lg")}')">
          <img src="${heroImage(hero, "lg")}" alt="${escapeHTML(hero.name)}">
          <span class="compat-pill">${compat}% compatible</span>
        </div>
        <div class="detail-info">
          <h2 id="modal-title">${escapeHTML(hero.name)}</h2>
          <p class="detail-fullname">${escapeHTML(cleanValue(bio.fullName, "Nombre real desconocido"))}</p>
          <ul class="tag-list">
            <li class="tag ${align.className}">${align.label}</li>
            <li class="tag">${escapeHTML(cleanValue(bio.publisher, "Editorial desconocida"))}</li>
            ${matched ? '<li class="tag tag-compat">♥ Match</li>' : ""}
          </ul>
          <p class="swipe-quote">“${roommateTag(powerstats)}”</p>

          ${state.user && !isMe ? `
          <section class="compat-box" aria-label="Vuestra compatibilidad">
            <p class="compat-big"><span>${compat}%</span> ${compatVerdict(compat)}</p>
            <ul class="reasons">${reasonsHTML}</ul>
          </section>` : ""}

          <h3>Estadísticas</h3>
          ${state.user && !isMe ? `<p class="stats-legend"><span class="legend-mine"></span> ${escapeHTML(state.user.name)} (tú) <span class="legend-theirs"></span> ${escapeHTML(hero.name)}</p>` : ""}
          <ul class="stats">${statsHTML}</ul>

          <h3>Biografía</h3>
          <dl class="bio">${infoRows([
            ["Alias", cleanValue(bio.aliases, "Sin alias")],
            ["Alter egos", cleanValue(bio.alterEgos, "Ninguno")],
            ["Lugar de nacimiento", cleanValue(bio.placeOfBirth)],
            ["Primera aparición", cleanValue(bio.firstAppearance)]
          ])}</dl>

          ${matched || isMe ? matchInfo : lockedInfo}

          <button type="button" class="btn ${matched || isLiked(hero.id) ? "btn-ghost" : "btn-primary"} btn-block" data-toggle-match="${hero.id}">
            ${detailButtonText(hero.id)}
          </button>
        </div>
      </div>`);

    fixBrokenImages($modalBody);
    // Las barras se animan desde 0 con jQuery
    $modalBody.find(".stat-bar > span").each(function () {
      const width = this.style.width;
      $(this).css("width", 0).animate({ width: width }, 700);
    });
  }

  // Lista "dato: valor" sin repetir código
  function infoRows(list) {
    return list.map(([label, value]) => `<dt>${label}</dt><dd>${escapeHTML(value)}</dd>`).join("");
  }

  // Apariencia, trabajo y conexiones (ficha de match y tu ficha)
  function fullInfoHTML(hero) {
    const app = hero.appearance || {};
    const work = hero.work || {};
    const con = hero.connections || {};
    return `
      <h3>Apariencia</h3>
      <dl class="bio">${infoRows([
        ["Género", translateGender(app.gender)],
        ["Raza", cleanValue(app.race)],
        ["Altura", cleanValue(app.height && app.height[1])],
        ["Peso", cleanValue(app.weight && app.weight[1])],
        ["Ojos", cleanValue(app.eyeColor)],
        ["Pelo", cleanValue(app.hairColor)]
      ])}</dl>

      <h3>Trabajo y casa</h3>
      <dl class="bio">${infoRows([
        ["Trabajo", cleanValue(work.occupation, "En paro (pero con poderes)")],
        ["Dónde vive", cleanValue(work.base, "Sin domicilio conocido")]
      ])}</dl>

      <h3>Conexiones</h3>
      <dl class="bio">${infoRows([
        ["Grupos", cleanValue(con.groupAffiliation, "Va por libre")],
        ["Familia", cleanValue(con.relatives, "No se le conoce familia")]
      ])}</dl>`;
  }

  /* ---------- Tu ficha de personalidad (al pulsar tu usuario) ---------- */
  const PERSONALITY = {
    intelligence: "Cerebrito: planifica hasta la compra de la semana",
    strength: "Fuerza bruta: abre todos los botes de la cocina",
    speed: "Culo inquieto: nunca está quieto en casa",
    durability: "Lo aguanta todo: ni frío, ni calor, ni ruido",
    power: "Energía a tope: llena el piso de vida (y de chispas)",
    combat: "Competitivo: convierte fregar en una pelea"
  };
  const SIDE_TEXT = {
    good: "Héroe: pone normas en casa y además las cumple",
    bad: "Villano: las normas de la casa las pone él",
    neutral: "Neutral: va a su aire y no se mete en líos"
  };

  function openProfile() {
    if (!state.user) {
      openPicker();
      return;
    }
    lastFocus = document.activeElement;
    $modal.prop("hidden", false);
    $("body").addClass("modal-open");
    $modal.find(".modal-dialog").hide().fadeIn(200).scrollTop(0).trigger("focus");
    renderProfile(state.user);
  }

  function savedTest() {
    try {
      const test = JSON.parse(localStorage.getItem(TEST_KEY));
      return test && state.user && test.id === state.user.id ? test : null;
    } catch (e) {
      return null;
    }
  }

  function renderProfile(hero) {
    lastDetail = null;
    const bio = hero.biography || {};
    const p = hero.powerstats || {};
    const align = alignmentInfo(bio.alignment);
    const test = savedTest();

    // Punto fuerte y punto flojo según sus estadísticas
    const byValue = STAT_KEYS.slice().sort((a, b) => stat(p[b]) - stat(p[a]));
    const strong = byValue[0];
    const weak = byValue[byValue.length - 1];

    // Tu compi ideal: el personaje más compatible contigo
    let ideal = null;
    let idealCompat = 0;
    state.heroes.forEach(function (other) {
      if (other.id === hero.id) return;
      const c = compatibility(other.powerstats, other.biography.alignment);
      if (c > idealCompat) {
        idealCompat = c;
        ideal = other;
      }
    });

    const statsHTML = STAT_KEYS.map(function (key) {
      const value = stat(p[key]);
      return `
        <li>
          <span class="stat-name">${STAT_NAMES[key]}</span>
          <span class="stat-bar"><span style="width: ${value}%"></span></span>
          <span class="stat-value">${value}</span>
        </li>`;
    }).join("");

    $modalBody.html(`
      <div class="detail ${alignClass(bio.alignment)}">
        <div class="detail-media" style="--photo: url('${heroImage(hero, "lg")}')">
          <img src="${heroImage(hero, "lg")}" alt="${escapeHTML(hero.name)}">
          <span class="compat-pill">Tú</span>
        </div>
        <div class="detail-info">
          <p class="chosen-label">Tu ficha de personalidad</p>
          <h2 id="modal-title">${escapeHTML(hero.name)}</h2>
          <p class="detail-fullname">${escapeHTML(cleanValue(bio.fullName, "Nombre real desconocido"))}</p>
          <ul class="tag-list">
            <li class="tag ${align.className}">${align.label}</li>
            <li class="tag">${escapeHTML(publisherName(hero))}</li>
          </ul>
          <p class="swipe-quote">“${roommateTag(p)}”</p>

          <dl class="profile-numbers">
            <div><dt>Matches</dt><dd>${state.matches.length}</dd></div>
            <div><dt>Likes en espera</dt><dd>${state.likes.length}</dd></div>
            <div><dt>Afinidad del test</dt><dd>${test ? `${test.affinity}%` : "—"}</dd></div>
          </dl>

          <h3>Tu personalidad</h3>
          <ul class="profile-traits">
            <li><strong>Tu punto fuerte</strong> ${PERSONALITY[strong]}</li>
            <li><strong>Tu punto flojo</strong> ${STAT_NAMES[weak]} (${stat(p[weak])} sobre 100)</li>
            <li><strong>Tu bando</strong> ${SIDE_TEXT[bio.alignment] || SIDE_TEXT.neutral}</li>
            <li><strong>Tu compi ideal</strong> ${ideal ? `${escapeHTML(ideal.name)} (${idealCompat}% compatible)` : "Aún por descubrir"}</li>
          </ul>
          ${test ? "" : '<p class="stats-legend">Elegiste este personaje a mano, sin el test.</p>'}

          <h3>Tus estadísticas</h3>
          <ul class="stats">${statsHTML}</ul>

          <h3>Biografía</h3>
          <dl class="bio">${infoRows([
            ["Alias", cleanValue(bio.aliases, "Sin alias")],
            ["Alter egos", cleanValue(bio.alterEgos, "Ninguno")],
            ["Lugar de nacimiento", cleanValue(bio.placeOfBirth)],
            ["Primera aparición", cleanValue(bio.firstAppearance)]
          ])}</dl>

          ${fullInfoHTML(hero)}

          <div class="profile-actions">
            ${ideal ? `<button type="button" class="btn btn-primary" data-open-detail="${ideal.id}">Ver a tu compi ideal</button>` : ""}
            <button type="button" class="btn btn-ghost" id="btn-change-user">Cambiar de personaje</button>
          </div>
        </div>
      </div>`);

    fixBrokenImages($modalBody);
    $modalBody.find(".stat-bar > span").each(function () {
      const width = this.style.width;
      $(this).css("width", 0).animate({ width: width }, 700);
    });
  }

  // Cambiar de personaje: se abre la búsqueda (el test solo se hace al registrarse)
  $modalBody.on("click", "#btn-change-user", function () {
    closeDetail();
    setTimeout(() => openPicker("search"), 180);
  });

  function translateGender(gender) {
    return { Male: "Masculino", Female: "Femenino" }[gender] || "Desconocido";
  }

  function closeDetail() {
    if ($modal.prop("hidden")) return;
    $modal.find(".modal-dialog").fadeOut(150, function () {
      $modal.prop("hidden", true);
      if ($matchModal.prop("hidden")) $("body").removeClass("modal-open");
      if (lastFocus) lastFocus.focus();
    });
  }

  $modal.on("click", "[data-close-modal]", closeDetail);
  $(document).on("keydown", function (event) {
    if ($modal.prop("hidden") || !$matchModal.prop("hidden")) return;
    if (event.key === "Escape") closeDetail();

    // Mantener el foco dentro de la ventana modal al usar Tab
    if (event.key === "Tab") {
      const $focusable = $modal.find("button, a[href]").filter(":visible");
      const first = $focusable.first()[0];
      const last = $focusable.last()[0];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  /* =======================================================
     8. MATCHES (localStorage)
     ======================================================= */

  // Cada personaje guarda sus propios matches y likes
  function userKey(base) {
    return `${base}-${state.user ? state.user.id : "nadie"}`;
  }

  function loadMatches() {
    try {
      return JSON.parse(localStorage.getItem(userKey(STORAGE_KEY))) || [];
    } catch (e) {
      return [];
    }
  }

  function saveMatches() {
    try {
      localStorage.setItem(userKey(STORAGE_KEY), JSON.stringify(state.matches));
    } catch (e) {
      /* si el navegador no deja guardar, la web sigue funcionando */
    }
  }

  function loadLikes() {
    try {
      return JSON.parse(localStorage.getItem(userKey(LIKES_KEY))) || [];
    } catch (e) {
      return [];
    }
  }

  function saveLikes() {
    try {
      localStorage.setItem(userKey(LIKES_KEY), JSON.stringify(state.likes));
    } catch (e) {
      /* sin localStorage los likes duran hasta recargar */
    }
  }

  function isLiked(id) {
    return state.likes.includes(id);
  }

  /**
   * Dar like NO siempre es match: el personaje "decide".
   * La probabilidad sale de la compatibilidad (entre un 10 % y un 85 %),
   * así que con los más compatibles es más fácil, pero nunca seguro.
   */
  function sendLike(hero) {
    if (isMatched(hero.id) || isLiked(hero.id)) return;
    const compat = compatibility(hero.powerstats, hero.biography.alignment);
    const chance = Math.min(0.85, Math.max(0.1, compat / 100));

    if (Math.random() < chance) {
      addMatch(hero);
    } else {
      state.likes.push(hero.id);
      saveLikes();
      renderMatches();
      refreshMatchButtons(hero.id);
      showToast(`${hero.name} ha visto tu like… pero no hay match. ¡A por el siguiente!`);
    }
  }

  function heartLabel(id, name) {
    if (isMatched(id)) return `Quitar match con ${name}`;
    if (isLiked(id)) return `Like enviado a ${name}`;
    return `Dar like a ${name}`;
  }

  function detailButtonText(id) {
    if (isMatched(id)) return "Quitar de mis matches";
    if (isLiked(id)) return "Like enviado · sin match";
    return "♥ Dar like";
  }

  function isMatched(id) {
    return state.matches.some((m) => m.id === id);
  }

  function addMatch(hero) {
    if (isMatched(hero.id)) return;
    state.matches.unshift(hero);
    saveMatches();
    renderMatches();
    refreshMatchButtons(hero.id);
    showMatchCelebration(hero);
  }

  function removeMatch(id) {
    const hero = findHero(id);
    state.matches = state.matches.filter((m) => m.id !== id);
    saveMatches();
    renderMatches();
    refreshMatchButtons(id);
    if (hero) showToast(`Has deshecho el match con ${hero.name}.`);
  }

  // Actualiza los corazones y el botón de la ficha abierta
  function refreshMatchButtons(id) {
    const matched = isMatched(id);
    const hero = findHero(id);
    const name = hero ? hero.name : "";

    $(`.heart-btn[data-toggle-match="${id}"]`)
      .toggleClass("is-matched", matched)
      .toggleClass("is-liked", isLiked(id))
      .attr({
        "aria-pressed": matched,
        "aria-label": heartLabel(id, name)
      });

    // Si la ficha de este personaje está abierta, se repinta (el match desbloquea info)
    if (!$modal.prop("hidden") && lastDetail && lastDetail.hero.id === id && $modalBody.find(".detail").length) {
      const scroll = $modal.find(".modal-dialog").scrollTop();
      renderDetail(lastDetail.hero, lastDetail.bio, lastDetail.powerstats);
      $modal.find(".modal-dialog").scrollTop(scroll);
      return;
    }

    $modalBody
      .find(`.btn[data-toggle-match="${id}"]`)
      .toggleClass("btn-primary", !matched && !isLiked(id))
      .toggleClass("btn-ghost", matched || isLiked(id))
      .text(detailButtonText(id));
  }

  /* ---------- Ventana «¡Es un match!» con confeti ---------- */
  let matchFocus = null;

  function showMatchCelebration(hero) {
    const compat = compatibility(hero.powerstats, hero.biography.alignment);
    matchFocus = document.activeElement;

    $("#match-photo")
      .attr("class", `match-photo ${alignClass(hero.biography.alignment)}`)
      .html(`<img src="${heroImage(hero, "md")}" alt="${escapeHTML(hero.name)}"><span class="match-heart" aria-hidden="true">♥</span>`);
    fixBrokenImages($("#match-photo"));
    $("#match-text").html(`<strong>${escapeHTML(state.user ? state.user.name : "Tú")}</strong> y <strong>${escapeHTML(hero.name)}</strong> sois <strong>${compat}%</strong> compatibles.<br>${compatVerdict(compat)}.`);
    const reasons = compatibilityDetails(hero.powerstats, hero.biography.alignment, hero.name).reasons;
    $("#match-reasons").html(
      reasons.map((r) => `<li class="${r.good ? "is-good" : "is-bad"}"><span aria-hidden="true">${r.good ? "✓" : "✗"}</span> ${escapeHTML(r.text)}</li>`).join("")
    );
    $("#btn-match-detail").data("id", hero.id);

    launchConfetti();
    $matchModal.prop("hidden", false);
    $("body").addClass("modal-open");
    $matchModal.find(".match-box").hide().fadeIn(200);
    $("#btn-keep-swiping").trigger("focus");
  }

  function closeMatchCelebration() {
    if ($matchModal.prop("hidden")) return;
    $matchModal.prop("hidden", true);
    $("#confetti").empty();
    if ($modal.prop("hidden")) $("body").removeClass("modal-open");
    if (matchFocus && document.body.contains(matchFocus)) matchFocus.focus();
  }

  // Crea trocitos de papel de colores con posición, retraso y giro al azar
  function launchConfetti() {
    const colors = ["#f6c445", "#d64933", "#2f6fd6", "#bbd3eb", "#2f8f5b", "#ffffff"];
    let pieces = "";
    for (let i = 0; i < 90; i++) {
      const left = Math.random() * 100;
      const delay = Math.random() * 0.6;
      const duration = 1.8 + Math.random() * 1.6;
      const color = colors[i % colors.length];
      const turn = Math.round(Math.random() * 360);
      pieces += `<span style="left: ${left}%; background: ${color}; animation-delay: ${delay}s; animation-duration: ${duration}s; transform: rotate(${turn}deg)"></span>`;
    }
    $("#confetti").html(pieces);
  }

  $matchModal.on("click", "[data-close-match]", closeMatchCelebration);
  $("#btn-go-matches").on("click", closeMatchCelebration);
  // Desde la celebración se puede abrir la ficha completa del nuevo compi
  $("#btn-match-detail").on("click", function () {
    const id = $(this).data("id");
    closeMatchCelebration();
    openDetail(id);
  });
  $(document).on("keydown", function (event) {
    if ($matchModal.prop("hidden")) return;
    if (event.key === "Escape") closeMatchCelebration();
    if (event.key === "Tab") {
      // El foco da vueltas entre los botones de la ventana
      event.preventDefault();
      const $buttons = $matchModal.find(".match-actions .btn");
      const step = event.shiftKey ? -1 : 1;
      const next = ($buttons.index(document.activeElement) + step + $buttons.length) % $buttons.length;
      $buttons.eq(next).trigger("focus");
    }
  });

  function renderMatches() {
    const total = state.matches.length;

    // Contador del menú con un pequeño rebote
    $("#match-count")
      .text(total)
      .removeClass("bump")
      .each(function () {
        void this.offsetWidth; // reinicia la animación CSS
      })
      .addClass("bump");

    $("#matches-empty").toggle(total === 0);
    $("#btn-clear-matches").prop("hidden", total === 0 && state.likes.length === 0);
    // Cada match se pinta con su compatibilidad explicada y sus datos de piso
    $matchesGrid.html(
      state.matches.map((hero) => matchCardHTML(hero, compatibility(hero.powerstats, hero.biography.alignment))).join("")
    );
    fixBrokenImages($matchesGrid);
  }

  $("#btn-clear-matches").on("click", function () {
    state.matches = [];
    state.likes = [];
    saveMatches();
    saveLikes();
    renderMatches();
    $(".heart-btn").removeClass("is-matched is-liked").attr("aria-pressed", "false");
    buildDeck();
    showToast("Has borrado tus matches y tus likes. ¡A empezar de cero!");
  });

  /* =======================================================
     8b. ELIGE TU USUARIO (jQuery)
     ======================================================= */
  const $picker = $("#picker");
  const $pickerResults = $("#picker-results");
  const $pickerChosen = $("#picker-chosen");
  let pickerAlignment = "all";
  let pickerCandidate = null; // personaje marcado, aún sin confirmar
  let pickerTestInfo = null; // datos del test si el personaje salió del test
  let pickerFocus = null;

  function getSavedUserId() {
    try {
      return Number(localStorage.getItem(USER_KEY)) || null;
    } catch (e) {
      return null;
    }
  }

  // mode "test": registro al entrar (test + búsqueda)
  // mode "search": cambiar de personaje más tarde (sin repetir el test)
  function openPicker(mode = "test") {
    pickerFocus = document.activeElement;
    pickerCandidate = null;
    $pickerChosen.prop("hidden", true).empty();
    const changing = mode === "search";
    $(".picker-modes").prop("hidden", changing);
    $("#picker-title").text(changing ? "Cambia de personaje" : "Elige tu usuario");
    $(".picker-intro").first().text(
      changing
        ? "Busca otro personaje o deja que el azar decida. Cada personaje guarda sus propios matches."
        : "¿Quién eres tú? Responde 6 preguntas y te asignamos el personaje que más se parece a ti. Si ya lo tienes claro, búscalo o deja que el azar decida."
    );
    setPickerMode(mode);
    if (!changing) startTest();
    $("#picker-close").prop("hidden", !state.user); // solo se puede cerrar si ya tienes personaje
    $picker.prop("hidden", false).hide().fadeIn(250);
    $("body").addClass("modal-open");
    if (state.heroes.length) renderPickerResults();
    else showLoading($pickerResults, "Cargando personajes…");
    if (changing) $("#picker-name").trigger("focus");
    else $("#test-question .test-opt").first().trigger("focus");
  }

  function closePicker() {
    $picker.fadeOut(200, function () {
      $picker.prop("hidden", true);
      if ($modal.prop("hidden") && $matchModal.prop("hidden")) $("body").removeClass("modal-open");
      if (pickerFocus && document.body.contains(pickerFocus)) pickerFocus.focus();
    });
  }

  // Lista de personajes según el nombre escrito y el bando elegido
  function pickerList() {
    const name = $.trim($("#picker-name").val()).toLowerCase();
    return state.heroes.filter(function (hero) {
      const okAlignment = pickerAlignment === "all" || hero.biography.alignment === pickerAlignment;
      const okName = !name || hero.name.toLowerCase().includes(name);
      return okAlignment && okName;
    });
  }

  function renderPickerResults() {
    const name = $.trim($("#picker-name").val());
    let list = pickerList();
    // Sin texto, enseñamos una selección al azar para inspirar
    list = name ? list.slice(0, 12) : shuffle(list).slice(0, 12);

    if (!list.length) {
      $pickerResults.html(`
        <div class="state state-empty">
          <p class="state-title">Nadie se llama así</p>
          <p>Prueba con otro nombre o cambia el bando.</p>
        </div>`);
      return;
    }

    $pickerResults.html(
      list
        .map(function (hero) {
          const align = alignmentInfo(hero.biography.alignment);
          return `
            <button type="button" class="pick ${alignClass(hero.biography.alignment)}" data-pick="${hero.id}">
              <img src="${heroImage(hero, "sm")}" alt="" loading="lazy" width="160" height="240">
              <span class="pick-name">${escapeHTML(hero.name)}</span>
              <span class="tag ${align.className}">${align.label}</span>
            </button>`;
        })
        .join("")
    );
    fixBrokenImages($pickerResults);
  }

  // Ficha corta del personaje marcado, con botón para confirmar
  function showPickerCandidate(hero, test) {
    pickerCandidate = hero;
    pickerTestInfo = test ? { id: hero.id, affinity: test.affinity, profile: testProfile() } : null;
    const align = alignmentInfo(hero.biography.alignment);
    // Si viene del test, explicamos por qué te ha tocado este personaje
    const testHTML = test
      ? `<p class="chosen-affinity"><span>${test.affinity}%</span> de afinidad contigo</p>
         <ul class="reasons reasons-small">${test.reasons.map((r) => `<li class="is-good"><span aria-hidden="true">✓</span> ${escapeHTML(r)}</li>`).join("")}</ul>`
      : "";
    const testButtons = test
      ? `<div class="chosen-more">
           <button type="button" class="btn btn-small btn-secondary" id="btn-test-next">Otro parecido</button>
           <button type="button" class="btn btn-small btn-ghost" id="btn-test-repeat">Repetir test</button>
         </div>`
      : "";
    $pickerChosen
      .html(`
        <div class="chosen ${alignClass(hero.biography.alignment)}">
          <img src="${heroImage(hero, "md")}" alt="${escapeHTML(hero.name)}">
          <div class="chosen-info">
            <p class="chosen-label">${test ? "Te ha tocado…" : "Vas a ser…"}</p>
            <p class="chosen-name">${escapeHTML(hero.name)}</p>
            <ul class="tag-list">
              <li class="tag ${align.className}">${align.label}</li>
              <li class="tag">${escapeHTML(publisherName(hero))}</li>
            </ul>
            ${testHTML || `<p class="swipe-quote">“${roommateTag(hero.powerstats)}”</p>`}
            <button type="button" class="btn btn-primary" id="btn-confirm-user">¡Soy yo, a buscar piso!</button>
            ${testButtons}
          </div>
        </div>`)
      .prop("hidden", false)
      .hide()
      .fadeIn(250);
    fixBrokenImages($pickerChosen);
    $("#btn-confirm-user").trigger("focus");
  }

  // Guarda el personaje y recalcula toda la web con él
  function setUser(hero) {
    state.user = hero;
    setCurrentUser(hero);
    try {
      localStorage.setItem(USER_KEY, hero.id);
    } catch (e) {
      /* sin localStorage hay que elegir en cada visita */
    }
    state.matches = loadMatches();
    state.likes = loadLikes();

    $("#user-chip").prop("hidden", false).find("img").attr({ src: heroImage(hero, "sm"), alt: "" });
    fixBrokenImages($("#user-chip"));
    $("#user-chip-name").text(hero.name);

    // Compatibilidad con Storm en la portada
    const storm = state.heroes.find((h) => h.id === 638);
    if (storm) {
      $("#storm-compat").text(hero.id === 638 ? "¡Eres tú!" : `¡${compatibility(storm.powerstats, storm.biography.alignment)}%!`);
    }

    buildDeck();
    applySearch(state.heroes);
    renderMatches();
  }

  $("#user-chip").on("click", openProfile);
  $("#picker-close").on("click", closePicker);

  // Búsqueda en directo mientras escribes
  let pickerTimer;
  $("#picker-name").on("input", function () {
    clearTimeout(pickerTimer);
    pickerTimer = setTimeout(renderPickerResults, 200);
  });
  $("#picker-form").on("submit", function (event) {
    event.preventDefault();
    const first = pickerList()[0];
    if (first) showPickerCandidate(first);
  });

  // Filtro por bando
  $("[data-picker-alignment]").on("click", function () {
    $("[data-picker-alignment]").removeClass("is-active").attr("aria-pressed", "false");
    $(this).addClass("is-active").attr("aria-pressed", "true");
    pickerAlignment = $(this).data("picker-alignment");
    if (state.heroes.length) renderPickerResults();
  });

  // Elegir de la lista o al azar
  $pickerResults.on("click", "[data-pick]", function () {
    const hero = state.heroes.find((h) => h.id === Number($(this).data("pick")));
    if (hero) showPickerCandidate(hero);
  });

  $("#btn-random").on("click", function () {
    const list = pickerList();
    if (!list.length) return;
    const $btn = $(this).addClass("is-spinning");
    setTimeout(() => $btn.removeClass("is-spinning"), 500);
    showPickerCandidate(list[Math.floor(Math.random() * list.length)]);
  });

  $pickerChosen.on("click", "#btn-confirm-user", function () {
    if (!pickerCandidate) return;
    try {
      if (pickerTestInfo) localStorage.setItem(TEST_KEY, JSON.stringify(pickerTestInfo));
      else localStorage.removeItem(TEST_KEY);
    } catch (e) {
      /* sin localStorage no pasa nada */
    }
    setUser(pickerCandidate);
    closePicker();
    showToast(`¡Hola, ${pickerCandidate.name}! A buscar compi de piso.`);
  });

  $(document).on("keydown", function (event) {
    if ($picker.prop("hidden")) return;
    if (event.key === "Escape" && state.user) closePicker();
  });


  /* =======================================================
     8c. TEST DE PERSONALIDAD (jQuery)
     6 preguntas. Cada respuesta suma puntos a una estadística
     de la API o elige un bando. Con eso creamos tu "perfil" y
     buscamos el personaje cuyas estadísticas se parecen más.
     ======================================================= */
  const TEST_QUESTIONS = [
    {
      text: "Es sábado y no tienes planes. ¿Qué haces?",
      options: [
        { text: "Leo, veo documentales o aprendo algo nuevo", stats: { intelligence: 2 } },
        { text: "Gimnasio y luego un buen plato de pasta", stats: { strength: 2, durability: 1 } },
        { text: "Salgo a correr o me voy de escapada", stats: { speed: 2 } },
        { text: "Torneo de videojuegos o clase de boxeo", stats: { combat: 2 } }
      ]
    },
    {
      text: "Se rompe la lavadora del piso. Tú…",
      options: [
        { text: "Busco un tutorial y la arreglo", stats: { intelligence: 2 } },
        { text: "Le doy un golpe seco a ver si va", stats: { strength: 2 } },
        { text: "Llamo al técnico antes de que nadie se entere", stats: { speed: 1, intelligence: 1 } },
        { text: "Discuto con la tienda hasta que me la cambian", stats: { combat: 2 } }
      ]
    },
    {
      text: "Tu compi se ha comido tu último yogur.",
      options: [
        { text: "Le perdono, todos tenemos un mal día", align: "good" },
        { text: "Me lo cobro en la próxima compra", align: "neutral" },
        { text: "Planeo mi venganza con calma", align: "bad" }
      ]
    },
    {
      text: "Si pudieras tener un poder, sería…",
      options: [
        { text: "Ser indestructible", stats: { durability: 2 } },
        { text: "Controlar el clima o la energía", stats: { power: 2 } },
        { text: "Una mente brillante", stats: { intelligence: 2 } },
        { text: "Ir más rápido que la luz", stats: { speed: 2 } }
      ]
    },
    {
      text: "Tus amigos dicen que eres…",
      options: [
        { text: "El que aguanta todo sin quejarse", stats: { durability: 2 } },
        { text: "Pura energía, imposible pararte", stats: { power: 2, speed: 1 } },
        { text: "El que nunca pierde una discusión", stats: { combat: 2 } },
        { text: "El fuerte que sube la compra", stats: { strength: 2 } }
      ]
    },
    {
      text: "Las normas de la casa…",
      options: [
        { text: "Las cumplo a rajatabla", align: "good" },
        { text: "Depende del día", align: "neutral" },
        { text: "Las normas las pongo yo", align: "bad" }
      ]
    }
  ];

  const $pickerTest = $("#picker-test");
  const $pickerManual = $("#picker-manual");
  let testAnswers = [];
  let testRanking = [];
  let testPosition = 0;

  function setPickerMode(mode) {
    $("[data-picker-mode]").each(function () {
      const active = $(this).data("picker-mode") === mode;
      $(this).toggleClass("is-active", active).attr("aria-pressed", active);
    });
    $pickerTest.prop("hidden", mode !== "test");
    $pickerManual.prop("hidden", mode !== "search");
    $pickerChosen.prop("hidden", true).empty();
    pickerCandidate = null;
  }

  function startTest() {
    testAnswers = [];
    renderQuestion();
  }

  function renderQuestion() {
    const index = testAnswers.length;
    const question = TEST_QUESTIONS[index];
    $("#test-progress").text(`Pregunta ${index + 1} de ${TEST_QUESTIONS.length}`);
    $("#test-bar").css("width", `${(index / TEST_QUESTIONS.length) * 100}%`);
    $("#btn-test-back").prop("hidden", index === 0);
    $("#test-question").html(`
      <h3 class="test-text">${question.text}</h3>
      <div class="test-options">
        ${question.options
          .map((option, i) => `<button type="button" class="test-opt" data-answer="${i}">${option.text}</button>`)
          .join("")}
      </div>`);
    $("#test-question").hide().fadeIn(200);
  }

  // Convierte las respuestas en estadísticas (0-100) y bando
  function testProfile() {
    const points = {};
    const votes = { good: 0, neutral: 0, bad: 0 };
    STAT_KEYS.forEach((key) => (points[key] = 0));

    testAnswers.forEach(function (answer, i) {
      const option = TEST_QUESTIONS[i].options[answer];
      if (option.align) votes[option.align]++;
      Object.keys(option.stats || {}).forEach((key) => (points[key] += option.stats[key]));
    });

    const powerstats = {};
    STAT_KEYS.forEach((key) => (powerstats[key] = Math.min(100, 30 + points[key] * 18)));

    // Bando: si las dos respuestas coinciden, ese; si una es neutral, gana la otra; si chocan, neutral
    let alignment = "neutral";
    if (votes.good > votes.bad) alignment = "good";
    if (votes.bad > votes.good) alignment = "bad";
    return { powerstats: powerstats, alignment: alignment };
  }

  // Ordena a todos los personajes del bando por parecido con tu perfil
  function finishTest() {
    $("#test-bar").css("width", "100%");
    const profile = testProfile();
    const sameSide = state.heroes.filter((hero) => hero.biography.alignment === profile.alignment);
    const pool = sameSide.length ? sameSide : state.heroes;

    testRanking = pool
      .map(function (hero) {
        let difference = 0;
        STAT_KEYS.forEach((key) => (difference += Math.abs(profile.powerstats[key] - stat(hero.powerstats[key]))));
        const affinity = Math.max(1, Math.min(99, Math.round(100 - (difference / STAT_KEYS.length) * 1.2)));
        return { hero: hero, affinity: affinity, rank: affinity + fame(hero) };
      })
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 5);

    testPosition = 0;
    $pickerTest.prop("hidden", true);
    showTestResult(profile);
  }

  // Pequeño empujón a los personajes más conocidos (los que tienen más alias y grupos en la API)
  function fame(hero) {
    const aliases = (hero.biography.aliases || []).filter((alias) => alias && alias !== "-").length;
    const groups = cleanValue(hero.connections && hero.connections.groupAffiliation, "").split(/[,;\n]/).filter(Boolean).length;
    return Math.min(10, (aliases + groups) * 0.6);
  }

  function showTestResult(profile) {
    const item = testRanking[testPosition];
    if (!item) return;
    // Las dos estadísticas en las que más os parecéis
    const close = STAT_KEYS.slice()
      .sort((x, y) => Math.abs(profile.powerstats[x] - stat(item.hero.powerstats[x])) - Math.abs(profile.powerstats[y] - stat(item.hero.powerstats[y])))
      .slice(0, 2)
      .map((key) => STAT_NAMES[key].toLowerCase());
    const reasons = [
      `Os parecéis sobre todo en ${close.join(" y ")}`,
      `Por tus respuestas eres del bando ${alignmentInfo(profile.alignment).label.toLowerCase()}, igual que ${item.hero.name}`
    ];
    showPickerCandidate(item.hero, { affinity: item.affinity, reasons: reasons });
  }

  $("[data-picker-mode]").on("click", function () {
    const mode = $(this).data("picker-mode");
    setPickerMode(mode);
    if (mode === "test") startTest();
    else if (state.heroes.length) renderPickerResults();
  });

  $("#test-question").on("click", "[data-answer]", function () {
    if (!state.heroes.length) {
      showToast("Espera un segundo, estamos cargando los personajes…");
      return;
    }
    testAnswers.push(Number($(this).data("answer")));
    if (testAnswers.length < TEST_QUESTIONS.length) renderQuestion();
    else finishTest();
  });

  $("#btn-test-back").on("click", function () {
    testAnswers.pop();
    renderQuestion();
  });

  // Ver el siguiente más parecido (hasta 5) o repetir el test
  $pickerChosen.on("click", "#btn-test-next", function () {
    testPosition = (testPosition + 1) % testRanking.length;
    showTestResult(testProfile());
  });

  $pickerChosen.on("click", "#btn-test-repeat", function () {
    setPickerMode("test");
    startTest();
  });

  // Primera visita: lo primero es elegir personaje
  if (!getSavedUserId()) openPicker();

  /* =======================================================
     9. ACORDEÓN FAQ (jQuery)
     ======================================================= */
  $(".accordion-panel").hide();

  $(".accordion-btn").on("click", function () {
    const $btn = $(this);
    const $panel = $("#" + $btn.attr("aria-controls"));
    const isOpen = $btn.attr("aria-expanded") === "true";

    // Cerramos los demás para que solo haya uno abierto
    $(".accordion-btn").not($btn).attr("aria-expanded", "false").closest(".accordion-item").removeClass("is-open");
    $(".accordion-panel").not($panel).slideUp(250);

    $btn.attr("aria-expanded", String(!isOpen)).closest(".accordion-item").toggleClass("is-open", !isOpen);
    $panel.stop(true, true).slideToggle(250);
  });

  /* =======================================================
     10. UTILIDADES
     ======================================================= */

  // Clase CSS según el bando (azul héroes, rojo villanos, gris neutrales)
  function alignClass(alignment) {
    return ["good", "bad", "neutral"].includes(alignment) ? `align-${alignment}` : "align-neutral";
  }

  function findHero(id) {
    return state.heroes.find((h) => h.id === id) || state.matches.find((h) => h.id === id);
  }

  // Estado de carga
  function showLoading($container, message) {
    $container.html(`
      <div class="state state-loading" role="status">
        <span class="spinner" aria-hidden="true"></span>
        <p>${escapeHTML(message)}</p>
      </div>`);
  }

  // Estado de error con botón para reintentar
  function showError($container, message, retry) {
    $container.html(`
      <div class="state state-error" role="alert">
        <p class="state-title">¡Ups! Algo ha fallado</p>
        <p>${escapeHTML(message)}</p>
        <button type="button" class="btn btn-primary js-retry">Reintentar</button>
      </div>`);
    $container.find(".js-retry").one("click", retry);
  }

  // Si una imagen no carga, ponemos la imagen por defecto
  function fixBrokenImages($scope) {
    $scope.find("img").on("error", function () {
      $(this).off("error").attr("src", NO_IMAGE).addClass("is-placeholder");
    });
  }

  // Aviso flotante
  let toastTimer;
  function showToast(message) {
    const $toast = $("#toast");
    $toast.text(message).addClass("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $toast.removeClass("is-visible"), 2600);
  }

  // Mezcla un array (algoritmo de Fisher-Yates)
  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // ¿Está el elemento (al menos en parte) dentro de la pantalla?
  function isInViewport(element) {
    const rect = element.getBoundingClientRect();
    return rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4;
  }
});
