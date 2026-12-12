(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- интро ---------- */
  var intro = document.getElementById("intro");
  var seen = false;
  try { seen = sessionStorage.getItem("ideas.intro") === "1"; } catch (e) { seen = false; }

  function closeIntro() {
    if (!intro || intro.classList.contains("is-done")) return;
    intro.classList.add("is-done");
    window.setTimeout(function () {
      if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
    }, 420);
    try { sessionStorage.setItem("ideas.intro", "1"); } catch (e) { /* без хранилища интро просто повторится */ }
  }

  if (intro) {
    if (seen || reduce) {
      intro.parentNode.removeChild(intro);
      intro = null;
    } else {
      window.setTimeout(closeIntro, 1500);
      document.addEventListener("click", closeIntro, true);
      document.addEventListener("keydown", closeIntro, true);
      window.addEventListener("wheel", closeIntro, { passive: true, once: true });
      window.addEventListener("touchstart", closeIntro, { passive: true, once: true });
      var skip = document.getElementById("intro-skip");
      if (skip) skip.addEventListener("click", closeIntro);
    }
  }

  /* ---------- частицы ---------- */
  var canvas = document.getElementById("particles");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var w = 0, h = 0;
  var dots = [];
  var glow = [];
  var pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  var dark = window.matchMedia("(prefers-color-scheme: dark)");
  var raf = null;

  function palette() {
    return dark.matches
      ? { dot: "150, 175, 255", warm: "255, 190, 160", alpha: 0.62 }
      : { dot: "38, 62, 130", warm: "205, 110, 70", alpha: 0.46 };
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }

  function build() {
    var count = Math.max(36, Math.min(90, Math.round((w * h) / 22000)));
    dots = [];
    for (var i = 0; i < count; i++) {
      dots.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.7 + Math.random() * 2.1,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.16,
        a: 0.15 + Math.random() * 0.5,
        warm: Math.random() > 0.78,
        depth: 0.3 + Math.random() * 0.7
      });
    }
    glow = [];
    for (var j = 0; j < 4; j++) {
      glow.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 120 + Math.random() * 180,
        vx: (Math.random() - 0.5) * 0.08,
        vy: (Math.random() - 0.5) * 0.08,
        warm: Math.random() > 0.6
      });
    }
  }

  function frame() {
    var p = palette();
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    ctx.clearRect(0, 0, w, h);

    for (var g = 0; g < glow.length; g++) {
      var b = glow[g];
      b.x += b.vx; b.y += b.vy;
      if (b.x < -b.r || b.x > w + b.r) b.vx *= -1;
      if (b.y < -b.r || b.y > h + b.r) b.vy *= -1;
      var grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      grad.addColorStop(0, "rgba(" + (b.warm ? p.warm : p.dot) + ", 0.05)");
      grad.addColorStop(1, "rgba(" + (b.warm ? p.warm : p.dot) + ", 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (var i = 0; i < dots.length; i++) {
      var d = dots[i];
      d.x += d.vx; d.y += d.vy;
      if (d.x < -10) d.x = w + 10;
      if (d.x > w + 10) d.x = -10;
      if (d.y < -10) d.y = h + 10;
      if (d.y > h + 10) d.y = -10;
      var ox = pointer.x * 14 * d.depth;
      var oy = pointer.y * 14 * d.depth;
      ctx.beginPath();
      ctx.fillStyle = "rgba(" + (d.warm ? p.warm : p.dot) + ", " + (d.a * p.alpha + 0.08) + ")";
      ctx.arc(d.x + ox, d.y + oy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    raf = window.requestAnimationFrame(frame);
  }

  function start() {
    if (raf) return;
    if (reduce) { frame(); window.cancelAnimationFrame(raf); raf = null; return; }
    raf = window.requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) window.cancelAnimationFrame(raf);
    raf = null;
  }

  resize();
  start();

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", function (e) {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop(); else start();
  });

  if (dark.addEventListener) {
    dark.addEventListener("change", function () { if (reduce) { stop(); frame(); stop(); } });
  }
})();

