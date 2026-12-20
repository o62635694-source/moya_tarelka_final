// Логика админ-панели (admin.html) — строго без innerHTML для пользовательских данных!
(function () {
  const mealTitles = {
    breakfast: "Завтрак",
    lunch: "Обед",
    dinner: "Ужин",
    snack: "Перекус",
  };

  const statDishes = document.getElementById("stat-dishes");
  const statRequests = document.getElementById("stat-requests");
  const statAvgKcal = document.getElementById("stat-avg-kcal");

  const requestsListEl = document.getElementById("requests-list");
  const refreshReqBtn = document.getElementById("refresh-requests");
  const adminDishesEl = document.getElementById("admin-dishes-list");

  const form = document.getElementById("add-dish-form");
  const dName = document.getElementById("d-name");
  const dImg = document.getElementById("d-img");
  const dKcal = document.getElementById("d-kcal");
  const dP = document.getElementById("d-p");
  const dF = document.getElementById("d-f");
  const dC = document.getElementById("d-c");
  const dWeight = document.getElementById("d-weight");
  const dTime = document.getElementById("d-time");
  const dMeal = document.getElementById("d-meal");
  const dDiet = document.getElementById("d-diet");
  const dIngredients = document.getElementById("d-ingredients");
  const dRecipe = document.getElementById("d-recipe");
  const formError = document.getElementById("add-dish-error");
  const submitBtn = document.getElementById("add-dish-submit");

  // Превью
  const prevImg = document.getElementById("prev-img");
  const prevNoImg = document.getElementById("prev-no-img");
  const prevMeal = document.getElementById("prev-meal");
  const prevDiet = document.getElementById("prev-diet");
  const prevTime = document.getElementById("prev-time");
  const prevName = document.getElementById("prev-name");
  const prevKcal = document.getElementById("prev-kcal");
  const prevMacros = document.getElementById("prev-macros");

  let dishes = [];
  let requests = [];

  function updateStats() {
    if (statDishes) statDishes.textContent = String(dishes.length);
    if (statRequests) statRequests.textContent = String(requests.length);
    if (statAvgKcal) {
      if (dishes.length === 0) {
        statAvgKcal.textContent = "0 ккал";
      } else {
        const sum = dishes.reduce(function (acc, d) {
          return acc + (Number(d.kcal) || 0);
        }, 0);
        statAvgKcal.textContent = Math.round(sum / dishes.length) + " ккал";
      }
    }
  }

  function updatePreview() {
    const imgPath = dImg.value;
    if (imgPath) {
      prevImg.src = imgPath;
      prevImg.classList.remove("hidden");
      prevNoImg.classList.add("hidden");
    } else {
      prevImg.classList.add("hidden");
      prevNoImg.classList.remove("hidden");
    }
    prevName.textContent = dName.value.trim() || "Новое блюдо";
    prevMeal.textContent = mealTitles[dMeal.value] || dMeal.value;
    prevDiet.textContent = dDiet.value;
    prevTime.textContent = (Number(dTime.value) || 15) + " мин";
    prevKcal.textContent =
      (Number(dKcal.value) || 0) + " ккал · " + (Number(dWeight.value) || 300) + " г";
    prevMacros.textContent =
      "Б " +
      (Number(dP.value) || 0) +
      " г · Ж " +
      (Number(dF.value) || 0) +
      " г · У " +
      (Number(dC.value) || 0) +
      " г";
  }

  function renderRequests() {
    requestsListEl.replaceChildren();
    if (requests.length === 0) {
      const empty = document.createElement("p");
      empty.className = "text-sm text-muted py-6 text-center bg-paper border border-line rounded-2xl";
      empty.textContent = "Заявок пока нет.";
      requestsListEl.appendChild(empty);
      return;
    }

    requests.forEach(function (req) {
      const card = document.createElement("article");
      card.className = "bg-paper border border-line rounded-2xl p-4 sm:p-5 space-y-2";

      const top = document.createElement("div");
      top.className = "flex flex-wrap items-center justify-between gap-2";

      const who = document.createElement("p");
      who.className = "font-extrabold text-base text-ink";
      who.textContent = req.user_name + " · " + req.contact;

      const dateEl = document.createElement("span");
      dateEl.className = "text-xs text-muted";
      dateEl.textContent = new Date(req.created_at).toLocaleString("ru-RU");

      top.appendChild(who);
      top.appendChild(dateEl);

      const meta = document.createElement("p");
      meta.className = "text-sm text-leaf font-semibold";
      meta.textContent =
        "Цель: " +
        req.goal +
        (req.calories ? " · Норма: " + req.calories + " ккал" : "") +
        (req.diet ? " · Диета: " + req.diet : "");

      card.appendChild(top);
      card.appendChild(meta);

      if (req.allergies && req.allergies.length > 0) {
        const alg = document.createElement("p");
        alg.className = "text-xs text-tomato font-semibold";
        alg.textContent = "Аллергены: " + req.allergies.join(", ");
        card.appendChild(alg);
      }

      if (req.selected_menu && req.selected_menu.length > 0) {
        const menuLine = document.createElement("p");
        menuLine.className = "text-xs text-muted";
        menuLine.textContent =
          "Выбранное меню: " +
          req.selected_menu
            .map(function (m) {
              return m.slot + ": " + m.name + " (" + m.kcal + " ккал)";
            })
            .join(" | ");
        card.appendChild(menuLine);
      }

      if (req.comment) {
        const commentEl = document.createElement("p");
        commentEl.className = "text-xs text-ink bg-card border border-line rounded-xl px-3 py-2";
        commentEl.textContent = req.comment;
        card.appendChild(commentEl);
      }

      requestsListEl.appendChild(card);
    });
  }

  function renderAdminDishes() {
    adminDishesEl.replaceChildren();

    dishes.forEach(function (dish) {
      const card = document.createElement("article");
      card.className =
        "bg-paper border border-line rounded-2xl p-4 flex flex-col justify-between gap-3";

      const top = document.createElement("div");
      const title = document.createElement("h3");
      title.className = "font-extrabold text-base text-ink";
      title.textContent = dish.name;

      const meta = document.createElement("p");
      meta.className = "text-xs font-semibold text-tomato mt-1";
      meta.textContent =
        dish.kcal + " ккал · Б " + dish.p + " / Ж " + dish.f + " / У " + dish.c;

      const tags = document.createElement("p");
      tags.className = "text-xs text-muted mt-1";
      tags.textContent =
        dish.meals
          .map(function (m) {
            return mealTitles[m] || m;
          })
          .join(", ") +
        " · " +
        dish.diets.join(", ");

      top.appendChild(title);
      top.appendChild(meta);
      top.appendChild(tags);

      const bottom = document.createElement("div");
      bottom.className = "flex items-center justify-between gap-2 pt-2 border-t border-line";

      const viewLink = document.createElement("a");
      viewLink.href = "dish.html?id=" + dish.id;
      viewLink.className = "text-xs font-bold text-leaf hover:underline";
      viewLink.textContent = "Открыть →";

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className =
        "text-xs font-bold text-tomato border border-tomato/40 hover:bg-tomato hover:text-white px-3 py-1.5 rounded-lg";
      delBtn.textContent = "Удалить";
      delBtn.addEventListener("click", async function () {
        delBtn.disabled = true;
        try {
          const res = await fetch("/api/dishes/" + dish.id, { method: "DELETE" });
          if (!res.ok) throw new Error("Не удалось удалить");
          dishes = dishes.filter(function (d) {
            return d.id !== dish.id;
          });
          renderAdminDishes();
          updateStats();
          if (typeof window.showToast === "function") {
            window.showToast("Блюдо удалено из базы.", "info");
          }
        } catch {
          delBtn.disabled = false;
          if (typeof window.showToast === "function") {
            window.showToast("Ошибка при удалении блюда.", "error");
          }
        }
      });

      bottom.appendChild(viewLink);
      bottom.appendChild(delBtn);

      card.appendChild(top);
      card.appendChild(bottom);
      adminDishesEl.appendChild(card);
    });
  }

  async function loadRequests() {
    try {
      const res = await fetch("/api/requests");
      if (!res.ok) throw new Error("HTTP " + res.status);
      requests = await res.json();
      renderRequests();
      updateStats();
    } catch {
      requestsListEl.textContent = "Не удалось загрузить заявки.";
    }
  }

  async function loadDishes() {
    try {
      const res = await fetch("/api/dishes");
      if (!res.ok) throw new Error("HTTP " + res.status);
      dishes = await res.json();
      renderAdminDishes();
      updateStats();
    } catch {
      adminDishesEl.textContent = "Не удалось загрузить блюда.";
    }
  }

  if (form) {
    [dName, dImg, dKcal, dP, dF, dC, dWeight, dTime, dMeal, dDiet].forEach(function (el) {
      if (el) el.addEventListener("input", updatePreview);
      if (el) el.addEventListener("change", updatePreview);
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      formError.classList.add("hidden");

      const selectedAllergies = [];
      document.querySelectorAll(".d-allergy:checked").forEach(function (cb) {
        selectedAllergies.push(cb.value);
      });

      submitBtn.disabled = true;
      submitBtn.textContent = "Сохранение...";

      try {
        const res = await fetch("/api/dishes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: dName.value.trim(),
            img: dImg.value,
            kcal: Number(dKcal.value),
            p: Number(dP.value),
            f: Number(dF.value),
            c: Number(dC.value),
            weight: Number(dWeight.value),
            prep_time: Number(dTime.value),
            meals: [dMeal.value],
            diets: [dDiet.value],
            allergens: selectedAllergies,
            ingredients: dIngredients.value.trim(),
            recipe: dRecipe.value.trim(),
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          formError.textContent = data.error || "Проверьте поля формы.";
          formError.classList.remove("hidden");
          return;
        }

        dishes.push(data);
        renderAdminDishes();
        updateStats();
        form.reset();
        updatePreview();
        if (typeof window.showToast === "function") {
          window.showToast("Блюдо «" + data.name + "» добавлено!", "success");
        }
      } catch {
        formError.textContent = "Ошибка соединения с сервером.";
        formError.classList.remove("hidden");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Сохранить блюдо в базу";
      }
    });
  }

  if (refreshReqBtn) refreshReqBtn.addEventListener("click", loadRequests);

  updatePreview();
  loadRequests();
  loadDishes();
})();
