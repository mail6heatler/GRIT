import type { FoodFacts } from "./engine";

/**
 * The bundled Bangladesh food table: Tier 1 of ARCHITECTURE §5, on the phone, no signal
 * needed. Data, not formulas: the arithmetic lives in `engine/nutrition.ts`.
 *
 * Carried over from the user's own meal-plan page (EVIDENCE §12.1), each row tagged with
 * where its numbers come from, so a value can be checked and corrected one row at a time:
 *   usda     — matches USDA FoodData Central (SR Legacy) for that ingredient
 *   label    — a typical pack label; brands differ, so read yours
 *   estimate — a home-cooked or regional average with no single reference
 *
 * Weights are as you would weigh them: rice cooked; meat raw; dal, chola, oats, chira and
 * soya dry.
 */

export type FoodGroup = "protein" | "dairy" | "carb" | "legume" | "fruit" | "veg" | "fat" | "drink";
export type FoodSource = "usda" | "label" | "estimate";

export interface Food extends FoodFacts {
  id: string;
  name: string;
  /** Bangla name, shown under the English one. */
  bn: string;
  group: FoodGroup;
  /** What `per` counts: g, ml, pc (piece), tsp, tbsp, scoop, bar, slice, cup. */
  unit: string;
  /** A usual helping, what "add" starts at. */
  usual: number;
  source: FoodSource;
  /** How people search for it: transliterations and other names. */
  aka: string;
}

type Raw = [string, string, string, FoodGroup, string, number, number, number, number, number, number, number, FoodSource, string];

