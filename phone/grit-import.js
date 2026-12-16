// Reading the backup written by GRIT 0.5.1 (Settings → Your data → Copy my data).
//
// The old app kept its data in IndexedDB as eight tables; this one keeps one object in
// localStorage. The two do not line up, so this converts only what is unambiguous and
// refuses to invent the rest:
//
//   profile  → prof (name, sex, height, age)
//   targets  → st.K/P/C/F, from the newest effective-dated row
//   meals    → st.ws / st.we / st.wt / st.gym (eating window, gym time, training days)
//   bodyLog  → logs[date].weight, which is where the weight graph reads from
//   foodEntries → logs[date].extras, as items carrying the name and the macros that were
//                 snapshotted when the food was logged
//
// Food entries become **extras** rather than being filed into meals on purpose. GRIT's
// meal slots and this app's meal roles are not the same set, so guessing a role would
// silently misfile history. Extras always count as eaten (see eatenOf), so the day totals,
// the dots and the streaks all come out right, and every item keeps the exact kcal and
// macros it was logged with — never recomputed from today's food table.
//
// Workout sessions and set logs are not imported: this app has no gym screen to put them
// in. They stay in the backup text, so nothing is destroyed by converting.
//
// Pure: no window, no storage, no Vue. Tested in src/lib/gritImport.test.ts.

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/**
 * @typedef {{weight: number|null, extras: Array<Record<string, any>>}} ImportedDay
 * @typedef {{weights: number, foods: number, days: number, skippedWorkouts: number}} ImportCounts
 * @typedef {{prof: Record<string, any>, st: Record<string, any>, days: Record<string, ImportedDay>, counts: ImportCounts}} Converted
 */

/**
 * Reads text that claims to be a GRIT backup, with a sentence the user can act on.
 * @param {unknown} text
 * @returns {Record<string, any>}
 */
export function parseGritBackup(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) throw new Error("Nothing was pasted.");
  let data;
  try {
    data = JSON.parse(trimmed);
  } catch {
    throw new Error("That is not a backup. Paste the whole text, from { to }.");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("That is not a backup.");
  if (data.app !== "GRIT") throw new Error("That backup is not from GRIT.");
  if (!data.rows || typeof data.rows !== "object") throw new Error("That backup has no data in it.");
  return data;
}

/**
 * The newest target row by effective date — targets are append-only, so the last one wins.
 * @param {Record<string, any>} rows
 * @returns {Record<string, any>|null}
 */
export function newestTarget(rows) {
  const list = (rows.targets || []).filter((t) => t && typeof t === "object");
  if (!list.length) return null;
  return list.slice().sort((a, b) => String(a.effectiveFrom || "").localeCompare(String(b.effectiveFrom || "")))[list.length - 1];
}

/**
 * What to change, given a GRIT backup. Returns plain patches rather than touching anything,
 * so the caller decides, and so this can be tested without a browser.
 * @param {Record<string, any>} backup
 * @returns {Converted}
 */
export function convertGritBackup(backup) {
  const rows = backup.rows || {};
  /** @type {Converted} */
  const out = { prof: {}, st: {}, days: {}, counts: { weights: 0, foods: 0, days: 0, skippedWorkouts: 0 } };

  const p = (rows.profile || []).find((x) => x && x.id === "me") || (rows.profile || [])[0];
  if (p) {
    if (typeof p.name === "string" && p.name.trim()) out.prof.name = p.name.trim().slice(0, 30);
    if (p.sex === "male" || p.sex === "m") out.prof.sex = "m";
    else if (p.sex === "female" || p.sex === "f") out.prof.sex = "f";
    if (num(p.heightCm)) out.prof.height = Math.round(num(p.heightCm));
    if (num(p.ageYears)) out.prof.age = Math.round(num(p.ageYears));
    const m = p.meals;
    if (m && typeof m === "object") {
      if (typeof m.eatFrom === "string") out.st.ws = m.eatFrom;
      if (typeof m.eatUntil === "string") out.st.we = m.eatUntil;
      if (typeof m.gymAt === "string") out.st.wt = m.gymAt;
      // GRIT stores training days as a list of weekday numbers, Saturday first, the same
      // order this app's gym array uses.
      if (Array.isArray(m.trainingDays)) {
        const gym = [false, false, false, false, false, false, false];
        for (const d of m.trainingDays) if (Number.isInteger(d) && d >= 0 && d <= 6) gym[d] = true;
        out.st.gym = gym;
      }
    }
  }

  const t = newestTarget(rows);
  if (t) {
    if (num(t.kcal)) out.st.K = Math.round(num(t.kcal));
    if (num(t.proteinG)) out.st.P = Math.round(num(t.proteinG));
    if (num(t.carbG)) out.st.C = Math.round(num(t.carbG));
    if (num(t.fatG)) out.st.F = Math.round(num(t.fatG));
  }

  const day = (k) => (out.days[k] = out.days[k] || { weight: null, extras: [] });

  for (const w of rows.bodyLog || []) {
    if (!w || !DAY.test(String(w.date)) || w.deleted) continue;
    if (!num(w.weightKg)) continue;
    day(w.date).weight = +Number(w.weightKg).toFixed(1);
    out.counts.weights++;
  }

  const food = (rows.foodEntries || [])
    .filter((f) => f && !f.deleted && DAY.test(String(f.date)))
    .sort((a, b) => num(a.order) - num(b.order));
  for (const f of food) {
    const m = f.macrosSnapshot || {};
    const amount = num(f.amount);
    const unit = typeof f.unit === "string" ? f.unit : "";
    const name = String(f.name || "Food").slice(0, 60);
    day(f.date).extras.push({
      // The amount is already baked into the snapshot, so a = 1 and the macros stand as
      // logged. Writing the portion into the name keeps it readable.
      q: { n: amount && unit ? `${name}, ${+amount.toFixed(2)} ${unit}` : name, k: num(m.kcal), p: num(m.proteinG), c: num(m.carbG), f: num(m.fatG) },
      a: 1,
      e: true,
      fromGrit: true,
    });
    out.counts.foods++;
  }

  out.counts.skippedWorkouts = (rows.workoutSessions || []).length;
  out.counts.days = Object.keys(out.days).length;
  return out;
}
