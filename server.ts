import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import {
  addDish,
  addRequest,
  getAllDishes,
  getAllRequests,
  getDishById,
  removeDish,
} from './server/store.ts';
import { getNutritionChatReply, type ChatContext, type ChatHistoryTurn } from './server/nutritionAi.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

app.use(express.json({ limit: '1mb' }));

// Static assets
app.use(express.static(PUBLIC_DIR));

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isSafeImagePath(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('images/')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidEmailOrContact(value: string): boolean {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (emailPattern.test(value)) return true;
  const telegramPattern = /^@[a-zA-Z0-9_]{3,32}$/;
  if (telegramPattern.test(value)) return true;
  const phonePattern = /^\+?[\d\s\-()]{10,18}$/;
  const digits = value.replace(/\D/g, '');
  return phonePattern.test(value) && digits.length >= 10 && digits.length <= 15;
}

// GET /api/dishes — list & filter dishes
app.get('/api/dishes', async (req: Request, res: Response) => {
  try {
    let dishes = await getAllDishes();
    const category = sanitizeText(req.query.category, 40);
    const diet = sanitizeText(req.query.diet, 40);
    const q = sanitizeText(req.query.q, 100).toLowerCase();
    const maxKcal = Number(req.query.maxKcal);
    const sort = sanitizeText(req.query.sort, 40);

    if (category && category !== 'all') {
      dishes = dishes.filter((d) => d.meals.includes(category));
    }
    if (diet && diet !== 'all') {
      dishes = dishes.filter((d) => d.diets.includes(diet));
    }
    if (!Number.isNaN(maxKcal) && maxKcal > 0) {
      dishes = dishes.filter((d) => d.kcal <= maxKcal);
    }
    if (q) {
      dishes = dishes.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.ingredients.toLowerCase().includes(q),
      );
    }

    if (sort === 'kcal-asc') {
      dishes = [...dishes].sort((a, b) => a.kcal - b.kcal);
    } else if (sort === 'kcal-desc') {
      dishes = [...dishes].sort((a, b) => b.kcal - a.kcal);
    } else if (sort === 'protein-desc') {
      dishes = [...dishes].sort((a, b) => b.p - a.p);
    } else if (sort === 'time-asc') {
      dishes = [...dishes].sort((a, b) => a.prep_time - b.prep_time);
    }

    res.json(dishes);
  } catch (error) {
    console.error('GET /api/dishes error:', error);
    res.status(500).json({ error: 'Не удалось загрузить блюда.' });
  }
});

// Compatibility route for legacy static fetch
app.get('/data/dishes.json', async (_req: Request, res: Response) => {
  try {
    const dishes = await getAllDishes();
    res.json(dishes);
  } catch {
    res.status(500).json({ error: 'Не удалось загрузить блюда.' });
  }
});

// GET /api/dishes/:id
app.get('/api/dishes/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Некорректный ID блюда.' });
    return;
  }
  try {
    const dish = await getDishById(id);
    if (!dish) {
      res.status(404).json({ error: 'Блюдо не найдено.' });
      return;
    }
    res.json(dish);
  } catch (error) {
    console.error('GET /api/dishes/:id error:', error);
    res.status(500).json({ error: 'Ошибка сервера.' });
  }
});

