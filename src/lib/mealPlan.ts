import { addMacros, balanceAmounts, macrosFor, type Lever, type MacroTargets, type Macros } from "./engine";
import { findFood, type Food } from "./foods";
import { SLOTS, type Slot } from "./meals";

/**
 * The week's menu, Saturday to Friday, from the user's own meal-plan page: Bangladeshi
 * home cooking, no fish, five meals inside an eating window.
 *
 * The amounts written here are a starting point. `planFor` fits them to GRIT's targets for
 * the day with the engine's balancer, moving only the lever foods (rice, ruti, oats, chira
 * for carbs; chicken, beef, khashi, soya, whey, egg whites, hung doi for protein; oil and
 * nuts for fat) and leaving the vegetables, the dal and the fruit as written.
 */

type Item = [foodId: string, amount: number, lever: Lever];
interface MenuMeal {
  dish: string;
  items: Item[];
}
interface MenuDay {
  title: string;
  note: string;
  meals: Record<Slot, MenuMeal>;
}

export const WEEK_MENU: MenuDay[] = [
  {
    title: "Bhaat-jhol day",
    note: "Home-style jhol with measured oil and plenty of sabji, then ruti and deem at night.",
    meals: {
      b: { dish: "Chicken jhol, bhaat, masoor dal & sabji", items: [["rice", 250, "c"], ["chk_breast", 150, "p"], ["masoor", 30, "x"], ["sabji", 150, "x"], ["salad", 100, "x"], ["oil", 2, "f"]] },
      pre: { dish: "Chira, tok doi & kola bowl", items: [["chira", 40, "c"], ["doi", 150, "x"], ["banana", 1, "x"]] },
      post: { dish: "Whey shake + khejur", items: [["whey", 1, "p"], ["dates", 3, "x"]] },
      d: { dish: "Ruti, deem bhuna & lal shak", items: [["ruti", 3, "c"], ["egg", 2, "x"], ["egg_white", 2, "p"], ["shak", 150, "x"], ["oil", 1, "f"]] },
      n: { dish: "Hung doi with almonds & papaya", items: [["hung_doi", 200, "p"], ["almonds", 10, "f"], ["papaya", 150, "x"]] },
    },
  },
  {
    title: "Khichuri day",
    note: "Patla mug-dal khichuri for lunch, jhalmuri before the gym, egg curry with red rice for dinner.",
    meals: {
      b: { dish: "Mug-dal khichuri with chicken", items: [["rice", 180, "c"], ["mug", 40, "x"], ["chk_breast", 150, "p"], ["sabji", 100, "x"], ["salad", 100, "x"], ["oil", 2, "f"]] },
      pre: { dish: "Jhalmuri with chola", items: [["muri", 40, "c"], ["chola", 30, "x"], ["salad", 50, "x"], ["oil", 0.5, "f"]] },
      post: { dish: "Whey shake + kola", items: [["whey", 1, "p"], ["banana", 1, "c"]] },
      d: { dish: "Egg curry, red rice & fulkopi", items: [["red_rice", 200, "c"], ["egg", 2, "x"], ["egg_white", 3, "p"], ["cauli", 150, "x"], ["oil", 1, "f"]] },
      n: { dish: "Low-fat milk & peanut-butter toast", items: [["milk_lf", 250, "x"], ["bread", 1, "c"], ["pb", 1, "f"]] },
    },
  },
  {
    title: "Bhuna day",
    note: "Trim visible fat and bhuna in a non-stick pan with measured oil. Tikka with ruti at night.",
    meals: {
      b: { dish: "Beef bhuna, bhaat & shak", items: [["rice", 220, "c"], ["beef", 150, "p"], ["masoor", 30, "x"], ["shak", 150, "x"], ["salad", 100, "x"], ["oil", 2, "f"]] },
      pre: { dish: "Oats with milk & banana", items: [["oats", 50, "c"], ["milk_lf", 200, "x"], ["banana", 1, "x"]] },
      post: { dish: "Whey shake + khejur", items: [["whey", 1, "p"], ["dates", 3, "x"]] },
      d: { dish: "Pan-cooked chicken tikka, ruti & salad", items: [["ruti", 3, "c"], ["chk_breast", 120, "p"], ["salad", 150, "x"], ["oil", 1, "f"]] },
      n: { dish: "Hung doi with peanuts", items: [["hung_doi", 200, "p"], ["peanuts", 10, "f"]] },
    },
  },
  {
    title: "Soya & chola day",
    note: "Boil soya chunks 5 minutes, squeeze dry, then bhuna with chola. Jhal fry with red rice at night.",
    meals: {
      b: { dish: "Soya bhuna, chola & bhaat", items: [["rice", 220, "c"], ["soya", 45, "p"], ["chola", 30, "x"], ["sabji", 150, "x"], ["oil", 2, "f"]] },
      pre: { dish: "Protein bar + apple", items: [["pbar", 1, "x"], ["apple", 1, "c"]] },
      post: { dish: "Whey shake + kola", items: [["whey", 1, "p"], ["banana", 1, "c"]] },
      d: { dish: "Chicken jhal fry, red rice & fulkopi", items: [["red_rice", 200, "c"], ["chk_breast", 150, "p"], ["cauli", 150, "x"], ["oil", 1, "f"]] },
      n: { dish: "Paneer bhurji with egg whites & doi", items: [["paneer", 50, "f"], ["egg_white", 2, "p"], ["doi", 100, "x"]] },
    },
  },
  {
    title: "Ruti day",
    note: "Ruti at lunch, boiled mishti alu and eggs before training, jhol and bhaat at night.",
    meals: {
      b: { dish: "Chicken bhuna, ruti & patla mug dal", items: [["ruti", 4, "c"], ["chk_breast", 150, "p"], ["mug", 30, "x"], ["salad", 100, "x"], ["oil", 2, "f"]] },
      pre: { dish: "Boiled mishti alu & deem", items: [["sweet_potato", 200, "c"], ["egg", 2, "x"]] },
      post: { dish: "Whey shake + kola & khejur", items: [["whey", 1, "p"], ["banana", 1, "x"], ["dates", 2, "x"]] },
      d: { dish: "Chicken jhol, bhaat & shak", items: [["rice", 200, "c"], ["chk_thigh", 150, "p"], ["shak", 150, "x"], ["oil", 1, "f"]] },
      n: { dish: "Hung doi, papaya & almonds", items: [["hung_doi", 200, "p"], ["papaya", 150, "x"], ["almonds", 10, "f"]] },
    },
  },
  {
    title: "Jhol & bhaji day",
    note: "Lean pieces only; chill the jhol and lift the fat off if you cook ahead. Deem-fulkopi bhaji at night.",
    meals: {
      b: { dish: "Khashi jhol, bhaat, dal & sabji", items: [["rice", 250, "c"], ["goat", 150, "p"], ["masoor", 30, "x"], ["sabji", 150, "x"], ["salad", 100, "x"], ["oil", 2, "f"]] },
      pre: { dish: "Chira-doi with khejur", items: [["chira", 50, "c"], ["doi", 150, "x"], ["dates", 2, "x"]] },
      post: { dish: "Whey shake + kola", items: [["whey", 1, "p"], ["banana", 1, "x"]] },
      d: { dish: "Deem-fulkopi bhaji with ruti", items: [["ruti", 3, "c"], ["egg", 2, "x"], ["egg_white", 3, "p"], ["cauli", 150, "x"], ["oil", 1, "f"]] },
      n: { dish: "Low-fat milk & roasted peanuts", items: [["milk_lf", 250, "x"], ["peanuts", 15, "f"]] },
    },
  },
  {
    title: "Friday polao day",
    note: "Jumma lunch made lighter: polao cooked with measured oil, with salad and doi.",
    meals: {
      b: { dish: "Chicken polao (kom tel), salad & doi", items: [["rice", 230, "c"], ["chk_breast", 170, "p"], ["salad", 150, "x"], ["doi", 100, "x"], ["oil", 3, "f"]] },
      pre: { dish: "Oats, milk & banana", items: [["oats", 40, "c"], ["milk_lf", 150, "x"], ["banana", 1, "x"]] },
      post: { dish: "Whey shake + khejur", items: [["whey", 1, "p"], ["dates", 3, "x"]] },
      d: { dish: "Grilled chicken & mishti alu", items: [["sweet_potato", 200, "c"], ["chk_breast", 150, "p"], ["salad", 150, "x"], ["oil", 1, "f"]] },
      n: { dish: "Hung doi, peyara & peanuts", items: [["hung_doi", 200, "p"], ["guava", 150, "x"], ["peanuts", 10, "f"]] },
    },
  },
];

