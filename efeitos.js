/* TEAM LOBO — Camada de efeitos ASTRA (prévia)
   Split de títulos, brasas em canvas, parallax/scrub com lerp, ripple.
   Sem cursor follower/spotlight. Respeita prefers-reduced-motion. */
(function () {
  "use strict";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* Seção antes/depois sem dados reais: não mostrar buraco vazio */
  var ba = $("[data-ba]");
  if (ba && !ba.children.length && !(window.ANTES_DEPOIS || []).length) {
    var sec = $("#transformacoes");
    if (sec) sec.hidden = true;
  }
  if (reduce) return;

  /* ---------- Split reveal: palavra a palavra com máscara ---------- */
  function splitWords(el) {
    var wi = 0;
    function walk(node, chromeCtx) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span"); w.className = "w";
            var inner = document.createElement("span");
            if (chromeCtx) inner.className = "chrome";
            inner.style.setProperty("--wi", wi++);
            inner.textContent = part;
            w.appendChild(inner); frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== "BR") {
          if (child.classList && child.classList.contains("chrome")) {
            /* trecho chrome revela como bloco unico: gradiente metalico integro */
            var w = document.createElement("span"); w.className = "w";
            var inner = document.createElement("span");
            inner.style.setProperty("--wi", wi++);
            node.replaceChild(w, child); inner.appendChild(child); w.appendChild(inner);
          } else walk(child, chromeCtx);
        }
      });
    }
    walk(el, false);
  }

  var heroTitle = $(".hero-title");
  if (heroTitle) {
    splitWords(heroTitle);
    heroTitle.classList.add("split-ready");
    var introOn = !!$(".intro");
    setTimeout(function () { heroTitle.classList.add("split-in"); }, introOn ? 1050 : 80);
  }
  var h2s = $$("main h2");
  h2s.forEach(splitWords);
  var splitIO = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("split-in"); splitIO.unobserve(e.target); }
    });
  }, { threshold: 0.35, rootMargin: "0px 0px -6% 0px" });
  h2s.forEach(function (h) { splitIO.observe(h); });

  /* ---------- Canvas de brasas no hero (sobe sozinho, não segue o mouse) ---------- */
  var canvas = $("#brasas"), hero = $(".hero");
  if (canvas && hero) {
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, parts = [], running = true, visible = true;
    function sprite(rgb) {
      var c = document.createElement("canvas"); c.width = c.height = 64;
      var g = c.getContext("2d");
      var grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, "rgba(" + rgb + ",1)");
      grad.addColorStop(0.35, "rgba(" + rgb + ",.55)");
      grad.addColorStop(1, "rgba(" + rgb + ",0)");
      g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
      return c;
    }
    var sprites = [sprite("230,46,45"), sprite("255,122,69"), sprite("214,220,230")];
    function spawn(p, anywhere) {
      p.x = Math.random() * W;
      p.y = anywhere ? Math.random() * H : H + 12;
      p.r = 0.8 + Math.random() * 2.1;
      p.vy = 0.25 + Math.random() * 0.85;
      p.sway = Math.random() * Math.PI * 2;
      p.swayV = 0.008 + Math.random() * 0.02;
      p.a = 0.18 + Math.random() * 0.48;
      p.s = sprites[Math.random() < 0.62 ? 0 : (Math.random() < 0.6 ? 1 : 2)];
      return p;
    }
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = hero.clientWidth; H = hero.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = W < 640 ? 34 : 72;
      parts = [];
      for (var i = 0; i < n; i++) parts.push(spawn({}, true));
    }
    resize();
    addEventListener("resize", resize, { passive: true });
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0.02 }).observe(hero);
    document.addEventListener("visibilitychange", function () { running = !document.hidden; });
    (function embers() {
      requestAnimationFrame(embers);
      if (!running || !visible) return;
      var light = document.documentElement.dataset.theme === "light";
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = light ? "source-over" : "lighter";
      parts.forEach(function (p) {
        p.y -= p.vy; p.sway += p.swayV;
        var x = p.x + Math.sin(p.sway) * 16;
        if (p.y < -14) spawn(p, false);
        var flicker = 0.75 + Math.sin(p.sway * 3.1) * 0.25;
        ctx.globalAlpha = p.a * flicker * (light ? 0.5 : 1);
        var d = p.r * 5.5;
        ctx.drawImage(p.s, x - d / 2, p.y - d / 2, d, d);
      });
      ctx.globalAlpha = 1;
    })();
  }

  /* ---------- Parallax + scrubbing com lerp (rolagem) ---------- */
  var video = $("#hero-bg-video"), heroContent = $(".hero-content");
  var tick = $(".tick .track"), steps = $(".steps");
  var pxImgs = $$(".bento-sid-media img, .sid-mosaic .ph img, .person .ph img");
  var targetY = scrollY, curY = scrollY, lastY = scrollY, skew = 0;
  addEventListener("scroll", function () { targetY = scrollY; }, { passive: true });
  (function loop() {
    requestAnimationFrame(loop);
    if (document.hidden) return;
    curY += (targetY - curY) * 0.085;
    if (Math.abs(targetY - curY) < 0.05) curY = targetY;
    var vel = curY - lastY; lastY = curY;

    if (hero && curY < hero.offsetHeight + 120) {
      if (video) video.style.transform = "translateY(" + (curY * 0.26).toFixed(1) + "px) scale(1.14)";
      if (heroContent) {
        var p = Math.min(curY / (hero.offsetHeight || 1), 1);
        heroContent.style.transform = "translateY(" + (curY * -0.07).toFixed(1) + "px)";
        heroContent.style.opacity = String(1 - p * 0.72);
      }
    }
    if (tick) {
      skew += ((Math.max(-3, Math.min(3, vel * -0.14))) - skew) * 0.08;
      tick.style.transform = "skewX(" + skew.toFixed(2) + "deg)";
    }
    if (steps) {
      var r = steps.getBoundingClientRect();
      var sp = Math.max(0, Math.min(1, (innerHeight * 0.82 - r.top) / (r.height + innerHeight * 0.3)));
      steps.style.setProperty("--steps-p", sp.toFixed(3));
    }
    pxImgs.forEach(function (img) {
      var b = img.parentNode.getBoundingClientRect();
      if (b.bottom < -60 || b.top > innerHeight + 60) return;
      var off = (b.top + b.height / 2 - innerHeight / 2) / innerHeight;
      img.style.setProperty("--py", (off * -22).toFixed(1) + "px");
    });
  })();

  /* ---------- Ripple em botões e filtros ---------- */
  document.addEventListener("pointerdown", function (e) {
    var btn = e.target.closest ? e.target.closest(".btn,.fbtn") : null;
    if (!btn) return;
    var r = btn.getBoundingClientRect();
    var d = Math.max(r.width, r.height) * 2.1;
    var s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = d + "px";
    s.style.left = (e.clientX - r.left) + "px";
    s.style.top = (e.clientY - r.top) + "px";
    btn.appendChild(s);
    setTimeout(function () { s.remove(); }, 700);
  }, { passive: true });

  /* ---------- Transição ao filtrar galeria/alunos ---------- */
  function fadeIn(el, withMove) {
    if (!el || !el.animate) return;
    el.animate(
      [{ opacity: 0, transform: withMove ? "translateY(16px)" : "none" },
       { opacity: 1, transform: "none" }],
      { duration: 480, easing: "cubic-bezier(.22,1,.36,1)" }
    );
  }
  $$("#gal-filters .fbtn").forEach(function (b) {
    b.addEventListener("click", function () { requestAnimationFrame(function () { fadeIn($("#gal-grid"), true); }); });
  });
  $$("#student-filters .fbtn").forEach(function (b) {
    b.addEventListener("click", function () { requestAnimationFrame(function () { fadeIn($("#student-stream-wrap"), false); }); });
  });
  $$("#resultados .fbtn").forEach(function (b) {
    b.addEventListener("click", function () { requestAnimationFrame(function () { fadeIn($("#resultados .rail"), true); }); });
  });
})();
