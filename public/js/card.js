// Единая карточка блюда для главной и каталога
(function () {
  const mealLabels = { breakfast: "Завтрак", snack: "Перекус", lunch: "Обед", dinner: "Ужин" };

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function macro(label, value, color) {
    const chip = el("span", "dc-macro");
    const dot = el("i");
    dot.style.background = color;
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(label + " " + value + " г"));
    return chip;
  }

  window.buildDishCard = function (dish, headingTag) {
    const card = el("article", "dc");
    card.tabIndex = 0;
    card.setAttribute("role", "button");

    function open() {
      if (typeof window.openDishModal === "function") window.openDishModal(dish);
      else window.location.href = "dish.html?id=" + dish.id;
    }
    card.addEventListener("click", open);
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
    });

    // Фото
    const media = el("div", "dc-media");
    if (dish.img) {
      const img = el("img");
      img.src = dish.img;
      img.alt = dish.name;
      img.loading = "lazy";
      media.appendChild(img);
    } else {
      media.appendChild(el("div", "dc-noimg", "Фото скоро появится"));
    }
    const firstMeal = dish.meals && dish.meals[0];
    if (firstMeal) media.appendChild(el("span", "dc-pill dc-meal", mealLabels[firstMeal] || firstMeal));
    if (dish.prep_time) media.appendChild(el("span", "dc-pill dc-time", "⏱ " + dish.prep_time + " мин"));
    card.appendChild(media);

    // Текст
    const body = el("div", "dc-body");
    if (dish.diets && dish.diets.length > 0) body.appendChild(el("p", "dc-diet", dish.diets[0]));
    body.appendChild(el(headingTag || "h3", "dc-title", dish.name));

    const macros = el("div", "dc-macros");
    macros.appendChild(macro("Б", dish.p, "rgb(var(--leaf-rgb))"));
    macros.appendChild(macro("Ж", dish.f, "rgb(var(--tomato-rgb))"));
    macros.appendChild(macro("У", dish.c, "rgb(var(--muted-rgb))"));
    body.appendChild(macros);

    // Низ: калории + действия
    const foot = el("div", "dc-foot");
    const kcal = el("p", "dc-kcal", dish.kcal + " ккал");
    kcal.appendChild(el("small", "", dish.weight + (dish.liquid ? " мл" : " г") + " · порция"));
    foot.appendChild(kcal);

    const actions = el("div", "dc-actions");
    const link = el("a", "dc-link", "Порции");
    link.href = "dish.html?id=" + dish.id;
    link.addEventListener("click", function (e) { e.stopPropagation(); });
    actions.appendChild(link);
    const go = el("span", "dc-go", "→");
    go.setAttribute("aria-hidden", "true");
    actions.appendChild(go);
    foot.appendChild(actions);

    body.appendChild(foot);
    card.appendChild(body);
    return card;
  };
})();
