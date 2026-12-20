// Планировщик рациона: КБЖУ, кольцо калорий, ИМТ, трекер воды, Pin & Swap меню, список покупок и отправка в БД
const slots = [
  { id: "breakfast", title: "Завтрак" },
  { id: "snack", title: "Перекус" },
  { id: "lunch", title: "Обед" },
  { id: "dinner", title: "Ужин" },
];

const form = document.getElementById("form");
const ageInput = document.getElementById("age");
const heightInput = document.getElementById("height");
const weightInput = document.getElementById("weight");

const ageError = document.getElementById("error-age");
const heightError = document.getElementById("error-height");
const weightError = document.getElementById("error-weight");

const resultPlaceholder = document.getElementById("result-placeholder");
const resultData = document.getElementById("result-data");
const resultKcal = document.getElementById("result-kcal");
const kcalRingProgress = document.getElementById("kcal-ring-progress");
const resultMenuMatch = document.getElementById("result-menu-match");
const resultBmi = document.getElementById("result-bmi");
const resultBmiCat = document.getElementById("result-bmi-cat");
const bmiPointer = document.getElementById("bmi-pointer");

const waterNormLabel = document.getElementById("water-norm-label");
const waterProgressText = document.getElementById("water-progress-text");
const waterMinusBtn = document.getElementById("water-minus");
const waterPlusBtn = document.getElementById("water-plus");

const menuGrid = document.getElementById("menu-grid");
const menuTotal = document.getElementById("menu-total");
const remixBtn = document.getElementById("remix");
const shoppingBtn = document.getElementById("shopping-btn");
const dietSelect = document.getElementById("diet");
const allergyBoxes = document.querySelectorAll(".allergy");

const shoppingModal = document.getElementById("shopping-modal");
const shoppingClose = document.getElementById("shopping-close");
const shoppingListEl = document.getElementById("shopping-list");
const shoppingCopyBtn = document.getElementById("shopping-copy");

const savePlanForm = document.getElementById("save-plan-form");
const spNameInput = document.getElementById("sp-name");
const spContactInput = document.getElementById("sp-contact");
const spCommentInput = document.getElementById("sp-comment");
const spErrName = document.getElementById("sp-err-name");
const spErrContact = document.getElementById("sp-err-contact");
const spServerError = document.getElementById("sp-server-error");
const spSubmitBtn = document.getElementById("sp-submit");
const spSuccess = document.getElementById("sp-success");
const planSummaryBadge = document.getElementById("plan-summary-badge");

const historyBody = document.getElementById("history");
const clearBtn = document.getElementById("clear");

let dishesList = [];
let targetKcal = 0;
let currentGoalText = "Удержать вес";
let currentFactor = 1;
let currentMenu = [null, null, null, null];
let pinnedSlots = [false, false, false, false];

let waterTargetGlasses = 8;
let waterDrunkGlasses = 0;

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function loadWaterState() {
  try {
    const raw = localStorage.getItem("plate_water_" + todayKey());
    waterDrunkGlasses = raw ? Math.max(0, Number(raw) || 0) : 0;
  } catch {
    waterDrunkGlasses = 0;
  }
}

function saveWaterState() {
  localStorage.setItem("plate_water_" + todayKey(), String(waterDrunkGlasses));
  if (waterProgressText) {
    waterProgressText.textContent =
      waterDrunkGlasses + " / " + waterTargetGlasses + " стаканов";
  }
}