// POST /api/dishes — create dish with validation (201 / 400)
app.post('/api/dishes', async (req: Request, res: Response) => {
  const body = req.body ?? {};
  const errors: Record<string, string> = {};

  const name = sanitizeText(body.name, 120);
  if (name.length < 2) errors.name = 'Введите название блюда (минимум 2 символа).';

  const kcal = Number(body.kcal ?? body.calories);
  if (!Number.isFinite(kcal) || kcal < 20 || kcal > 3000) {
    errors.kcal = 'Калорийность должна быть от 20 до 3000 ккал.';
  }

  const p = Number(body.p ?? body.protein);
  if (!Number.isFinite(p) || p < 0 || p > 300) {
    errors.p = 'Белки должны быть от 0 до 300 г.';
  }

  const f = Number(body.f ?? body.fats);
  if (!Number.isFinite(f) || f < 0 || f > 300) {
    errors.f = 'Жиры должны быть от 0 до 300 г.';
  }

  const c = Number(body.c ?? body.carbs);
  if (!Number.isFinite(c) || c < 0 || c > 400) {
    errors.c = 'Углеводы должны быть от 0 до 400 г.';
  }

  const weight = Number(body.weight ?? 300);
  if (!Number.isFinite(weight) || weight < 30 || weight > 2000) {
    errors.weight = 'Вес порции должен быть от 30 до 2000 г/мл.';
  }

  const prepTime = Number(body.prep_time ?? 15);
  if (!Number.isFinite(prepTime) || prepTime < 1 || prepTime > 240) {
    errors.prep_time = 'Время готовки должно быть от 1 до 240 минут.';
  }

  const mealsRaw: unknown[] = Array.isArray(body.meals)
    ? body.meals
    : typeof body.category === 'string' && body.category
      ? [body.category]
      : [];
  const allowedMeals = new Set(['breakfast', 'lunch', 'dinner', 'snack']);
  const meals = mealsRaw
    .map((m) => String(m).trim())
    .filter((m) => allowedMeals.has(m));
  if (meals.length === 0) {
    errors.meals = 'Выберите хотя бы одну категорию приёма пищи.';
  }

  const dietsRaw: unknown[] = Array.isArray(body.diets)
    ? body.diets
    : typeof body.diet === 'string' && body.diet
      ? [body.diet]
      : ['Классическая'];
  const diets = dietsRaw.map((d) => sanitizeText(d, 40)).filter(Boolean);
  if (diets.length === 0) {
    errors.diets = 'Укажите хотя бы один тип питания.';
  }

  const ingredients = sanitizeText(body.ingredients, 600);
  if (ingredients.length < 3) {
    errors.ingredients = 'Укажите состав блюда.';
  }

  const recipe =
    sanitizeText(body.recipe, 1200) ||
    '1. Подготовьте свежие ингредиенты.\n2. Приготовьте согласно базовой технологии и подавайте тёплым.';

  const allergens: string[] = Array.isArray(body.allergens)
    ? body.allergens.map((a: unknown) => sanitizeText(a, 50)).filter(Boolean)
    : [];

  const imgRaw = sanitizeText(body.img ?? body.image_url ?? '', 300);
  if (!isSafeImagePath(imgRaw)) {
    errors.img = 'Укажите путь вида images/... или корректный http(s) URL.';
  }

  if (Object.keys(errors).length > 0) {
    res.status(400).json({
      error: Object.values(errors)[0],
      errors,
    });
    return;
  }

  try {
    const created = await addDish({
      name,
      weight: Math.round(weight),
      liquid: Boolean(body.liquid),
      kcal: Math.round(kcal),
      p: Math.round(p),
      f: Math.round(f),
      c: Math.round(c),
      prep_time: Math.round(prepTime),
      ingredients,
      recipe,
      meals,
      diets,
      allergens,
      img: imgRaw || null,
    });
    res.status(201).json(created);
  } catch (error) {
    console.error('POST /api/dishes error:', error);
    res.status(500).json({ error: 'Не удалось сохранить блюдо.' });
  }
});

// DELETE /api/dishes/:id — remove dish (204 / 404)
app.delete('/api/dishes/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Некорректный ID блюда.' });
    return;
  }
  try {
    const deleted = await removeDish(id);
    if (!deleted) {
      res.status(404).json({ error: 'Блюдо не найдено.' });
      return;
    }
    res.status(204).send();
  } catch (error) {
    console.error('DELETE /api/dishes/:id error:', error);
    res.status(500).json({ error: 'Не удалось удалить блюдо.' });
  }
});

// GET /api/requests — list saved plans & consultation requests
app.get('/api/requests', async (_req: Request, res: Response) => {
  try {
    const list = await getAllRequests();
    res.json(list);
  } catch (error) {
    console.error('GET /api/requests error:', error);
    res.status(500).json({ error: 'Не удалось загрузить заявки.' });
  }
});

