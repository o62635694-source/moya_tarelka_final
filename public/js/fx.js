// Визуальные эффекты: курсор, 3D-наклон карточек, магнитные кнопки, конфетти, параллакс
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // 1. Заголовок hero по словам
  function splitHeroTitle() {
    const el = document.querySelector(".hero-title");
    if (!el || reduce) return;
    let i = 0;
    function wrap(node) {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
        const s = document.createElement("span");
        s.className = "w";
        s.style.setProperty("--i", i++);
        s.textContent = part;
        frag.appendChild(s);
      });
      return frag;
    }
    Array.from(el.childNodes).forEach(function (n) {
      if (n.nodeType === 3) n.replaceWith(wrap(n));
      else if (n.nodeType === 1) Array.from(n.childNodes).forEach(function (c) { if (c.nodeType === 3) c.replaceWith(wrap(c)); });
    });
    el.classList.add("split-done");
  }

  // 2. Свечение и кольцо за курсором
  function initCursor() {
    if (!fine || reduce) return;
    const glow = document.createElement("div"); glow.id = "cursor-glow";
    const ring = document.createElement("div"); ring.id = "cursor-ring";
    document.body.append(glow, ring);
    let tx = innerWidth / 2, ty = innerHeight / 2, gx = tx, gy = ty, rx = tx, ry = ty;
    window.addEventListener("pointermove", function (e) {
      tx = e.clientX; ty = e.clientY;
      document.body.classList.add("has-cursor");
      const hot = e.target.closest && e.target.closest("a, button, .dish-card, summary, [role='button']");
      ring.classList.toggle("is-hot", !!hot);
    }, { passive: true });
    document.addEventListener("pointerleave", function () { document.body.classList.remove("has-cursor"); });
    (function loop() {
      gx += (tx - gx) * 0.08; gy += (ty - gy) * 0.08;
      rx += (tx - rx) * 0.22; ry += (ty - ry) * 0.22;
      glow.style.transform = "translate3d(" + gx + "px," + gy + "px,0)";
      ring.style.transform = "translate3d(" + rx + "px," + ry + "px,0)";
      requestAnimationFrame(loop);
    })();
  }

  // 3. 3D-наклон и подсветка карточек (делегирование — работает и для динамических карточек)
  function initTilt() {
    if (!fine || reduce) return;
    let current = null;
    function reset(card) {
      if (!card) return;
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
      card.classList.remove("is-tilting");
    }
    document.addEventListener("pointermove", function (e) {
      const card = e.target.closest && e.target.closest(".dish-card, main article.bg-card");
      if (current && current !== card) reset(current);
      current = card;
      if (!card) return;
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      card.style.setProperty("--mx", x + "px");
      card.style.setProperty("--my", y + "px");
      if (card.classList.contains("dish-card")) {
        card.classList.add("is-tilting");
        card.style.setProperty("--ry", ((x / r.width - 0.5) * 12).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((0.5 - y / r.height) * 10).toFixed(2) + "deg");
      }
    }, { passive: true });
    document.addEventListener("pointerleave", function () { reset(current); current = null; });
  }

  // 4. Магнитные кнопки-ссылки
  function initMagnetic() {
    if (!fine || reduce) return;
    const sel = "a.bg-tomato, a.bg-leaf, a.hero-secondary-btn";
    document.addEventListener("pointermove", function (e) {
      const el = e.target.closest && e.target.closest(sel);
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--tx", ((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1) + "px");
      el.style.setProperty("--ty2", ((e.clientY - r.top - r.height / 2) * 0.22).toFixed(1) + "px");
    }, { passive: true });
    document.addEventListener("pointerout", function (e) {
      const el = e.target.closest && e.target.closest(sel);
      if (el && !el.contains(e.relatedTarget)) { el.style.setProperty("--tx", "0px"); el.style.setProperty("--ty2", "0px"); }
    });
  }

  // 5. Конфетти из еды
  const pieces = ["🥑", "🍓", "🥦", "🍋", "🍅", "🌿", "✨", "🥕"];
  window.plateConfetti = function (x, y, count) {
    if (reduce) return;
    const n = count || 26;
    for (let i = 0; i < n; i++) {
      const el = document.createElement("span");
      el.className = "confetti";
      el.textContent = pieces[Math.floor(Math.random() * pieces.length)];
      el.style.left = x + "px";
      el.style.top = y + "px";
      document.body.appendChild(el);
      const ang = Math.random() * Math.PI * 2;
      const power = 90 + Math.random() * 190;
      const dx = Math.cos(ang) * power;
      const dy = Math.sin(ang) * power - 120;
      const rot = (Math.random() - 0.5) * 720;
      el.animate([
        { transform: "translate(0,0) scale(0.4) rotate(0deg)", opacity: 1 },
        { transform: "translate(" + dx * 0.7 + "px," + dy + "px) scale(1.1) rotate(" + rot * 0.6 + "deg)", opacity: 1, offset: 0.45 },
        { transform: "translate(" + dx + "px," + (dy + 330) + "px) scale(0.8) rotate(" + rot + "deg)", opacity: 0 }
      ], { duration: 1100 + Math.random() * 700, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = function () { el.remove(); };
    }
  };

  function initConfetti() {
    document.addEventListener("click", function (e) {
      const cta = e.target.closest && e.target.closest(".hero-section a.bg-tomato");
      if (cta) window.plateConfetti(e.clientX, e.clientY, 22);
    });
    // успешные уведомления тоже празднуем
    if (typeof window.showToast === "function") {
      const orig = window.showToast;
      window.showToast = function (message, type) {
        orig.apply(this, arguments);
        if (type === "success") window.plateConfetti(innerWidth - 90, innerHeight - 110, 18);
      };
    }
  }

  // 6. Параллакс hero
  function initParallax() {
    const hero = document.querySelector(".hero-section");
    if (!hero || reduce) return;
    window.addEventListener("scroll", function () {
      if (window.scrollY < innerHeight * 1.2) hero.style.setProperty("--sy", window.scrollY);
    }, { passive: true });
    if (!fine) return;
    hero.addEventListener("pointermove", function (e) {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      hero.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    }, { passive: true });
  }

  splitHeroTitle();
  initCursor();
  initTilt();
  initMagnetic();
  initConfetti();
  initParallax();
})();
