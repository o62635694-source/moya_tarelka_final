import fs from 'node:fs/promises';
import path from 'node:path';

export interface Dish {
  id: number;
  name: string;
  weight: number;
  liquid: boolean;
  kcal: number;
  p: number;
  f: number;
  c: number;
  prep_time: number;
  ingredients: string;
  recipe: string;
  meals: string[];
  diets: string[];
  allergens: string[];
  img: string | null;
}

export interface PlanRequest {
  id: number;
  user_name: string;
  contact: string;
  goal: string;
  calories: number | null;
  diet: string;
  allergies: string[];
  selected_menu: Array<{ slot: string; id?: number; name: string; kcal: number }>;
  comment: string;
  created_at: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DISHES_FILE = path.join(DATA_DIR, 'dishes.json');
const REQUESTS_FILE = path.join(DATA_DIR, 'requests.json');

let dishesCache: Dish[] | null = null;
let requestsCache: PlanRequest[] | null = null;

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function getAllDishes(): Promise<Dish[]> {
  if (dishesCache !== null) {
    return dishesCache;
  }
  try {
    const raw = await fs.readFile(DISHES_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    dishesCache = Array.isArray(parsed) ? parsed : [];
  } catch {
    dishesCache = [];
  }
  return dishesCache;
}

export async function getDishById(id: number): Promise<Dish | undefined> {
  const dishes = await getAllDishes();
  return dishes.find((d) => d.id === id);
}

async function saveDishes(dishes: Dish[]): Promise<void> {
  await ensureDataDir();
  dishesCache = dishes;
  await fs.writeFile(DISHES_FILE, JSON.stringify(dishes, null, 2), 'utf-8');
}

export async function addDish(input: Omit<Dish, 'id'>): Promise<Dish> {
  const dishes = await getAllDishes();
  const nextId = dishes.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const created: Dish = { id: nextId, ...input };
  const updated = [...dishes, created];
  await saveDishes(updated);
  return created;
}

export async function removeDish(id: number): Promise<boolean> {
  const dishes = await getAllDishes();
  const exists = dishes.some((d) => d.id === id);
  if (!exists) return false;
  const updated = dishes.filter((d) => d.id !== id);
  await saveDishes(updated);
  return true;
}

export async function getAllRequests(): Promise<PlanRequest[]> {
  if (requestsCache !== null) {
    return requestsCache;
  }
  try {
    const raw = await fs.readFile(REQUESTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    requestsCache = Array.isArray(parsed) ? parsed : [];
  } catch {
    requestsCache = [];
  }
  return requestsCache;
}

export async function addRequest(
  input: Omit<PlanRequest, 'id' | 'created_at'>,
): Promise<PlanRequest> {
  const requests = await getAllRequests();
  const nextId = requests.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const created: PlanRequest = {
    id: nextId,
    ...input,
    created_at: new Date().toISOString(),
  };
  const updated = [created, ...requests];
  await ensureDataDir();
  requestsCache = updated;
  await fs.writeFile(REQUESTS_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  return created;
}