function loadHistoryFromStorage() {
  try {
    const raw = localStorage.getItem("plate_history");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

let history = loadHistoryFromStorage();

function getBannedAllergens() {
  const banned = [];
  allergyBoxes.forEach(function (box) {
    if (box.checked) banned.push(box.value);
  });
  return banned;
}

function syncUserContext() {
  const selectedMenu = currentMenu
    .map(function (dish, idx) {
      if (!dish) return null;
      return {
        slot: slots[idx].title,
        id: dish.id,
        name: dish.name,
        kcal: Math.round(dish.kcal * currentFactor),
      };
    })
    .filter(Boolean);

  const ctx = {
    calories: targetKcal || null,
    goal: currentGoalText,
    diet: dietSelect ? dietSelect.value : "all",
    allergies: getBannedAllergens(),
    selectedMenu: selectedMenu,
  };
  localStorage.setItem("plate_context", JSON.stringify(ctx));

  if (planSummaryBadge) {
    if (targetKcal > 0) {
      planSummaryBadge.textContent =
        "Будет сохранено: " +
        targetKcal +
        " ккал · " +
        currentGoalText +
        " · блюд в меню: " +
        selectedMenu.length;
    } else {
      planSummaryBadge.textContent =
        "Сначала выполните расчёт калорий выше, чтобы прикрепить меню к заявке.";
    }
  }
}

async function loadDishesData() {
  try {
    const response = await fetch("/api/dishes");
    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }
    dishesList = await response.json();
  } catch {
    if (menuTotal) {
      menuTotal.textContent = "Не удалось загрузить базу блюд для генерации меню.";
    }
  }
}

function setInputError(inputEl, errorEl, message) {
  if (!inputEl || !errorEl) return;
  if (message === "") {
    errorEl.textContent = "";
    errorEl.classList.add("hidden");
    inputEl.classList.remove("border-tomato");
    inputEl.classList.add("border-line");
  } else {
    errorEl.textContent = message;
    errorEl.classList.remove("hidden");
    inputEl.classList.add("border-tomato");
    inputEl.classList.remove("border-line");
  }
}

function validatePlannerForm() {
  let isValid = true;

  const age = Number(ageInput.value.trim());
  if (ageInput.value.trim() === "" || Number.isNaN(age) || age < 14 || age > 90) {
    setInputError(ageInput, ageError, "Укажите возраст от 14 до 90 лет.");
    isValid = false;
  } else {
    setInputError(ageInput, ageError, "");
  }

  const height = Number(heightInput.value.trim());
  if (heightInput.value.trim() === "" || Number.isNaN(height) || height < 120 || height > 230) {
    setInputError(heightInput, heightError, "Укажите рост от 120 до 230 см.");
    isValid = false;
  } else {
    setInputError(heightInput, heightError, "");
  }

  const weight = Number(weightInput.value.trim());
  if (weightInput.value.trim() === "" || Number.isNaN(weight) || weight < 35 || weight > 250) {
    setInputError(weightInput, weightError, "Укажите вес от 35 до 250 кг.");
    isValid = false;
  } else {
    setInputError(weightInput, weightError, "");
  }

  return isValid;
}

function bmiCategory(bmi) {
  if (bmi < 18.5) return "недостаток веса";
  if (bmi < 25) return "норма";
  if (bmi < 30) return "избыточный вес";
  return "ожирение";
}

function updateCalorieRing(menuKcal) {
  if (!kcalRingProgress || targetKcal <= 0) return;
  const circumference = 2 * Math.PI * 48; // 301.59
  const ratio = menuKcal > 0 ? Math.min(1.15, menuKcal / targetKcal) : 1;
  const clamped = Math.min(1, ratio);
  kcalRingProgress.style.strokeDashoffset = String(circumference * (1 - clamped));

  if (resultMenuMatch && menuKcal > 0) {
    const diff = menuKcal - targetKcal;
    resultMenuMatch.textContent =
      "Меню: " +
      menuKcal +
      " / " +
      targetKcal +
      " ккал (" +
      (diff >= 0 ? "+" + diff : diff) +
      " ккал)";
  }
}

function showResult(bmi, weight) {
  resultPlaceholder.classList.add("hidden");
  resultData.classList.remove("hidden");
  resultKcal.textContent = String(targetKcal);
  resultBmi.textContent = bmi.toFixed(1) + " ";
  resultBmiCat.textContent = "(" + bmiCategory(bmi) + ")";

  // Позиция указателя на цветной шкале ИМТ (15..35 -> 5%..95%)
  if (bmiPointer) {
    const pct = Math.min(95, Math.max(5, ((bmi - 15) / 20) * 100));
    bmiPointer.style.left = pct.toFixed(1) + "%";
  }

  // Норма воды: ~30 мл на кг веса
  const liters = Math.max(1.5, (weight * 0.03)).toFixed(1);
  waterTargetGlasses = Math.max(6, Math.round((Number(liters) * 1000) / 250));
  if (waterNormLabel) {
    waterNormLabel.textContent = liters + " л (" + waterTargetGlasses + " стаканов)";
  }
  saveWaterState();
  updateCalorieRing(0);
}

function setBar(id, grams, percent) {
  const safePercent = Math.min(100, Math.max(0, Math.round(percent)));
  document.getElementById("bar-" + id).style.width = safePercent + "%";
  document.getElementById("txt-" + id).textContent = grams + " г";
}

function showMacros(weight) {
  const protein = Math.round(weight * 1.8);
  const fat = Math.round((targetKcal * 0.25) / 9);
  const carbs = Math.max(0, Math.round((targetKcal - protein * 4 - fat * 9) / 4));

  setBar("p", protein, (protein * 4 * 100) / targetKcal);
  setBar("f", fat, (fat * 9 * 100) / targetKcal);
  setBar("c", carbs, (carbs * 4 * 100) / targetKcal);
}

function isAllowed(dish) {
  const diet = dietSelect.value;
  const dietOk = diet === "all" || dish.diets.includes(diet);
  const banned = getBannedAllergens();
  const allergyOk = !dish.allergens.some(function (allergen) {
    return banned.includes(allergen);
  });
  return dietOk && allergyOk;
}

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function recalculateFactor() {
  let baseSum = 0;
  currentMenu.forEach(function (dish) {
    if (dish) baseSum += dish.kcal;
  });
  currentFactor =
    baseSum === 0 ? 1 : Math.min(1.5, Math.max(0.7, targetKcal / baseSum));
}

function swapSingleSlot(slotIndex) {
  const slot = slots[slotIndex];
  const currentDish = currentMenu[slotIndex];
  const usedIds = currentMenu
    .filter(function (d, idx) {
      return d && idx !== slotIndex;
    })
    .map(function (d) {
      return d.id;
    });

  const candidates = dishesList.filter(function (dish) {
    return (
      dish.meals.includes(slot.id) &&
      isAllowed(dish) &&
      !usedIds.includes(dish.id) &&
      (!currentDish || dish.id !== currentDish.id)
    );
  });

  if (candidates.length === 0) {
    if (typeof window.showToast === "function") {
      window.showToast("Других подходящих блюд для этого приёма нет.", "info");
    }
    return;
  }

  currentMenu[slotIndex] = randomItem(candidates);
  recalculateFactor();
  renderMenu();
}

function createMenuCard(dish, slotIndex, factor) {
  const slotTitle = slots[slotIndex].title;
  const isPinned = pinnedSlots[slotIndex];

  if (dish === null) {
    const emptyCard = document.createElement("article");
    emptyCard.className = "bg-card border border-line rounded-2xl p-5";
    const slotHeading = document.createElement("h3");
    slotHeading.className = "font-bold text-lg";
    slotHeading.textContent = slotTitle;
    const note = document.createElement("p");
    note.className = "text-sm text-muted mt-2";
    note.textContent = "Нет подходящих блюд. Попробуйте ослабить фильтры.";
    emptyCard.appendChild(slotHeading);
    emptyCard.appendChild(note);
    return emptyCard;
  }

  const card = document.createElement("article");
  card.className =
    "dish-card flex flex-col bg-card border " +
    (isPinned ? "border-leaf" : "border-line") +
    " rounded-2xl overflow-hidden shadow-sm";

  // Верхняя панель Pin & Swap
  const toolbar = document.createElement("div");
  toolbar.className =
    "px-4 py-2.5 bg-paper/80 border-b border-line flex items-center justify-between gap-2";

  const slotLabel = document.createElement("span");
  slotLabel.className =
    "text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-leaf/15 text-leaf";
  slotLabel.textContent = slotTitle;

  const actionsWrap = document.createElement("div");
  actionsWrap.className = "flex items-center gap-1.5";

  const pinBtn = document.createElement("button");
  pinBtn.type = "button";
  pinBtn.className =
    "text-xs font-bold px-2.5 py-1 rounded-lg border " +
    (isPinned
      ? "border-leaf bg-leaf text-paper"
      : "border-line bg-card text-muted hover:text-leaf hover:border-leaf");
  pinBtn.textContent = isPinned ? "🔒 Закреплено" : "📌 Закрепить";
  pinBtn.addEventListener("click", function () {
    pinnedSlots[slotIndex] = !pinnedSlots[slotIndex];
    renderMenu();
  });

  const swapBtn = document.createElement("button");
  swapBtn.type = "button";
  swapBtn.className =
    "text-xs font-bold px-2.5 py-1 rounded-lg border border-line bg-card text-ink hover:border-tomato hover:text-tomato";
  swapBtn.textContent = "↻ Заменить";
  swapBtn.addEventListener("click", function () {
    pinnedSlots[slotIndex] = false;
    swapSingleSlot(slotIndex);
  });

  actionsWrap.appendChild(pinBtn);
  actionsWrap.appendChild(swapBtn);
  toolbar.appendChild(slotLabel);
  toolbar.appendChild(actionsWrap);
  card.appendChild(toolbar);

  // Картинка
  if (dish.img) {
    const img = document.createElement("img");
    img.src = dish.img;
    img.alt = dish.name;
    img.loading = "lazy";
    img.className = "w-full h-40 object-cover cursor-pointer";
    img.addEventListener("click", function () {
      if (typeof window.openDishModal === "function") window.openDishModal(dish);
    });
    card.appendChild(img);
  }

  const content = document.createElement("div");
  content.className = "p-5 flex-1 flex flex-col";

  const title = document.createElement("h3");
  title.className = "font-extrabold text-lg leading-snug cursor-pointer hover:text-leaf";
  title.textContent = dish.name;
  title.addEventListener("click", function () {
    if (typeof window.openDishModal === "function") window.openDishModal(dish);
  });
  content.appendChild(title);

  const kcal = Math.round(dish.kcal * factor);
  const weight = Math.round(dish.weight * factor);
  const unit = dish.liquid ? " мл" : " г";

  const kcalLine = document.createElement("p");
  kcalLine.className = "text-sm font-semibold text-tomato mt-2";
  kcalLine.textContent = kcal + " ккал · " + weight + unit;
  content.appendChild(kcalLine);

  const macroLine = document.createElement("p");
  macroLine.className = "text-xs text-muted mt-1";
  macroLine.textContent =
    "Б " +
    Math.round(dish.p * factor) +
    " г · Ж " +
    Math.round(dish.f * factor) +
    " г · У " +
    Math.round(dish.c * factor) +
    " г";
  content.appendChild(macroLine);

  const ingredientsLine = document.createElement("p");
  ingredientsLine.className = "text-xs text-muted mt-3 line-clamp-2";
  ingredientsLine.textContent = "Состав: " + dish.ingredients;
  content.appendChild(ingredientsLine);

  const bottomLink = document.createElement("a");
  bottomLink.href = "dish.html?id=" + dish.id;
  bottomLink.className = "mt-auto pt-3 text-xs font-bold text-leaf hover:underline";
  bottomLink.textContent = "Открыть карточку блюда →";
  content.appendChild(bottomLink);

  card.appendChild(content);
  return card;
}

function renderMenu() {
  menuGrid.replaceChildren();
  let totalKcal = 0;
  let totalP = 0;
  let totalF = 0;
  let totalC = 0;

  currentMenu.forEach(function (dish, index) {
    if (dish !== null) {
      totalKcal += Math.round(dish.kcal * currentFactor);
      totalP += Math.round(dish.p * currentFactor);
      totalF += Math.round(dish.f * currentFactor);
      totalC += Math.round(dish.c * currentFactor);
    }
    const card = createMenuCard(dish, index, currentFactor);
    menuGrid.appendChild(card);
  });

  menuTotal.textContent =
    "Итого за день: " +
    totalKcal +
    " / " +
    targetKcal +
    " ккал · Б " +
    totalP +
    " г · Ж " +
    totalF +
    " г · У " +
    totalC +
    " г.";

  updateCalorieRing(totalKcal);
  syncUserContext();
}

function buildMenu() {
  if (targetKcal === 0 || dishesList.length === 0) return;

  const options = slots.map(function (slot) {
    return dishesList.filter(function (dish) {
      return dish.meals.includes(slot.id) && isAllowed(dish);
    });
  });

  // Если блюдо закреплено и всё ещё подходит под фильтры, сохраняем его
  const lockedDishes = currentMenu.map(function (dish, idx) {
    if (pinnedSlots[idx] && dish && isAllowed(dish)) {
      return dish;
    }
    pinnedSlots[idx] = false;
    return null;
  });

  let bestSet = null;
  let bestDiff = Infinity;

  for (let i = 0; i < 50; i++) {
    const usedIds = lockedDishes
      .filter(Boolean)
      .map(function (d) {
        return d.id;
      });

    const candidate = options.map(function (list, idx) {
      if (lockedDishes[idx]) return lockedDishes[idx];
      const free = list.filter(function (dish) {
        return !usedIds.includes(dish.id);
      });
      if (free.length === 0) return null;
      const chosen = randomItem(free);
      usedIds.push(chosen.id);
      return chosen;
    });

    let sum = 0;
    candidate.forEach(function (dish) {
      if (dish) sum += dish.kcal;
    });

    const diff = Math.abs(sum - targetKcal);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSet = candidate;
    }
  }

  currentMenu = bestSet || [null, null, null, null];
  recalculateFactor();
  renderMenu();
}

