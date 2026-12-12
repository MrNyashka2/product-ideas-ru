(function () {
  "use strict";

  var ideas = window.IDEAS || [];
  var categories = window.CATEGORIES || [];
  var extras = Object.assign({}, window.EXTRAS_A || {}, window.EXTRAS_B || {});
  var catById = {};
  categories.forEach(function (c) { catById[c.id] = c; });

  var state = {
    q: "", cat: "", cx: "all", sort: "id", favOnly: false,
    favs: loadFavs(), tab: "idea"
  };
  var currentId = null;
  var lastFocus = null;
  var closeTimer = null;

  var $ = function (id) { return document.getElementById(id); };
  var grid = $("grid");
  var empty = $("empty");
  var countEl = $("result-count");
  var searchEl = $("search");
  var chipsEl = $("chips");
  var dirsEl = $("dirs");
  var sortEl = $("sort");
  var favBtn = $("fav");
  var drawer = $("drawer");
  var drawerBody = $("drawer-body");
  var drawerId = $("drawer-id");
  var scrim = $("scrim");
  var tabIdea = $("tab-idea");
  var tabPrompt = $("tab-prompt");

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

  function plural(n) {
    var m = Math.abs(n) % 100;
    var d = m % 10;
    if (m > 10 && m < 20) return "идей";
    if (d === 1) return "идея";
    if (d >= 2 && d <= 4) return "идеи";
    return "идей";
  }

  function promptFor(idea) {
    var x = extras[idea.id] || {
      f: "Опиши план проверки спроса и MVP на 4 недели.",
      q: ["Какой у вас контекст и ограничения?", "Что уже есть из инструментов?"]
    };
    return [
      "Ты — продакт-инженер и техлид с опытом запуска B2B-инструментов для IT-команд. Помоги превратить идею в рабочий MVP, а не в общие советы.",
      "",
      "ПРОДУКТ",
      "«" + idea.title + "» — " + idea.tagline + ".",
      "Проблема: " + idea.desc,
      "Пользователи: " + idea.who + ".",
      "Функции MVP: " + idea.features.join("; ") + ".",
      "Ограничения: MVP за " + idea.mvp + ", стек: " + idea.stack + ".",
      "Монетизация (гипотеза): " + idea.money + ".",
      "",
      "ЗАДАЧА",
      x.f,
      "",
      "КАК ОТВЕТИТЬ",
      "1. Сначала задай мне 3 уточняющих вопроса, чтобы решение подошло под мой контекст. Важные для этой задачи: " + x.q[0] + " " + x.q[1],
      "2. Затем сразу предложи решение на разумных допущениях — перечисли их явно и не жди моих ответов.",
      "3. Структура ответа: цель MVP, пользовательские сценарии, объём работ по неделям, схема данных, API или экраны, риски и что в MVP не входит.",
      "4. Без общих слов и маркетинга: числа, таблицы, примеры запросов и экранов там, где это уместно."
    ].join("\n");
  }

  function matches(idea) {
    if (state.cat && idea.cat !== state.cat) return false;
    if (state.cx !== "all" && idea.c !== state.cx) return false;
    if (state.favOnly && !state.favs.has(idea.id)) return false;
    var q = state.q.trim().toLowerCase();
    if (!q) return true;
    var cat = catById[idea.cat];
    var x = extras[idea.id];
    var hay = [
      idea.title, idea.tagline, idea.desc, idea.stack, idea.who,
      cat ? cat.name : "",
      x ? x.f : "", x ? x.s : ""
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
          '<span class="card__prompt">промпт</span>' +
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

  function renderDirs() {
    if (!dirsEl) return;
    dirsEl.innerHTML = categories.map(function (c) {
      var n = ideas.filter(function (i) { return i.cat === c.id; }).length;
      return '<button type="button" class="dir" data-dir="' + c.id + '" style="--c:' + c.color + '" aria-pressed="false">' +
        '<span class="dir__top"><span class="dir__name">' + esc(c.name) + '</span>' +
        '<span class="dir__count">' + n + '</span></span>' +
        '<span class="dir__blurb">' + esc(c.blurb || "") + '</span>' +
        '<span class="dir__arrow" aria-hidden="true">→</span>' +
      '</button>';
    }).join("");
  }

  function applyCategory(id, scrollToCatalog) {
    state.cat = id;
    render();
    if (scrollToCatalog !== false) {
      var target = document.getElementById("ideas");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function render() {
    var list = visible();
    grid.innerHTML = list.map(cardHTML).join("");
    empty.hidden = list.length !== 0;
    countEl.textContent = list.length + " " + plural(list.length);
    $("favCount").textContent = state.favs.size;
    $("favFilter").setAttribute("aria-pressed", state.favOnly ? "true" : "false");
    Array.prototype.forEach.call(chipsEl.children, function (chip) {
      var on = (chip.getAttribute("data-cat") || "") === state.cat;
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (dirsEl) {
      Array.prototype.forEach.call(dirsEl.children, function (tile) {
        var on = (tile.getAttribute("data-dir") || "") === state.cat;
        tile.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
    var titleEl = $("catalog-title");
    if (titleEl) {
      titleEl.textContent = state.cat && catById[state.cat] ? catById[state.cat].name : "Все идеи";
    }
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

  function setTab(tab) {
    state.tab = tab;
    var isIdea = tab === "idea";
    tabIdea.setAttribute("aria-selected", isIdea ? "true" : "false");
    tabPrompt.setAttribute("aria-selected", isIdea ? "false" : "true");
    var paneIdea = $("pane-idea");
    var panePrompt = $("pane-prompt");
    if (paneIdea) paneIdea.hidden = !isIdea;
    if (panePrompt) panePrompt.hidden = isIdea;
  }

  function paintDrawer(idea, list) {
    var cat = catById[idea.cat];
    var x = extras[idea.id] || {};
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
    var prompt = promptFor(idea);

    drawerBody.innerHTML =
      '<div id="pane-idea" role="tabpanel" aria-labelledby="tab-idea">' +
        '<div class="drawer__cat" style="--c:' + cat.color + '"><i aria-hidden="true"></i>' + esc(cat.name) + '</div>' +
        '<h2 id="drawer-title">' + esc(idea.title) + '</h2>' +
        '<p class="drawer__tagline">' + esc(idea.tagline) + '</p>' +
        '<p class="drawer__desc">' + esc(idea.desc) + '</p>' +
        '<h3>Что делает</h3>' +
        '<ul class="features">' + idea.features.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + '</ul>' +
        (x.s ? '<div class="callout"><b>Первый шаг</b>' + esc(x.s) + '</div>' : "") +
        (x.m ? '<div class="callout callout--metric"><b>Метрика успеха</b>' + esc(x.m) + '</div>' : "") +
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
          '<button class="ctl-btn ctl-btn--violet" type="button" id="go-prompt">Промпт для нейросети</button>' +
        '</div>' +
      '</div>' +
      '<div id="pane-prompt" role="tabpanel" aria-labelledby="tab-prompt" hidden>' +
        '<p class="prompt__lead">Готовый промпт под эту задачу. Скопируйте целиком в ChatGPT, Claude, GigaChat или другую модель.</p>' +
        '<div class="prompt__top">' +
          '<span class="prompt__count">' + prompt.length + ' символов</span>' +
          '<button class="ctl-btn ctl-btn--violet" type="button" id="copy-prompt">Скопировать промпт</button>' +
        '</div>' +
        '<pre class="prompt" id="prompt-text">' + esc(prompt) + '</pre>' +
        '<p class="prompt__hint">Модель сначала задаст <b>3 уточняющих вопроса</b> — ответьте на них или попросите продолжить на допущениях. Если ответ получился общим, добавьте в конец: «Дай примеры кода и схемы, а не описание».</p>' +
        '<div class="drawer__actions">' +
          '<button class="ctl-btn" type="button" id="copy-prompt-2">Скопировать ещё раз</button>' +
          '<button class="ctl-btn" type="button" id="compiled">Скачать .md</button>' +
        '</div>' +
      '</div>' +
      '<div class="drawer__nav">' +
        '<button type="button" id="prev" aria-label="Предыдущая идея">← ' + esc(prev.title) + '</button>' +
        '<button type="button" id="next" aria-label="Следующая идея">' + esc(next.title) + ' →</button>' +
      '</div>';

    $("drawer-fav").addEventListener("click", function () { toggleFav(idea.id); });
    $("go-prompt").addEventListener("click", function () {
      setTab("prompt");
      drawerBody.scrollTop = 0;
      $("copy-prompt").focus();
    });
    $("copy-prompt").addEventListener("click", function () { copyPrompt(idea, prompt, this); });
    $("copy-prompt-2").addEventListener("click", function () { copyPrompt(idea, prompt, this); });
    $("compiled").addEventListener("click", function () { downloadPrompt(idea, prompt); });
    $("prev").addEventListener("click", function () { openIdea(prev.id); });
    $("next").addEventListener("click", function () { openIdea(next.id); });

    setTab(state.tab);
  }

  function copyPrompt(idea, prompt, btn) {
    var label = btn.textContent;
    copyText(prompt, function () {
      btn.textContent = "Скопировано";
      window.setTimeout(function () { btn.textContent = label; }, 1600);
    });
  }

  function downloadPrompt(idea, prompt) {
    var text = "# " + idea.title + "\n\n" + prompt + "\n";
    var blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "prompt-" + pad(idea.id) + ".md";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function copyText(text, done) {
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
    state.tab = "idea";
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
    applyCategory(state.cat === val ? "" : val, false);
  });

  if (dirsEl) {
    dirsEl.addEventListener("click", function (e) {
      var tile = e.target.closest(".dir");
      if (!tile) return;
      var id = tile.getAttribute("data-dir") || "";
      applyCategory(state.cat === id ? "" : id, true);
    });
  }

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

  function openRandom() {
    var list = visible();
    if (!list.length) list = ideas;
    openIdea(list[Math.floor(Math.random() * list.length)].id);
  }

  $("random").addEventListener("click", openRandom);
  var heroRandom = $("hero-random");
  if (heroRandom) heroRandom.addEventListener("click", openRandom);
  var emptyRandom = $("empty-random");
  if (emptyRandom) emptyRandom.addEventListener("click", openRandom);

  grid.addEventListener("pointermove", function (e) {
    var card = e.target.closest(".card");
    if (!card) return;
    var r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%");
  }, { passive: true });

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

  tabIdea.addEventListener("click", function () { setTab("idea"); });
  tabPrompt.addEventListener("click", function () {
    setTab("prompt");
    drawerBody.scrollTop = 0;
  });

  tabIdea.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); setTab("prompt"); tabPrompt.focus(); }
  });
  tabPrompt.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); setTab("idea"); tabIdea.focus(); }
  });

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
  renderDirs();
  render();
})();

