(function () {
  "use strict";

  var ideas = window.IDEAS || [];
  var categories = window.CATEGORIES || [];
  var catById = {};
  categories.forEach(function (c) { catById[c.id] = c; });

  var state = { q: "", cat: "", cx: "all", sort: "id", favOnly: false, favs: loadFavs() };
  var currentId = null;
  var lastFocus = null;
  var closeTimer = null;

  var $ = function (id) { return document.getElementById(id); };
  var grid = $("grid");
  var empty = $("empty");
  var countEl = $("result-count");
  var searchEl = $("search");
  var chipsEl = $("chips");
  var sortEl = $("sort");
  var favBtn = $("fav");
  var drawer = $("drawer");
  var drawerBody = $("drawer-body");
  var drawerId = $("drawer-id");
  var scrim = $("scrim");

  var CX_LABEL = { S: "простая", M: "средняя", L: "сложная" };
  var CX_ORDER = { S: 0, M: 1, L: 2 };

  function loadFavs() {
    try {
      var raw = localStorage.getItem("ideas.favs.v1");
      var arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) {
      return new Set();
    }
  }

  function saveFavs() {
    try {
      localStorage.setItem("ideas.favs.v1", JSON.stringify(Array.from(state.favs)));
    } catch (e) { /* приватный режим: избранное живёт до перезагрузки */ }
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
    });
  }

  function pad(n) { return String(n).padStart(3, "0"); }

  function matches(idea) {
    if (state.cat && idea.cat !== state.cat) return false;
    if (state.cx !== "all" && idea.c !== state.cx) return false;
    if (state.favOnly && !state.favs.has(idea.id)) return false;
    var q = state.q.trim().toLowerCase();
    if (!q) return true;
    var cat = catById[idea.cat];
    var hay = [
      idea.title, idea.tagline, idea.desc, idea.stack, idea.who,
      cat ? cat.name : ""
    ].concat(idea.features).join(" ").toLowerCase();
    return q.split(/\s+/).every(function (word) { return hay.indexOf(word) !== -1; });
  }

  function visible() {
    var list = ideas.filter(matches);
    list.sort(function (a, b) {
      if (state.sort === "simple") return CX_ORDER[a.c] - CX_ORDER[b.c] || a.id - b.id;
      if (state.sort === "hard") return CX_ORDER[b.c] - CX_ORDER[a.c] || a.id - b.id;
      if (state.sort === "alpha") return a.title.localeCompare(b.title, "ru");
      return a.id - b.id;
    });
    return list;
  }

  function cardHTML(idea) {
    var cat = catById[idea.cat];
    return (
      '<article class="card" role="button" tabindex="0" data-id="' + idea.id + '" ' +
        'style="--c:' + cat.color + '" aria-label="' + esc(idea.title + " — " + idea.tagline) + '">' +
        '<div class="card__top">' +
          '<span class="card__cat"><i aria-hidden="true"></i>' + esc(cat.name) + '</span>' +
          '<span class="card__num">№ ' + pad(idea.id) + '</span>' +
        '</div>' +
        '<h2>' + esc(idea.title) + '</h2>' +
        '<p class="card__tagline">' + esc(idea.tagline) + '</p>' +
        '<div class="card__foot">' +
          '<span class="badge badge--' + idea.c + '">' + idea.c + '</span>' +
          '<span>MVP ' + esc(idea.mvp) + '</span>' +
          (state.favs.has(idea.id) ? '<span class="card__star" title="В избранном">★</span>' : "") +
        '</div>' +
      '</article>'
    );
  }

  function renderChips() {
    var html = '<button type="button" class="chip" data-cat="" ' +
      'aria-pressed="' + (state.cat === "" ? "true" : "false") + '">Все <span>' + ideas.length + '</span></button>';
    categories.forEach(function (c) {
      var n = ideas.filter(function (i) { return i.cat === c.id; }).length;
      html += '<button type="button" class="chip" data-cat="' + c.id + '" style="--c:' + c.color + '" ' +
        'aria-pressed="' + (state.cat === c.id ? "true" : "false") + '">' +
        '<i aria-hidden="true"></i>' + esc(c.name) + ' <span>' + n + '</span></button>';
    });
    chipsEl.innerHTML = html;
  }

  function render() {
    var list = visible();
    grid.innerHTML = list.map(cardHTML).join("");
    empty.hidden = list.length !== 0;
    countEl.textContent = "Найдено: " + list.length;
    $("favCount").textContent = state.favs.size;
    $("favFilter").setAttribute("aria-pressed", state.favOnly ? "true" : "false");
    Array.prototype.forEach.call(chipsEl.children, function (chip) {
      var on = (chip.getAttribute("data-cat") || "") === state.cat;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (currentId && !list.some(function (i) { return i.id === currentId; })) {
      closeDrawer();
    }
    if (currentId) {
      var idea = byId(currentId);
      if (idea) paintDrawer(idea, list);
    }
  }

  function byId(id) {
    return ideas.filter(function (i) { return i.id === id; })[0] || null;
  }

  function paintDrawer(idea, list) {
    var cat = catById[idea.cat];
    var fav = state.favs.has(idea.id);
    drawerId.textContent = "№ " + pad(idea.id) + " / 100";
    drawer.style.setProperty("--c", cat.color);
    favBtn.setAttribute("aria-pressed", fav ? "true" : "false");
    favBtn.title = fav ? "Убрать из избранного" : "Добавить в избранное";
    favBtn.style.color = fav ? "#ff8a1f" : "";
    favBtn.querySelector("path").setAttribute("fill", fav ? "currentColor" : "none");

    var idx = list.findIndex(function (i) { return i.id === idea.id; });
    var prev = idx > 0 ? list[idx - 1] : list[list.length - 1];
    var next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : list[0];

    drawerBody.innerHTML =
      '<div class="drawer__cat" style="--c:' + cat.color + '"><i aria-hidden="true"></i>' + esc(cat.name) + '</div>' +
      '<h2 id="drawer-title">' + esc(idea.title) + '</h2>' +
      '<p class="drawer__tagline">' + esc(idea.tagline) + '</p>' +
      '<p class="drawer__desc">' + esc(idea.desc) + '</p>' +
      '<h3>Что делает</h3>' +
      '<ul class="features">' + idea.features.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + '</ul>' +
      '<h3>Параметры</h3>' +
      '<dl class="meta">' +
        '<div><dt>Кому</dt><dd>' + esc(idea.who) + '</dd></div>' +
        '<div><dt>Стек</dt><dd>' + esc(idea.stack) + '</dd></div>' +
        '<div><dt>MVP</dt><dd>' + esc(idea.mvp) + '</dd></div>' +
        '<div><dt>Сложность</dt><dd>' + idea.c + ' — ' + CX_LABEL[idea.c] + '</dd></div>' +
        '<div><dt>Монетизация</dt><dd>' + esc(idea.money) + '</dd></div>' +
      '</dl>' +
      '<div class="drawer__actions">' +
        '<button class="ctl-btn ctl-btn--accent" type="button" id="drawer-fav">' +
          (fav ? "В избранном" : "В избранное") + '</button>' +
        '<button class="ctl-btn" type="button" id="drawer-copy">Скопировать идею</button>' +
      '</div>' +
      '<div class="drawer__nav">' +
        '<button type="button" id="prev" aria-label="Предыдущая идея">← ' + esc(prev.title) + '</button>' +
        '<button type="button" id="next" aria-label="Следующая идея">' + esc(next.title) + ' →</button>' +
      '</div>';

    $("drawer-fav").addEventListener("click", function () { toggleFav(idea.id); });
    $("drawer-copy").addEventListener("click", function () { copyIdea(idea); });
    $("prev").addEventListener("click", function () { openIdea(prev.id); });
    $("next").addEventListener("click", function () { openIdea(next.id); });
  }

  function copyIdea(idea) {
    var text = idea.title + " — " + idea.tagline + "\n\n" + idea.desc + "\n\nФункции:\n- " +
      idea.features.join("\n- ") + "\n\nКому: " + idea.who + "\nСтек: " + idea.stack +
      "\nMVP: " + idea.mvp + "\nСложность: " + idea.c + "\nМонетизация: " + idea.money;
    var btn = $("drawer-copy");
    var done = function () {
      btn.textContent = "Скопировано";
      window.setTimeout(function () { btn.textContent = "Скопировать идею"; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* копирование недоступно */ }
    document.body.removeChild(ta);
  }

  function toggleFav(id) {
    if (state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
    saveFavs();
    render();
  }

  function openIdea(id) {
    var idea = byId(id);
    if (!idea) return;
    if (closeTimer) { window.clearTimeout(closeTimer); closeTimer = null; }
    currentId = id;
    if (!lastFocus) lastFocus = document.activeElement;
    paintDrawer(idea, visible());
    scrim.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("drawer-open");
    $("close").focus();
  }

  function closeDrawer() {
    if (!currentId && drawer.getAttribute("aria-hidden") === "true") return;
    currentId = null;
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("drawer-open");
    closeTimer = window.setTimeout(function () { scrim.hidden = true; }, 260);
    if (lastFocus && lastFocus.focus) {
      lastFocus.focus();
      lastFocus = null;
    }
  }

  grid.addEventListener("click", function (e) {
    var card = e.target.closest(".card");
    if (card) openIdea(Number(card.getAttribute("data-id")));
  });

  grid.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var card = e.target.closest(".card");
    if (!card) return;
    e.preventDefault();
    openIdea(Number(card.getAttribute("data-id")));
  });

  chipsEl.addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) return;
    var val = chip.getAttribute("data-cat") || "";
    state.cat = state.cat === val ? "" : val;
    render();
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-cx]"), function (btn) {
    btn.addEventListener("click", function () {
      state.cx = btn.getAttribute("data-cx");
      Array.prototype.forEach.call(document.querySelectorAll("[data-cx]"), function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      render();
    });
  });

  searchEl.addEventListener("input", function () {
    state.q = searchEl.value;
    render();
  });

  sortEl.addEventListener("change", function () {
    state.sort = sortEl.value;
    render();
  });

  $("favFilter").addEventListener("click", function () {
    state.favOnly = !state.favOnly;
    render();
  });

  $("random").addEventListener("click", function () {
    var list = visible();
    if (!list.length) list = ideas;
    openIdea(list[Math.floor(Math.random() * list.length)].id);
  });

  $("reset").addEventListener("click", function () {
    state.q = "";
    state.cat = "";
    state.cx = "all";
    state.favOnly = false;
    state.sort = "id";
    searchEl.value = "";
    sortEl.value = "id";
    Array.prototype.forEach.call(document.querySelectorAll("[data-cx]"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-cx") === "all" ? "true" : "false");
    });
    render();
    searchEl.focus();
  });

  $("close").addEventListener("click", closeDrawer);
  scrim.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", function (e) {
    var tag = (e.target.tagName || "").toLowerCase();
    var typing = tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable;
    if (e.key === "Escape" && currentId) {
      closeDrawer();
      return;
    }
    if (e.key === "/" && !typing && !currentId) {
      e.preventDefault();
      searchEl.focus();
    }
    if (currentId && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !typing) {
      var list = visible();
      if (!list.length) return;
      var idx = list.findIndex(function (i) { return i.id === currentId; });
      var target = e.key === "ArrowRight" ? list[(idx + 1) % list.length] : list[(idx - 1 + list.length) % list.length];
      e.preventDefault();
      openIdea(target.id);
    }
  });

  drawer.addEventListener("keydown", function (e) {
    if (e.key !== "Tab") return;
    var focusables = drawer.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
    if (!focusables.length) return;
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  renderChips();
  render();
})();