// Автоматический список покупок
function openShoppingModal() {
  const activeDishes = currentMenu.filter(Boolean);
  if (activeDishes.length === 0) {
    if (typeof window.showToast === "function") {
      window.showToast("Сначала рассчитайте и соберите меню на день.", "info");
    }
    return;
  }

  const rawItems = [];
  activeDishes.forEach(function (dish) {
    dish.ingredients
      .replace(/\.$/, "")
      .split(",")
      .forEach(function (part) {
        const clean = part.trim();
        if (clean) rawItems.push(clean);
      });
  });

  shoppingListEl.replaceChildren();
  rawItems.forEach(function (itemText) {
    const label = document.createElement("label");
    label.className =
      "flex items-center gap-3 p-2.5 rounded-xl bg-paper border border-line cursor-pointer hover:border-leaf";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "accent-leaf w-4 h-4";

    const span = document.createElement("span");
    span.className = "text-ink";
    span.textContent = itemText;

    cb.addEventListener("change", function () {
      span.classList.toggle("line-through", cb.checked);
      span.classList.toggle("text-muted", cb.checked);
    });

    label.appendChild(cb);
    label.appendChild(span);
    shoppingListEl.appendChild(label);
  });

  shoppingModal.dataset.copyText = rawItems
    .map(function (item) {
      return "• " + item;
    })
    .join("\n");

  shoppingModal.classList.remove("hidden");
}