// id, name, bangla, group, unit, per, kcal, protein, carbs, fat, step, usual, source, aka
const RAW: Raw[] = [
  ["chk_breast", "Chicken breast, skinless (raw)", "মুরগির বুকের মাংস", "protein", "g", 100, 120, 22.5, 0, 2.6, 10, 150, "usda", "murgi chicken breast mangsho"],
  ["chk_thigh", "Chicken leg or thigh, skinless (raw)", "মুরগির রান", "protein", "g", 100, 121, 19.9, 0, 4.1, 10, 150, "usda", "murgi chicken leg ran"],
  ["liver", "Chicken liver, kolija (raw)", "মুরগির কলিজা", "protein", "g", 100, 119, 16.9, 0.7, 4.8, 10, 100, "usda", "kolija kaleji liver"],
  ["beef", "Lean beef, fat trimmed (raw)", "গরুর মাংস (চর্বি ছাড়া)", "protein", "g", 100, 140, 21.5, 0, 6, 10, 150, "estimate", "gorur mangsho goru beef"],
  ["goat", "Khashi (goat), lean (raw)", "খাসির মাংস", "protein", "g", 100, 109, 20.6, 0, 2.3, 10, 150, "usda", "khashi khasi mutton goat"],
  ["egg", "Whole egg, large", "ডিম", "protein", "pc", 1, 72, 6.3, 0.4, 4.8, 1, 2, "usda", "deem dim anda egg"],
  ["egg_white", "Egg white", "ডিমের সাদা অংশ", "protein", "pc", 1, 17, 3.6, 0.2, 0.1, 1, 3, "usda", "deem dim white sada"],
  ["soya", "Soya chunks (dry)", "সয়াবিন বড়ি", "protein", "g", 100, 345, 52, 33, 0.5, 5, 50, "label", "soya soyabean nutrela bori"],
  ["paneer", "Paneer or chhana", "পনির / ছানা", "protein", "g", 100, 265, 18.3, 1.2, 20.8, 10, 60, "estimate", "paneer ponir chhana chana cheese"],
  ["whey", "Whey protein (1 scoop, about 30 g)", "হুই প্রোটিন", "protein", "scoop", 1, 120, 24, 3, 1.5, 0.5, 1, "label", "whey protein shake powder"],
  ["pbar", "Protein bar (about 60 g)", "প্রোটিন বার", "protein", "bar", 1, 210, 20, 22, 7, 0.5, 1, "label", "protein bar"],
  ["hung_doi", "Hung doi, Greek-style (strained)", "ঝরানো টক দই", "dairy", "g", 100, 97, 9, 4, 5, 25, 200, "usda", "doi dahi greek yogurt yoghurt hung"],
  ["doi", "Tok doi, plain, no sugar", "টক দই", "dairy", "g", 100, 61, 3.5, 4.7, 3.3, 25, 150, "usda", "doi dahi yogurt yoghurt curd tok"],
  ["milk_lf", "Low-fat milk (about 1.5%)", "লো-ফ্যাট দুধ", "dairy", "ml", 100, 46, 3.4, 4.9, 1.5, 50, 250, "estimate", "dudh milk low fat"],
  ["milk", "Full-cream milk", "দুধ", "dairy", "ml", 100, 61, 3.2, 4.8, 3.3, 50, 250, "usda", "dudh milk full cream"],
  ["rice", "White rice (cooked)", "সাদা ভাত", "carb", "g", 100, 130, 2.7, 28.2, 0.3, 10, 200, "usda", "bhaat bhat rice chal"],
  ["red_rice", "Red or brown rice (cooked)", "লাল চালের ভাত", "carb", "g", 100, 123, 2.7, 25.6, 1, 10, 200, "usda", "lal chal bhaat brown red rice"],
  ["ruti", "Atta ruti, medium, no oil", "আটার রুটি", "carb", "pc", 1, 119, 4.6, 25.2, 0.9, 0.5, 2, "estimate", "ruti roti chapati atta"],
  ["oats", "Rolled oats (dry)", "ওটস", "carb", "g", 100, 379, 13.2, 67.7, 6.5, 5, 50, "usda", "oats oatmeal"],
  ["chira", "Chira, flattened rice (dry)", "চিড়া", "carb", "g", 100, 346, 6.6, 77.3, 1.2, 5, 40, "estimate", "chira chida poha flattened rice"],
  ["muri", "Muri, puffed rice", "মুড়ি", "carb", "g", 100, 390, 6.3, 87.5, 0.5, 5, 30, "estimate", "muri jhalmuri puffed rice"],
  ["bread", "Brown bread", "ব্রাউন ব্রেড", "carb", "slice", 1, 75, 3, 13, 1, 1, 2, "label", "bread pauruti toast brown"],
  ["potato", "Potato, boiled", "আলু", "carb", "g", 100, 87, 1.9, 20.1, 0.1, 25, 150, "usda", "alu aloo potato"],
  ["sweet_potato", "Sweet potato, boiled", "মিষ্টি আলু", "carb", "g", 100, 76, 1.4, 17.7, 0.1, 25, 200, "usda", "mishti alu sweet potato"],
  ["masoor", "Masoor dal (dry)", "মসুর ডাল", "legume", "g", 100, 352, 24.6, 63.4, 1.1, 5, 30, "usda", "masoor musur dal daal lentil red"],
  ["mug", "Mug dal (dry)", "মুগ ডাল", "legume", "g", 100, 347, 23.9, 62.6, 1.2, 5, 30, "usda", "mug moong mung dal daal"],
  ["chola", "Chola, chickpeas (dry)", "ছোলা", "legume", "g", 100, 364, 19.3, 60.7, 6, 5, 40, "usda", "chola chana chickpea"],
  ["banana", "Banana, sagor kola", "কলা", "fruit", "pc", 1, 89, 1.1, 22.8, 0.3, 0.5, 1, "usda", "kola banana sagor"],
  ["dates", "Dates, khejur", "খেজুর", "fruit", "pc", 1, 23, 0.2, 6, 0, 1, 3, "usda", "khejur dates"],
  ["guava", "Guava", "পেয়ারা", "fruit", "g", 100, 68, 2.6, 14.3, 1, 25, 150, "usda", "peyara guava"],
  ["papaya", "Ripe papaya", "পাকা পেঁপে", "fruit", "g", 100, 43, 0.5, 10.8, 0.3, 25, 150, "usda", "pepe papaya"],
  ["apple", "Apple, medium", "আপেল", "fruit", "pc", 1, 95, 0.5, 25, 0.3, 0.5, 1, "usda", "apel apple"],
  ["malta", "Malta or orange", "মাল্টা", "fruit", "pc", 1, 62, 1.2, 15.4, 0.2, 0.5, 1, "usda", "malta komola orange"],
  ["oil", "Mustard or soybean oil", "সরিষার / সয়াবিন তেল", "fat", "tsp", 1, 40, 0, 0, 4.5, 0.5, 2, "usda", "tel oil shorisha soybean mustard"],
  ["peanuts", "Peanuts, roasted", "চিনাবাদাম", "fat", "g", 100, 585, 24.4, 21.3, 49.7, 5, 15, "usda", "badam chinabadam peanut"],
  ["pb", "Peanut butter", "পিনাট বাটার", "fat", "tbsp", 1, 94, 4, 3.2, 8, 0.5, 1, "usda", "peanut butter"],
  ["almonds", "Almonds", "কাঠবাদাম", "fat", "g", 100, 579, 21.2, 21.6, 49.9, 5, 10, "usda", "kathbadam almond badam"],
  ["sabji", "Mixed sabji (lau, kumra, potol, begun)", "মিশ্র সবজি", "veg", "g", 100, 28, 1.3, 5.5, 0.2, 25, 150, "estimate", "sabji shobji vegetables lau kumra potol begun"],
  ["shak", "Leafy shak (lal, palong, pui)", "শাক", "veg", "g", 100, 23, 2.7, 3.8, 0.3, 25, 150, "estimate", "shak saag spinach palong pui lal"],
  ["salad", "Salad (shosha, tomato, gajor, piyaj)", "সালাদ", "veg", "g", 100, 22, 0.9, 4.6, 0.2, 25, 100, "estimate", "salad shosha cucumber tomato gajor carrot"],
  ["cauli", "Fulkopi, badhakopi or broccoli", "ফুলকপি / বাঁধাকপি", "veg", "g", 100, 25, 1.9, 5, 0.3, 25, 150, "usda", "fulkopi phulkopi badhakopi cauliflower cabbage broccoli"],
  ["coffee", "Black coffee, no sugar", "কালো কফি", "drink", "cup", 1, 2, 0.3, 0, 0, 1, 1, "usda", "coffee kofi black"],
];