export interface PlannedItem {
  food: Food;
  amount: number;
}

export interface PlannedMeal {
  slot: Slot;
  dish: string;
  items: PlannedItem[];
  macros: Macros;
}

export interface DayPlan {
  weekday: number;
  title: string;
  note: string;
  meals: Record<Slot, PlannedMeal>;
  total: Macros;
}

type Goal = Pick<MacroTargets, "proteinG" | "carbG" | "fatG">;

const cache = new Map<string, DayPlan>();

/**
 * The planned day for a weekday (0 = Saturday), fitted to the targets. With no targets yet
 * the menu comes back as written. Cached: the same day and the same targets give the same
 * plan, so a screen can ask for it on every render.
 */
export function planFor(weekday: number, target: Goal | null): DayPlan {
  const key = target ? `${weekday}:${target.proteinG}:${target.carbG}:${target.fatG}` : `${weekday}:raw`;
  const hit = cache.get(key);
  if (hit) return hit;

  const day = WEEK_MENU[((weekday % 7) + 7) % 7]!;
  const flat = SLOTS.flatMap((slot) => day.meals[slot].items.map(([id, amount, lever]) => ({ slot, food: findFood(id)!, amount, lever })));
  const amounts = target
    ? balanceAmounts(
        flat.map((x) => ({ food: x.food, amount: x.amount, lever: x.lever, canZero: x.food.id === "oil" })),
        target,
      )
    : flat.map((x) => x.amount);

  const meals = {} as Record<Slot, PlannedMeal>;
  for (const slot of SLOTS) {
    const items = flat
      .map((x, i) => ({ ...x, amount: amounts[i]! }))
      .filter((x) => x.slot === slot && x.amount > 0)
      .map(({ food, amount }) => ({ food, amount }));
    meals[slot] = { slot, dish: day.meals[slot].dish, items, macros: addMacros(items.map((it) => macrosFor(it.food, it.amount))) };
  }
  const plan: DayPlan = {
    weekday,
    title: day.title,
    note: day.note,
    meals,
    total: addMacros(SLOTS.map((s) => meals[s].macros)),
  };
  cache.set(key, plan);
  return plan;
}
