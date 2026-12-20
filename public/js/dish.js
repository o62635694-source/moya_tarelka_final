// Страница конкретного блюда: загрузка через /api/dishes и масштабирование порции
const mealTitles = {
  breakfast: "Завтрак",
  snack: "Перекус",
  lunch: "Обед",
  dinner: "Ужин",
};

const statusBox = document.getElementById("dish-status");
const dishCard = document.getElementById("dish-card");
const dishImg = document.getElementById("dish-img");
const dishNoImg = document.getElementById("dish-no-img");
const dishTags = document.getElementById("dish-tags");
const dishName = document.getElementById("dish-name");
const dishKcal = document.getElementById("dish-kcal");
const dishWeight = document.getElementById("dish-weight");
const dishP = document.getElementById("dish-p");
const dishF = document.getElementById("dish-f");
const dishC = document.getElementById("dish-c");
const dishIngredients = document.getElementById("dish-ingredients");
const dishRecipe = document.getElementById("dish-recipe");
const dishAllergens = document.getElementById("dish-allergens");
const scaleButtons = document.querySelectorAll(".scale-btn");
const relatedSection = document.getElementById("related-section");
const relatedGrid = document.getElementById("related-grid");

let currentDish = null;

function showDishError(message) {
  if (statusBox) {
    statusBox.textContent = message;
    statusBox.classList.remove("hidden");
  }
  if (dishCard) {
    dishCard.classList.add("hidden");
  }
}

function renderNutrition(dish, scale) {
  const unit = dish.liquid ? " мл" : " г";
  dishKcal.textContent = Math.round(dish.kcal * scale) + " ккал";
  dishWeight.textContent = Math.round(dish.weight * scale) + unit;
  dishP.textContent = Math.round(dish.p * scale) + " г";
  dishF.textContent = Math.round(dish.f * scale) + " г";
  dishC.textContent = Math.round(dish.c * scale) + " г";
}

function updateScaleButtons(activeBtn) {
  scaleButtons.forEach(function (btn) {
    const isActive = btn === activeBtn;
    btn.classList.toggle("border-leaf", isActive);
    btn.classList.toggle("bg-leaf", isActive);
    btn.classList.toggle("text-paper", isActive);
    btn.classList.toggle("border-line", !isActive);
    btn.classList.toggle("bg-paper", !isActive);
    btn.classList.toggle("text-ink", !isActive);
  });
}

function renderDishDetails(dish) {
  currentDish = dish;
  document.title = dish.name + " — Моя тарелка";

  if (dish.img) {
    dishImg.src = dish.img;
    dishImg.alt = dish.name;
    dishImg.classList.remove("hidden");
    dishNoImg.classList.add("hidden");
  } else {
    dishImg.classList.add("hidden");
    dishNoImg.classList.remove("hidden");
  }

  dishTags.replaceChildren();
  dish.meals.forEach(function (meal) {
    const badge = document.createElement("span");
    badge.className = "text-xs font-bold px-3 py-1 rounded-full bg-leaf/15 text-leaf";
    badge.textContent = mealTitles[meal] || meal;
    dishTags.appendChild(badge);
  });

  dish.diets.forEach(function (diet) {
    const badge = document.createElement("span");
    badge.className =
      "text-xs font-semibold px-3 py-1 rounded-full bg-paper border border-line text-muted";
    badge.textContent = diet;
    dishTags.appendChild(badge);
  });

  if (dish.prep_time) {
    const timeBadge = document.createElement("span");
    timeBadge.className =
      "text-xs font-semibold px-3 py-1 rounded-full bg-paper border border-line text-ink";
    timeBadge.textContent = "⏱ " + dish.prep_time + " мин";
    dishTags.appendChild(timeBadge);
  }

  dishName.textContent = dish.name;
  dishIngredients.textContent = dish.ingredients;
  if (dishRecipe) {
    dishRecipe.textContent =
      dish.recipe ||
      "1. Подготовьте свежие ингредиенты.\n2. Приготовьте согласно технологии и подавайте тёплым.";
  }

  dishAllergens.replaceChildren();
  if (!dish.allergens || dish.allergens.length === 0) {
    const okBadge = document.createElement("span");
    okBadge.className = "text-xs font-semibold px-3 py-1 rounded-full bg-leaf/15 text-leaf";
    okBadge.textContent = "Без основных аллергенов";
    dishAllergens.appendChild(okBadge);
  } else {
    dish.allergens.forEach(function (allergen) {
      const warnBadge = document.createElement("span");
      warnBadge.className =
        "text-xs font-semibold px-3 py-1 rounded-full bg-tomato/15 text-tomato";
      warnBadge.textContent = allergen;
      dishAllergens.appendChild(warnBadge);
    });
  }

  renderNutrition(dish, 1);

  statusBox.classList.add("hidden");
  dishCard.classList.remove("hidden");
}

function renderRelatedDishes(allDishes, targetDish) {
  if (!relatedSection || !relatedGrid) return;

  const related = allDishes
    .filter(function (item) {
      if (item.id === targetDish.id) return false;
      return item.meals.some(function (meal) {
        return targetDish.meals.includes(meal);
      });
    })
    .slice(0, 3);

  if (related.length === 0) return;

  relatedGrid.replaceChildren();
  related.forEach(function (item) {
    const link = document.createElement("a");
    link.href = "dish.html?id=" + item.id;
    link.className =
      "dish-card flex flex-col bg-card border border-line rounded-2xl overflow-hidden hover:border-leaf/70 shadow-sm";

    if (item.img) {
      const img = document.createElement("img");
      img.src = item.img;
      img.alt = item.name;
      img.loading = "lazy";
      img.className = "w-full h-40 object-cover";
      link.appendChild(img);
    } else {
      const box = document.createElement("div");
      box.className =
        "w-full h-40 bg-line/40 flex items-center justify-center text-sm font-semibold text-muted";
      box.textContent = "Фото скоро появится";
      link.appendChild(box);
    }

    const body = document.createElement("div");
    body.className = "p-4";

    const title = document.createElement("h3");
    title.className = "font-extrabold text-base leading-snug";
    title.textContent = item.name;

    const meta = document.createElement("p");
    meta.className = "text-xs font-semibold text-tomato mt-1.5";
    const unit = item.liquid ? " мл" : " г";
    meta.textContent = item.kcal + " ккал · " + item.weight + unit;

    body.appendChild(title);
    body.appendChild(meta);
    link.appendChild(body);
    relatedGrid.appendChild(link);
  });

  relatedSection.classList.remove("hidden");
}

async function initDishPage() {
  const params = new URLSearchParams(window.location.search);
  const dishId = Number(params.get("id"));

  if (!params.get("id") || Number.isNaN(dishId)) {
    showDishError("Блюдо не выбрано. Перейдите в базу блюд и нажмите на любую карточку.");
    return;
  }

  try {
    const response = await fetch("/api/dishes");
    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }
    const allDishes = await response.json();
    const found = allDishes.find(function (item) {
      return item.id === dishId;
    });

    if (!found) {
      showDishError("Блюдо с таким номером не найдено.");
      return;
    }

    renderDishDetails(found);
    renderRelatedDishes(allDishes, found);
  } catch {
    showDishError("Не удалось загрузить данные блюда с сервера.");
  }
}

scaleButtons.forEach(function (btn) {
  btn.addEventListener("click", function () {
    if (!currentDish) return;
    const scale = Number(btn.dataset.scale) || 1;
    updateScaleButtons(btn);
    renderNutrition(currentDish, scale);
  });
});

initDishPage();