// POST /api/requests — save user plan / consultation request (201 / 400)
app.post('/api/requests', async (req: Request, res: Response) => {
  const body = req.body ?? {};
  const errors: Record<string, string> = {};

  const userName = sanitizeText(body.user_name ?? body.name, 100);
  if (userName.length < 2) {
    errors.user_name = 'Пожалуйста, введите имя (минимум 2 символа).';
  }

  const contact = sanitizeText(body.contact, 120);
  if (!contact || !isValidEmailOrContact(contact)) {
    errors.contact =
      'Укажите корректный email, телефон (+7...) или Telegram (@username).';
  }

  const goal = sanitizeText(body.goal, 200) || 'Консультация по рациону';
  const comment = sanitizeText(body.comment, 800);
  const diet = sanitizeText(body.diet, 50) || 'Любой';

  const rawCalories = body.calories;
  let calories: number | null = null;
  if (rawCalories !== undefined && rawCalories !== null && rawCalories !== '') {
    const parsedCal = Number(rawCalories);
    if (!Number.isFinite(parsedCal) || parsedCal < 600 || parsedCal > 8000) {
      errors.calories = 'Калорийность должна быть от 600 до 8000 ккал.';
    } else {
      calories = Math.round(parsedCal);
    }
  }

  const allergies: string[] = Array.isArray(body.allergies)
    ? body.allergies.map((a: unknown) => sanitizeText(a, 50)).filter(Boolean)
    : [];

  const selectedMenu = Array.isArray(body.selected_menu)
    ? body.selected_menu.slice(0, 8).map((item: Record<string, unknown>) => ({
        slot: sanitizeText(item?.slot, 40) || 'Приём пищи',
        id: typeof item?.id === 'number' ? item.id : undefined,
        name: sanitizeText(item?.name, 120),
        kcal: Number.isFinite(Number(item?.kcal)) ? Math.round(Number(item?.kcal)) : 0,
      })).filter((item: { name: string }) => item.name.length > 0)
    : [];

  if (Object.keys(errors).length > 0) {
    res.status(400).json({
      error: Object.values(errors)[0],
      errors,
    });
    return;
  }

  try {
    const created = await addRequest({
      user_name: userName,
      contact,
      goal,
      calories,
      diet,
      allergies,
      selected_menu: selectedMenu,
      comment,
    });
    res.status(201).json(created);
  } catch (error) {
    console.error('POST /api/requests error:', error);
    res.status(500).json({ error: 'Не удалось сохранить заявку.' });
  }
});

// POST /api/chat — AI Nutritionist chat with Gemini + smart local fallback
app.post('/api/chat', async (req: Request, res: Response) => {
  const body = req.body ?? {};
  const message = sanitizeText(body.message, 600);
  if (!message) {
    res.status(400).json({ error: 'Введите вопрос для AI-нутрициолога.' });
    return;
  }

  const context: ChatContext = {
    calories: Number.isFinite(Number(body.context?.calories))
      ? Number(body.context.calories)
      : null,
    goal: sanitizeText(body.context?.goal, 80),
    diet: sanitizeText(body.context?.diet, 50),
    allergies: Array.isArray(body.context?.allergies)
      ? body.context.allergies.map((a: unknown) => sanitizeText(a, 50)).filter(Boolean)
      : [],
    selectedMenu: Array.isArray(body.context?.selectedMenu)
      ? body.context.selectedMenu.slice(0, 6).map((m: Record<string, unknown>) => ({
          slot: sanitizeText(m?.slot, 40),
          name: sanitizeText(m?.name, 100),
          kcal: Number(m?.kcal) || 0,
        }))
      : [],
  };

  const history: ChatHistoryTurn[] = Array.isArray(body.history)
    ? body.history
        .slice(-8)
        .filter(
          (h: unknown): h is { role: string; text: string } =>
            Boolean(h && typeof h === 'object' && 'text' in h),
        )
        .map((h: { role: string; text: string }) => ({
          role: h.role === 'assistant' ? 'assistant' : 'user',
          text: sanitizeText(h.text, 500),
        }))
    : [];

  try {
    const dishes = await getAllDishes();
    const result = await getNutritionChatReply(message, context, history, dishes);
    res.json(result);
  } catch (error) {
    console.error('POST /api/chat error:', error);
    res.status(500).json({ error: 'Чат временно недоступен.' });
  }
});

// Fallback for direct page routes
app.get('/', (_req: Request, res: Response) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Моя тарелка server running at http://0.0.0.0:${PORT}`);
});