// История расчётов в таблице (без innerHTML)
function renderHistory() {
  if (!historyBody) return;
  historyBody.replaceChildren();

  if (history.length === 0) {
    const emptyRow = document.createElement("tr");
    const emptyCell = document.createElement("td");
    emptyCell.colSpan = 4;
    emptyCell.className = "p-4 text-muted text-center";
    emptyCell.textContent = "Пока пусто. Сделайте первый расчёт выше.";
    emptyRow.appendChild(emptyCell);
    historyBody.appendChild(emptyRow);
    return;
  }

  history
    .slice()
    .reverse()
    .forEach(function (item) {
      const row = document.createElement("tr");
      row.className = "border-t border-line";

      const dateCell = document.createElement("td");
      dateCell.className = "p-3";
      dateCell.textContent = item.date;

      const weightCell = document.createElement("td");
      weightCell.className = "p-3 font-semibold";
      weightCell.textContent = item.weight + " кг";

      const goalCell = document.createElement("td");
      goalCell.className = "p-3";
      goalCell.textContent = item.goal;

      const kcalCell = document.createElement("td");
      kcalCell.className = "p-3 font-bold text-leaf";
      kcalCell.textContent = item.kcal + " ккал";

      row.appendChild(dateCell);
      row.appendChild(weightCell);
      row.appendChild(goalCell);
      row.appendChild(kcalCell);
      historyBody.appendChild(row);
    });
}

