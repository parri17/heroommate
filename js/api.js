/* =========================================================
   HeRoommate · api.js
   Todo lo que tiene que ver con la Superhero API:
   - las URL de los endpoints
   - las funciones que hacen fetch()
   - funciones que "traducen" los datos de la API para la web
   ========================================================= */

/* URL base de la API (documentación: https://akabab.github.io/superhero-api/api/) */
const API_BASE = "https://akabab.github.io/superhero-api/api";

/* Imagen que se usa cuando un personaje no tiene foto o la foto falla */
const NO_IMAGE = "img/sin-imagen.svg";

/**
 * Función genérica para pedir un JSON a la API.
 * Si la respuesta no es correcta (404, 500…) lanza un error
 * para que quien la llame pueda mostrar el estado de error.
 */
async function getJSON(path) {
  const response = await fetch(`${API_BASE}${path}`);
  if (!response.ok) {
    throw new Error(`Error ${response.status} al pedir ${path}`);
  }
  return response.json();
}

/* ---------- Endpoints que usamos ---------- */

/** GET /all.json → listado general con todos los personajes */
function fetchAllHeroes() {
  return getJSON("/all.json");
}

/** GET /biography/{id}.json → biografía de un personaje */
function fetchBiography(id) {
  return getJSON(`/biography/${id}.json`);
}

/** GET /powerstats/{id}.json → estadísticas de un personaje */
function fetchPowerstats(id) {
  return getJSON(`/powerstats/${id}.json`);
}

/* ---------- Ayudantes para tratar los datos ---------- */

/**
 * La API a veces devuelve "-", "", null o textos como "No alter egos found."
 * cuando un dato no existe. Esta función devuelve un texto alternativo.
 */
function cleanValue(value, fallback = "Desconocido") {
  if (value === null || value === undefined) return fallback;
  if (Array.isArray(value)) {
    const items = value.filter((v) => v && v !== "-");
    return items.length ? items.join(", ") : fallback;
  }
  const text = String(value).trim();
  if (text === "" || text === "-" || text === "null" || /^no .* found\.?$/i.test(text) || /^0\s*(cm|kg)$/i.test(text)) {
    return fallback;
  }
  return text;
}

/** Traduce el bando que llega de la API ("good", "bad", "neutral", "-") */
function alignmentInfo(alignment) {
  const map = {
    good: { label: "Héroe", className: "tag-good" },
    bad: { label: "Villano", className: "tag-bad" },
    neutral: { label: "Neutral", className: "tag-neutral" }
  };
  return map[alignment] || { label: "Bando desconocido", className: "tag-neutral" };
}

/** Devuelve la editorial limpia (algunos personajes la tienen vacía o a null) */
function publisherName(hero) {
  return cleanValue(hero.biography && hero.biography.publisher, "Editorial desconocida");
}

/** Número seguro: si la estadística falta, usamos 50 (valor medio) */
function stat(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 50;
}

/* Personaje que ha elegido el usuario ("Elige tu usuario") */
let CURRENT_USER = null;

function setCurrentUser(hero) {
  CURRENT_USER = hero;
}

const STAT_KEYS = ["intelligence", "strength", "speed", "durability", "power", "combat"];

/**
 * Calcula el % de compatibilidad entre TU personaje y otro.
 * (Se explica en la FAQ de la web)
 *  1. Comparamos las 6 estadísticas: cuanto más se parecen, más
 *     parecido es vuestro ritmo de vida (base de 0 a 100).
 *  2. Mismo bando: +10. Héroe con villano (o al revés): -30.
 *  3. Escalamos para que el resultado quede entre 1 y 99 %.
 * Si todavía no hay usuario elegido, se compara con un compi "medio".
 */
function compatibility(powerstats, alignment) {
  const user = CURRENT_USER;
  const mine = user ? user.powerstats : {};
  const theirs = powerstats || {};

  let difference = 0;
  STAT_KEYS.forEach(function (key) {
    difference += Math.abs(stat(mine[key]) - stat(theirs[key]));
  });
  const similarity = 100 - difference / STAT_KEYS.length;

  let bonus = 0;
  const myAlignment = user ? user.biography.alignment : "neutral";
  if (myAlignment === alignment && ["good", "bad", "neutral"].includes(alignment)) bonus = 10;
  if ((myAlignment === "good" && alignment === "bad") || (myAlignment === "bad" && alignment === "good")) bonus = -30;

  const score = (similarity - 40) * 1.5 + bonus;
  return Math.max(1, Math.min(99, Math.round(score)));
}

