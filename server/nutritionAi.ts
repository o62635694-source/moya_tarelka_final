import { GoogleGenAI } from '@google/genai';
import type { Dish } from './store.ts';

export interface ChatContext {
  calories?: number | null;
  goal?: string;
  diet?: string;
  allergies?: string[];
  selectedMenu?: Array<{ slot: string; name: string; kcal: number }>;
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

const SYSTEM_PROMPT = `Ты — дружелюбный и профессиональный AI-нутрициолог сервиса «Моя тарелка».
Отвечай на русском языке кратко, понятно и по делу (3–6 предложений, при необходимости используй аккуратные списки).
Всегда опирайся на реальные блюда из базы сервиса, переданные в контексте, учитывай калории, тип питания и аллергии пользователя.
Никогда не придумывай медицинские диагнозы; при хронических заболеваниях советуй обратиться к врачу.`;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildContextBlock(ctx: ChatContext, dishes: Dish[]): string {
  const filteredDishes = dishes.filter((d) => {
    const dietOk = !ctx.diet || ctx.diet === 'all' || d.diets.includes(ctx.diet);
    const allergyOk =
      !ctx.allergies?.length ||
      !d.allergens.some((a) => ctx.allergies!.includes(a));
    return dietOk && allergyOk;
  });

  const dishSummary = (filteredDishes.length > 0 ? filteredDishes : dishes)
    .slice(0, 22)
    .map(
      (d) =>
        `• ${d.name} (${d.kcal} ккал, Б:${d.p} Ж:${d.f} У:${d.c}, ${d.meals.join('/')}, диеты: ${d.diets.join('/')}${d.allergens.length ? `, аллергены: ${d.allergens.join(', ')}` : ''})`,
    )
    .join('\n');

  const userLines: string[] = [];
  if (ctx.calories) userLines.push(`Суточная норма: ${ctx.calories} ккал`);
  if (ctx.goal) userLines.push(`Цель: ${ctx.goal}`);
  if (ctx.diet && ctx.diet !== 'all') userLines.push(`Диета: ${ctx.diet}`);
  if (ctx.allergies?.length) userLines.push(`Исключённые аллергены: ${ctx.allergies.join(', ')}`);
  if (ctx.selectedMenu?.length) {
    userLines.push(
      `Текущее меню пользователя: ${ctx.selectedMenu.map((m) => `${m.slot}: ${m.name} (${m.kcal} ккал)`).join('; ')}`,
    );
  }

  return `Параметры пользователя:\n${userLines.length ? userLines.join('\n') : 'Параметры пока не заполнены (можно предложить заполнить калькулятор на странице Подбора рациона).'}\n\nДоступные блюда из базы:\n${dishSummary}`;
}

export function generateLocalNutritionReply(
  message: string,
  ctx: ChatContext,
  dishes: Dish[],
): string {
  const q = message.toLowerCase();
  const allergies = ctx.allergies || [];
  const diet = ctx.diet && ctx.diet !== 'all' ? ctx.diet : null;

  const safeDishes = dishes.filter((d) => {
    const dietOk = !diet || d.diets.includes(diet);
    const allergyOk = !d.allergens.some((a) => allergies.includes(a));
    return dietOk && allergyOk;
  });

  const pool = safeDishes.length > 0 ? safeDishes : dishes;
  const pickNames = (meal: string, maxKcal?: number) => {
    let matches = pool.filter((d) => d.meals.includes(meal));
    if (maxKcal) {
      const under = matches.filter((d) => d.kcal <= maxKcal);
      if (under.length) matches = under;
    }
    return matches
      .slice(0, 3)
      .map((d) => `«${d.name}» (${d.kcal} ккал, Б ${d.p} г)`);
  };

  if (q.includes('вод') || q.includes('пить')) {
    const targetLiters = ctx.calories ? ((ctx.calories / 1000) * 1.1).toFixed(1) : '2.0';
    return `Ориентир по воде — около 30 мл на 1 кг веса (примерно ${targetLiters} л в день, или 8–9 стаканов). Пейте небольшими порциями в течение дня и начинайте утро со стакана чистой воды.`;
  }

  if (q.includes('сладк') || q.includes('десерт') || q.includes('перекус') || q.includes('замен')) {
    const snacks = pickNames('snack');
    const listText = snacks.length
      ? snacks.join(', ')
      : '«Манго-чиа пудинг на миндальном молоке» (220 ккал), «Греческий йогурт с чиа и ягодами» (230 ккал)';
    return `Вместо кондитерских сладостей лучше выбрать полезный перекус с белком и клетчаткой из нашей базы: ${listText}. Такой вариант не вызывает резких скачков сахара и отлично утоляет тягу к сладкому.`;
  }

  if (q.includes('ужин') || q.includes('вечер')) {
    const maxDinner = ctx.calories ? Math.round(ctx.calories * 0.32) : 450;
    const dinners = pickNames('dinner', maxDinner);
    const intro = ctx.calories
      ? `С учётом вашей нормы ${ctx.calories} ккал оптимальный ужин — около ${maxDinner} ккал.`
      : 'Для лёгкого и сытного ужина лучше сделать упор на белок и овощи.';
    return `${intro} Из базы подойдут: ${dinners.join(', ')}.`;
  }

  if (q.includes('завтрак') || q.includes('утр')) {
    const breakfasts = pickNames('breakfast');
    return `Для энергичного старта дня выберите сбалансированный завтрак из базы: ${breakfasts.join(', ')}. Сочетание белка и сложных углеводов надолго сохранит сытость.`;
  }

  if (q.includes('обед')) {
    const lunches = pickNames('lunch');
    return `На обед отлично подойдут сытные блюда с балансом БЖУ: ${lunches.join(', ')}.`;
  }

  if (q.includes('бел') || q.includes('мышц') || q.includes('протеин')) {
    const highProtein = [...pool]
      .sort((a, b) => b.p - a.p)
      .slice(0, 3)
      .map((d) => `«${d.name}» (${d.p} г белка, ${d.kcal} ккал)`);
    return `Топ высокобелковых блюд под ваши фильтры: ${highProtein.join(', ')}. Для комфортного добора белка распределяйте его равномерно на каждый приём пищи.`;
  }

  const profileNote = ctx.calories
    ? `Я вижу вашу норму ${ctx.calories} ккал${ctx.goal ? ` (цель: ${ctx.goal.toLowerCase()})` : ''}${diet ? `, тип питания: ${diet}` : ''}. `
    : '';

  const sample = pool
    .slice(0, 3)
    .map((d) => `«${d.name}» (${d.kcal} ккал)`)
    .join(', ');

  return `${profileNote}Подходящие варианты из нашей базы блюд прямо сейчас: ${sample}. Спросите меня про завтрак, обед, ужин, замену сладкому или норму воды — подберу конкретные сочетания!`;
}

export async function getNutritionChatReply(
  message: string,
  context: ChatContext,
  history: ChatHistoryTurn[],
  dishes: Dish[],
): Promise<{ reply: string; source: 'gemini' | 'local-assistant' }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      reply: generateLocalNutritionReply(message, context, dishes),
      source: 'local-assistant',
    };
  }

  try {
    const contextBlock = buildContextBlock(context, dishes);
    const recentHistory = history
      .slice(-6)
      .map((h) => `${h.role === 'user' ? 'Пользователь' : 'Нутрициолог'}: ${h.text}`)
      .join('\n');

    const promptInput = [
      contextBlock,
      recentHistory ? `История диалога:\n${recentHistory}` : '',
      `Вопрос пользователя: ${message}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptInput,
      system_instruction: SYSTEM_PROMPT,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (text) {
      return { reply: text, source: 'gemini' };
    }
  } catch (error) {
    console.warn('Gemini chat fallback triggered:', error instanceof Error ? error.message : error);
  }

  return {
    reply: generateLocalNutritionReply(message, context, dishes),
    source: 'local-assistant',
  };
}