function saveHistory(weight, goalText) {
  history.push({
    date: new Date().toLocaleDateString("ru-RU"),
    weight: weight,
    goal: goalText,
    kcal: targetKcal,
  });
  localStorage.setItem("plate_history", JSON.stringify(history));
  renderHistory();
}

function initSavePlanForm() {
  if (!savePlanForm) return;

  spNameInput.addEventListener("input", function () {
    setInputError(spNameInput, spErrName, "");
  });
  spContactInput.addEventListener("input", function () {
    setInputError(spContactInput, spErrContact, "");
  });

  savePlanForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    spSuccess.classList.add("hidden");
    spServerError.classList.add("hidden");

    const userName = spNameInput.value.trim();
    const contact = spContactInput.value.trim();
    const comment = spCommentInput.value.trim();

    let valid = true;
    if (userName.length < 2) {
      setInputError(spNameInput, spErrName, "Введите имя (минимум 2 символа).");
      valid = false;
    }
    if (!contact) {
      setInputError(spContactInput, spErrContact, "Укажите email, телефон или @telegram.");
      valid = false;
    }
    if (!valid) return;

    const selectedMenu = currentMenu
      .map(function (dish, idx) {
        if (!dish) return null;
        return {
          slot: slots[idx].title,
          id: dish.id,
          name: dish.name,
          kcal: Math.round(dish.kcal * currentFactor),
        };
      })
      .filter(Boolean);

    spSubmitBtn.disabled = true;
    spSubmitBtn.textContent = "Сохранение...";

    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_name: userName,
          contact: contact,
          goal: currentGoalText,
          calories: targetKcal > 0 ? targetKcal : null,
          diet: dietSelect ? dietSelect.value : "Любой",
          allergies: getBannedAllergens(),
          selected_menu: selectedMenu,
          comment: comment,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.errors?.user_name) setInputError(spNameInput, spErrName, data.errors.user_name);
        if (data.errors?.contact) setInputError(spContactInput, spErrContact, data.errors.contact);
        spServerError.textContent = data.error || "Проверьте правильность данных.";
        spServerError.classList.remove("hidden");
        return;
      }

      spSuccess.textContent =
        "Рацион и заявка сохранены для " + data.user_name + "! Специалист свяжется с вами.";
      spSuccess.classList.remove("hidden");
      if (typeof window.showToast === "function") {
        window.showToast("Рацион сохранён в базе!", "success");
      }
      savePlanForm.reset();
    } catch {
      spServerError.textContent = "Ошибка соединения с сервером.";
      spServerError.classList.remove("hidden");
    } finally {
      spSubmitBtn.disabled = false;
      spSubmitBtn.textContent = "Сохранить рацион и отправить";
    }
  });
}

