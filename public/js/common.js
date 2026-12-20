// Общие модули для всех страниц: бургер-меню, тема, Toast-уведомления и AI-нутрициолог

(function () {
  // 1. Бургер-меню
  function initBurgerMenu() {
    const burger = document.getElementById("burger");
    const menu = document.getElementById("menu");
    if (!burger || !menu) return;

    burger.addEventListener("click", function () {
      const isHidden = menu.classList.toggle("hidden");
      burger.setAttribute("aria-expanded", String(!isHidden));
    });

    menu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        if (!menu.classList.contains("hidden")) {
          menu.classList.add("hidden");
          burger.setAttribute("aria-expanded", "false");
        }
      });
    });
  }

  // 2. Светлая / Тёмная тема
  function applyTheme(theme, toggleBtn) {
    const isLight = theme === "light";
    document.body.classList.toggle("light", isLight);

    if (toggleBtn) {
      toggleBtn.textContent = isLight ? "🌙 Тёмная" : "☀️ Светлая";
      toggleBtn.setAttribute(
        "aria-label",
        isLight ? "Переключить на тёмную тему" : "Переключить на светлую тему"
      );
    }
  }

  function initThemeToggle() {
    const toggleBtn = document.getElementById("theme-toggle");
    const savedTheme = localStorage.getItem("plate_theme") || "dark";
    applyTheme(savedTheme, toggleBtn);

    if (!toggleBtn) return;

    toggleBtn.addEventListener("click", function () {
      const isCurrentlyLight = document.body.classList.contains("light");
      const nextTheme = isCurrentlyLight ? "dark" : "light";
      localStorage.setItem("plate_theme", nextTheme);
      applyTheme(nextTheme, toggleBtn);
    });
  }

  // 3. Toast-уведомления вместо alert()
  function ensureToastContainer() {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className =
        "fixed bottom-20 right-4 z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm pointer-events-none";
      document.body.appendChild(container);
    }
    return container;
  }

  window.showToast = function (message, type) {
    const container = ensureToastContainer();
    const toast = document.createElement("div");
    const kind = type || "info";

    const borderClass =
      kind === "error"
        ? "border-tomato text-tomato"
        : kind === "success"
          ? "border-leaf text-leaf"
          : "border-line text-ink";

    toast.className =
      "toast-enter pointer-events-auto bg-card border-2 " +
      borderClass +
      " rounded-2xl px-4 py-3 shadow-xl text-sm font-semibold flex items-center justify-between gap-3";

    const textEl = document.createElement("span");
    textEl.textContent = message;

    const closeEl = document.createElement("button");
    closeEl.type = "button";
    closeEl.className = "text-muted hover:text-ink text-base font-bold leading-none";
    closeEl.textContent = "×";
    closeEl.setAttribute("aria-label", "Закрыть уведомление");
    closeEl.addEventListener("click", function () {
      toast.remove();
    });

    toast.appendChild(textEl);
    toast.appendChild(closeEl);
    container.appendChild(toast);

    setTimeout(function () {
      if (toast.parentNode) {
        toast.remove();
      }
    }, 3600);
  };

  // 4. Плавающий AI-Нутрициолог (на всех страницах)
  function getSavedUserContext() {
    try {
      const raw = localStorage.getItem("plate_context");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function initAiChatWidget() {
    if (document.getElementById("ai-chat-fab")) return;

    const chatHistory = [];

    // Плавающая кнопка
    const fab = document.createElement("button");
    fab.id = "ai-chat-fab";
    fab.type = "button";
    fab.className =
      "fixed bottom-4 right-4 z-40 bg-leaf text-paper font-extrabold text-sm px-4 py-3 rounded-2xl shadow-xl hover:opacity-95 flex items-center gap-2 border border-white/15";
    fab.setAttribute("aria-label", "Открыть AI-нутрициолога");

    const dot = document.createElement("span");
    dot.className = "inline-block w-2.5 h-2.5 rounded-full bg-tomato";
    const fabLabel = document.createElement("span");
    fabLabel.textContent = "AI-Нутрициолог";
    fab.appendChild(dot);
    fab.appendChild(fabLabel);

    // Окно чата
    const drawer = document.createElement("section");
    drawer.id = "ai-chat-drawer";
    drawer.className =
      "hidden fixed bottom-20 right-4 z-50 w-[calc(100vw-2rem)] sm:w-96 max-h-[75vh] bg-card border border-line rounded-3xl shadow-2xl flex flex-col overflow-hidden";
    drawer.setAttribute("aria-label", "Чат с AI-нутрициологом");

    // Шапка чата
    const header = document.createElement("div");
    header.className =
      "px-4 py-3.5 border-b border-line bg-paper/70 flex items-center justify-between gap-2";

    const titleWrap = document.createElement("div");
    const title = document.createElement("p");
    title.className = "font-extrabold text-sm text-ink";
    title.textContent = "AI-Нутрициолог";
    const sub = document.createElement("p");
    sub.id = "ai-chat-context-badge";
    sub.className = "text-xs text-muted";
    titleWrap.appendChild(title);
    titleWrap.appendChild(sub);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className =
      "w-8 h-8 rounded-xl border border-line text-muted hover:text-ink font-bold flex items-center justify-center";
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "Свернуть чат");

    header.appendChild(titleWrap);
    header.appendChild(closeBtn);

    // Сообщения
    const messagesBox = document.createElement("div");
    messagesBox.className = "flex-1 overflow-y-auto p-4 space-y-3 text-sm";

    // Быстрые вопросы
    const quickBar = document.createElement("div");
    quickBar.className = "px-4 pb-2 flex flex-wrap gap-1.5";
    const quickQuestions = [
      "Что съесть на ужин?",
      "Чем заменить сладкое?",
      "Сколько воды пить?",
    ];

    // Форма ввода
    const form = document.createElement("form");
    form.className = "p-3 border-t border-line bg-paper/50 flex items-center gap-2";

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Спросите про блюда, калории или замены...";
    input.className =
      "flex-1 bg-card border border-line rounded-xl px-3 py-2 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-leaf";

    const sendBtn = document.createElement("button");
    sendBtn.type = "submit";
    sendBtn.className =
      "bg-tomato text-white font-bold text-sm px-4 py-2 rounded-xl hover:opacity-90 shrink-0";
    sendBtn.textContent = "Отпр.";

    form.appendChild(input);
    form.appendChild(sendBtn);

    drawer.appendChild(header);
    drawer.appendChild(messagesBox);
    drawer.appendChild(quickBar);
    drawer.appendChild(form);

    document.body.appendChild(fab);
    document.body.appendChild(drawer);

    function refreshContextBadge() {
      const ctx = getSavedUserContext();
      if (ctx && ctx.calories) {
        sub.textContent =
          "Норма: " +
          ctx.calories +
          " ккал" +
          (ctx.diet && ctx.diet !== "all" ? " · " + ctx.diet : "");
      } else {
        sub.textContent = "Подберу блюда из базы под ваши цели";
      }
    }

    function appendMessage(role, text) {
      const row = document.createElement("div");
      row.className =
        role === "user" ? "flex justify-end" : "flex justify-start";

      const bubble = document.createElement("div");
      bubble.className =
        role === "user"
          ? "max-w-[85%] rounded-2xl rounded-br-sm bg-leaf text-paper px-3.5 py-2.5 font-medium whitespace-pre-line"
          : "max-w-[88%] rounded-2xl rounded-bl-sm bg-paper border border-line text-ink px-3.5 py-2.5 whitespace-pre-line leading-relaxed";
      bubble.textContent = text;

      row.appendChild(bubble);
      messagesBox.appendChild(row);
      messagesBox.scrollTop = messagesBox.scrollHeight;
      return bubble;
    }

    // Приветствие
    const initialCtx = getSavedUserContext();
    const greeting = initialCtx.calories
      ? "Привет! Вижу вашу норму " +
        initialCtx.calories +
        " ккал" +
        (initialCtx.goal ? " (цель: " + initialCtx.goal.toLowerCase() + ")" : "") +
        ". Подсказать варианты блюд или замены?"
      : "Привет! Я AI-нутрициолог «Моей тарелки». Помогу выбрать блюдо из базы, рассчитать ужин или заменить сладкое.";
    appendMessage("assistant", greeting);

    async function sendChatMessage(text) {
      const clean = text.trim();
      if (!clean) return;

      refreshContextBadge();
      appendMessage("user", clean);
      input.value = "";
      sendBtn.disabled = true;

      const typingEl = appendMessage("assistant", "Подбираю ответ по базе блюд...");

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: clean,
            context: getSavedUserContext(),
            history: chatHistory,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Ошибка чата");
        }
        typingEl.textContent = data.reply;
        chatHistory.push({ role: "user", text: clean });
        chatHistory.push({ role: "assistant", text: data.reply });
      } catch (err) {
        typingEl.textContent =
          "Не удалось получить ответ прямо сейчас. Попробуйте ещё раз чуть позже.";
      } finally {
        sendBtn.disabled = false;
        messagesBox.scrollTop = messagesBox.scrollHeight;
      }
    }

    quickQuestions.forEach(function (qText) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className =
        "text-xs font-semibold px-2.5 py-1 rounded-xl border border-line bg-paper text-muted hover:text-leaf hover:border-leaf";
      chip.textContent = qText;
      chip.addEventListener("click", function () {
        sendChatMessage(qText);
      });
      quickBar.appendChild(chip);
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      sendChatMessage(input.value);
    });

    fab.addEventListener("click", function () {
      refreshContextBadge();
      const willOpen = drawer.classList.contains("hidden");
      drawer.classList.toggle("hidden", !willOpen);
      if (willOpen) {
        input.focus();
      }
    });

    closeBtn.addEventListener("click", function () {
      drawer.classList.add("hidden");
    });
  }


  // 5. Тонкие эффекты: тень шапки, плавное появление блоков, счётчики в hero
  function initFx() {
    const header = document.querySelector("header.sticky");
    function onScroll() {
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!reduce && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          const t = entry.target;
          t.classList.add("is-in");
          io.unobserve(t);
          setTimeout(function () {
            t.classList.remove("reveal", "is-in");
            t.style.removeProperty("--d");
          }, 900);
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });

      document.querySelectorAll(".section-head, .steps > li, .split, .consult, main details").forEach(function (el, i) {
        el.classList.add("reveal");
        el.style.setProperty("--d", (i % 3) * 80 + "ms");
        io.observe(el);
      });
    }

    document.querySelectorAll(".hero-stat-value").forEach(function (el) {
      const match = el.textContent.trim().match(/^(\d+)(\+?)$/);
      if (!match || reduce) return;
      const target = Number(match[1]);
      const suffix = match[2];
      const start = performance.now();
      function step(now) {
        const t = Math.min((now - start) / 1200, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3))) + suffix;
        if (t < 1) requestAnimationFrame(step);
      }
      el.textContent = "0" + suffix;
      requestAnimationFrame(step);
    });
  }

  initBurgerMenu();
  initFx();
  initThemeToggle();
  initAiChatWidget();
})();