export const FOODS: Food[] = RAW.map(([id, name, bn, group, unit, per, kcal, proteinG, carbG, fatG, step, usual, source, aka]) => ({
  id,
  name,
  bn,
  group,
  unit,
  per,
  kcal,
  proteinG,
  carbG,
  fatG,
  step,
  usual,
  source,
  aka,
}));

const BY_ID = new Map(FOODS.map((f) => [f.id, f]));

export function findFood(id: string): Food | undefined {
  return BY_ID.get(id);
}

export const GROUP_LABEL: Record<FoodGroup, string> = {
  protein: "Protein",
  dairy: "Dairy",
  carb: "Rice, ruti, starch",
  legume: "Dal and chola",
  fruit: "Fruit",
  veg: "Vegetables",
  fat: "Oil and nuts",
  drink: "Drinks",
};

/** "250 g", "2 pc", "1.5 tsp": an amount with its unit, as a person would say it. */
export function amountLabel(amount: number, unit: string): string {
  return `${Math.round(amount * 10) / 10} ${unit}`;
}

/** A short name for lists: the part before the first comma or bracket. */
export function shortName(name: string): string {
  return name.split(/[,(]/)[0]!.trim();
}

/**
 * Search in English, Bangla or how it is said ("bhaat", "deem", "kola"). Every word typed
 * must appear somewhere; an empty search returns the list as it was.
 */
export function searchFoods(q: string, list: Food[] = FOODS): Food[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return list;
  return list.filter((f) => {
    const hay = `${f.name} ${f.bn} ${f.aka}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