function initPlanner() {
  if (!form) return;

  loadWaterState();

  [
    [ageInput, ageError],
    [heightInput, heightError],
    [weightInput, weightError],
  ].forEach(function (pair) {
    pair[0].addEventListener("input", function () {
      setInputError(pair[0], pair[1], "");
    });
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!validatePlannerForm()) return;

    const sex = document.getElementById("sex").value;
    const age = Number(ageInput.value.trim());
    const height = Number(heightInput.value.trim());
    const weight = Number(weightInput.value.trim());
    const activity = Number(document.getElementById("activity").value);
    const goalSelect = document.getElementById("goal");
    const goalFactor = Number(goalSelect.value);
    currentGoalText = goalSelect.options[goalSelect.selectedIndex].text;

    let bmr = 10 * weight + 6.25 * height - 5 * age;
    bmr = sex === "male" ? bmr + 5 : bmr - 161;
    targetKcal = Math.round(bmr * activity * goalFactor);

    const bmi = weight / ((height / 100) * (height / 100));

    showResult(bmi, weight);
    showMacros(weight);
    buildMenu();
    saveHistory(weight, currentGoalText);
  });

  if (waterPlusBtn) {
    waterPlusBtn.addEventListener("click", function () {
      waterDrunkGlasses = Math.min(20, waterDrunkGlasses + 1);
      saveWaterState();
    });
  }
  if (waterMinusBtn) {
    waterMinusBtn.addEventListener("click", function () {
      waterDrunkGlasses = Math.max(0, waterDrunkGlasses - 1);
      saveWaterState();
    });
  }

  if (remixBtn) remixBtn.addEventListener("click", buildMenu);
  if (dietSelect) dietSelect.addEventListener("change", buildMenu);
  allergyBoxes.forEach(function (box) {
    box.addEventListener("change", buildMenu);
  });

  if (shoppingBtn) shoppingBtn.addEventListener("click", openShoppingModal);
  if (shoppingClose) {
    shoppingClose.addEventListener("click", function () {
      shoppingModal.classList.add("hidden");
    });
  }
  if (shoppingModal) {
    shoppingModal.addEventListener("click", function (e) {
      if (e.target === shoppingModal) shoppingModal.classList.add("hidden");
    });
  }
  if (shoppingCopyBtn) {
    shoppingCopyBtn.addEventListener("click", async function () {
      const text = "Список покупок (Моя тарелка):\n" + (shoppingModal.dataset.copyText || "");
      try {
        await navigator.clipboard.writeText(text);
        if (typeof window.showToast === "function") {
          window.showToast("Список покупок скопирован!", "success");
        }
      } catch {
        if (typeof window.showToast === "function") {
          window.showToast("Не удалось скопировать в буфер обмена.", "error");
        }
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      history = [];
      localStorage.removeItem("plate_history");
      renderHistory();
      if (typeof window.showToast === "function") {
        window.showToast("История расчётов очищена.", "info");
      }
    });
  }

  initSavePlanForm();
  renderHistory();
  loadDishesData();
  syncUserContext();
}

initPlanner();
