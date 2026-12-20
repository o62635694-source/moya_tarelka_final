// Главная страница: загрузка блюд из /api/dishes со skeleton-заглушками, поиском и фильтрами
const mealLabels = {
  breakfast: "Завтрак",
  snack: "Перекус",
  lunch: "Обед",
  dinner: "Ужин",
};

let allDishes = [];
let activeFilter = "all";

const catalogGrid = document.getElementById("catalog-grid");
const catalogStatus = document.getElementById("catalog-status");
const searchInput = document.getElementById("catalog-search");
const filterButtons = document.querySelectorAll(".filter-btn");

function setCatalogStatus(message) {
  if (!catalogStatus) return;
  if (message === "") {
    catalogStatus.textContent = "";
    catalogStatus.classList.add("hidden");
  } else {
    catalogStatus.textContent = message;
    catalogStatus.classList.remove("hidden");
  }
}

function renderSkeletons(count) {
  if (!catalogGrid) return;
  catalogGrid.replaceChildren();
  for (let i = 0; i < count; i++) {
    const skel = document.createElement("div");
    skel.className =
      "skeleton-pulse bg-card border border-line rounded-2xl overflow-hidden";
    const imgBox = document.createElement("div");
    imgBox.className = "w-full h-48 bg-line/40";
    const body = document.createElement("div");
    body.className = "p-5 space-y-3";
    const l1 = document.createElement("div");
    l1.className = "h-4 w-24 bg-line/50 rounded-full";
    const l2 = document.createElement("div");
    l2.className = "h-5 w-3/4 bg-line/50 rounded-lg";
    const l3 = document.createElement("div");
    l3.className = "h-4 w-1/2 bg-line/40 rounded-lg";
    body.appendChild(l1);
    body.appendChild(l2);
    body.appendChild(l3);
    skel.appendChild(imgBox);
    skel.appendChild(body);
    catalogGrid.appendChild(skel);
  }
}

function createDishCard(dish) {
  return window.buildDishCard(dish, "h3");
}

function renderDishes(list) {
  if (!catalogGrid) return;
  catalogGrid.replaceChildren();

  if (list.length === 0) {
    setCatalogStatus("Ничего не найдено. Попробуйте другой запрос или фильтр.");
    return;
  }

  setCatalogStatus("");
  list.forEach(function (dish) {
    catalogGrid.appendChild(createDishCard(dish));
  });
}

function applyCatalogFilters() {
  const query = searchInput ? searchInput.value.trim().toLowerCase() : "";

  const filtered = allDishes.filter(function (dish) {
    let matchesCategory = false;

    if (activeFilter === "all") {
      matchesCategory = true;
    } else if (dish.meals.includes(activeFilter)) {
      matchesCategory = true;
    } else if (dish.diets.includes(activeFilter)) {
      matchesCategory = true;
    }

    const matchesSearch =
      query === "" ||
      dish.name.toLowerCase().includes(query) ||
      dish.ingredients.toLowerCase().includes(query);

    return matchesCategory && matchesSearch;
  });

  renderDishes(filtered);
}

function updateFilterButtons(clickedBtn) {
  filterButtons.forEach(function (btn) {
    const isActive = btn === clickedBtn;
    btn.classList.toggle("border-leaf", isActive);
    btn.classList.toggle("bg-leaf", isActive);
    btn.classList.toggle("text-paper", isActive);
    btn.classList.toggle("border-line", !isActive);
    btn.classList.toggle("bg-card", !isActive);
    btn.classList.toggle("text-ink", !isActive);
  });
}

async function loadCatalog() {
  if (!catalogGrid) return;
  setCatalogStatus("");
  renderSkeletons(6);

  try {
    const response = await fetch("/api/dishes");
    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }
    allDishes = await response.json();
    applyCatalogFilters();
  } catch (error) {
    catalogGrid.replaceChildren();
    setCatalogStatus("Не удалось загрузить базу блюд с сервера.");
  }
}

if (searchInput) {
  searchInput.addEventListener("input", applyCatalogFilters);
}

filterButtons.forEach(function (btn) {
  btn.addEventListener("click", function () {
    activeFilter = btn.dataset.filter || "all";
    updateFilterButtons(btn);
    applyCatalogFilters();
  });
});

loadCatalog();