/* Nombres en castellano de las 6 estadísticas */
const STAT_NAMES = {
  intelligence: "Inteligencia",
  strength: "Fuerza",
  speed: "Velocidad",
  durability: "Durabilidad",
  power: "Poder",
  combat: "Combate"
};

/**
 * Explica la compatibilidad: estadística por estadística y en frases.
 * Devuelve { similarity, stats: [...], reasons: [{ good, text }] }
 */
function compatibilityDetails(powerstats, alignment, name) {
  const user = CURRENT_USER;
  const mine = user ? user.powerstats : {};
  const theirs = powerstats || {};

  const stats = STAT_KEYS.map(function (key) {
    const a = stat(mine[key]);
    const b = stat(theirs[key]);
    return { key: key, name: STAT_NAMES[key], mine: a, theirs: b, diff: Math.abs(a - b) };
  });
  const similarity = Math.round(100 - stats.reduce((sum, s) => sum + s.diff, 0) / stats.length);
  const reasons = [];
  if (!user) return { similarity: similarity, stats: stats, reasons: reasons };

  // 1. Bando
  const myAlignment = user.biography.alignment;
  if (myAlignment === alignment && ["good", "bad", "neutral"].includes(alignment)) {
    reasons.push({ good: true, text: `Sois del mismo bando (${alignmentInfo(alignment).label.toLowerCase()}): +10 puntos` });
  } else if ((myAlignment === "good" && alignment === "bad") || (myAlignment === "bad" && alignment === "good")) {
    reasons.push({ good: false, text: "Héroe y villano bajo el mismo techo: -30 puntos" });
  } else {
    reasons.push({ good: true, text: "Uno de los dos es neutral: ni suma ni resta" });
  }

  // 2. Parecido general
  reasons.push({
    good: similarity >= 70,
    text: `Vuestras estadísticas se parecen un ${similarity} %`
  });

  // 3. En qué os parecéis más y en qué menos
  const sorted = stats.slice().sort((x, y) => x.diff - y.diff);
  const close = sorted.filter((s) => s.diff <= 15).slice(0, 2);
  if (close.length) {
    reasons.push({ good: true, text: `Vais al mismo ritmo en ${close.map((s) => s.name.toLowerCase()).join(" y ")}` });
  }
  const far = sorted[sorted.length - 1];
  if (far.diff > 25) {
    reasons.push({
      good: false,
      text: `Donde más chocáis: ${far.name.toLowerCase()} (tú ${far.mine}, ${name} ${far.theirs})`
    });
  }
  return { similarity: similarity, stats: stats, reasons: reasons };
}

/** Frase corta según el % de compatibilidad */
function compatVerdict(compat) {
  if (compat >= 80) return "Compis de piso de leyenda";
  if (compat >= 60) return "Convivencia fácil";
  if (compat >= 40) return "Habrá que poner normas";
  if (compat >= 20) return "Peleas por el mando seguro";
  return "Mejor cada uno en su casa";
}

/**
 * Etiqueta divertida según la estadística más alta del personaje.
 * Así cada tarjeta tiene algo que nace de sus propios datos.
 */
function roommateTag(powerstats) {
  const tags = {
    intelligence: "Te ayuda con los apuntes",
    strength: "Sube la compra en un viaje",
    speed: "Limpia la casa en 1 segundo",
    durability: "Aguanta sin calefacción",
    power: "Paga la luz con sus poderes",
    combat: "Discute por el mando de la tele"
  };
  const p = powerstats || {};
  let best = "intelligence";
  Object.keys(tags).forEach((key) => {
    if (stat(p[key]) > stat(p[best])) best = key;
  });
  return tags[best];
}

/** Elige la mejor imagen disponible del personaje */
function heroImage(hero, size = "md") {
  return (hero.images && (hero.images[size] || hero.images.md || hero.images.lg)) || NO_IMAGE;
}

/** Escapa texto para meterlo en HTML sin riesgos */
function escapeHTML(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
