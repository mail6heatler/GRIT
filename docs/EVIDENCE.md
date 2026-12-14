# GRIT — Evidence Base & Calculation Reference

Every number GRIT shows a user must trace back to something on this page.
If a feature needs math that isn't here, the math doesn't ship.

**Scope note:** GRIT is a personal training/nutrition log for a healthy adult.
It is not a medical device and gives no clinical advice. Anything touching
disease, medication, pregnancy, or disordered eating is out of scope by design.

---

## 1. Resting energy expenditure (REE / BMR)

### 1.1 Default: Mifflin–St Jeor

```
male:    REE = 10·kg + 6.25·cm − 5·age + 5
female:  REE = 10·kg + 6.25·cm − 5·age − 161
```

- Mifflin MD, St Jeor ST, Hill LA, Scott BJ, Daugherty SA, Koh YO.
  *A new predictive equation for resting energy expenditure in healthy individuals.*
  Am J Clin Nutr. 1990;51(2):241–7. PMID 2305711.
- Frankenfield D, Roth-Yousey L, Compher C.
  *Comparison of predictive equations for resting metabolic rate in healthy
  nonobese and obese adults: a systematic review.*
  J Am Diet Assoc. 2005;105(5):775–89. PMID 15883556.
  → Basis for the Academy of Nutrition and Dietetics recommending Mifflin–St Jeor
  as the default. Accurate within ±10% in ~82% of non-obese adults.

**Do not use Harris–Benedict (1919/1984).** It overestimates by ~5% in modern
populations and has been superseded.

### 1.2 Preferred when body composition is known: Cunningham

```
REE = 370 + 21.6 · FFM_kg        (FFM = fat-free mass)
```

- Cunningham JJ. *Body composition as a determinant of energy expenditure:
  a synthetic review and a proposed general prediction equation.*
  Am J Clin Nutr. 1991;54(6):963–9. PMID 1957828.

Use this **only** when fat-free mass comes from a real measurement (DEXA, BIA,
validated skinfolds). FFM derived from a body-fat *estimate* inherits that
estimate's ±3–5% error and gains nothing over Mifflin–St Jeor.

### 1.3 Implementation rule
Recompute REE whenever trend weight moves >1.5 kg from the value last used.
Never silently; show the change.

---

## 2. Total daily energy expenditure (TDEE)

```
TDEE = REE × PAL
```

| Descriptor | PAL | Meaning |
|---|---|---|
| Sedentary | 1.40–1.54 | Desk work, little deliberate movement |
| Low active | 1.55–1.69 | Light activity most days |
| Active | 1.70–1.99 | Physical job or daily training |
| Very active | 2.00–2.40 | Heavy labour or 2×/day training |

- FAO/WHO/UNU Expert Consultation. *Human Energy Requirements.*
  FAO Food and Nutrition Technical Report Series 1, Rome, 2004.
- Institute of Medicine. *Dietary Reference Intakes for Energy, Carbohydrate,
  Fibre, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids.* NAP, 2005.

### 2.1 Critical design decision: PAL *or* logged exercise, never both

A PAL multiplier **already contains** exercise. Adding a logged workout on top of
PAL 1.7 double-counts and is the single most common bug in fitness apps.

GRIT uses the **component model**:

```
TDEE = REE + TEF + NEAT + EAT
  TEF  ≈ 0.10 × intake_kcal        (thermic effect of food)
  NEAT ← step count / non-exercise PAL (1.2–1.4 baseline only)
  EAT  ← logged sessions, net cost (§3)
```

- Levine JA. *Non-exercise activity thermogenesis (NEAT).*
  Best Pract Res Clin Endocrinol Metab. 2002;16(4):679–702.
- Westerterp KR. *Diet induced thermogenesis.* Nutr Metab (Lond). 2004;1:5.

### 2.2 NEAT baseline and default steps (GRIT engineering choice, not a published constant)

NEAT is split in two so steps can be typed (or read from Health Connect) without
double-counting:

```
NEAT = baseline + steps (§3.5)
  baseline = f × REE     f: sitting 0.10 · walking 0.15 · heavy work 0.30   ("most of my day")
  steps    = typed 14-day average once ≥ 3 days exist, else the default:
             sitting 5,000 · walking 9,000 · heavy work 8,000
```

The baseline covers standing, fidgeting and chores that a step count misses. Levine
(2002) shows NEAT varies by up to ~2,000 kcal/day between people, so any fixed value
is a guess: these are labelled **estimated**. A desk worker with 5,000 steps and three
gym days lands near PAL 1.35–1.40, the low edge of the FAO sedentary band, on purpose:
under-estimating burn is the safer error when losing fat. Step 4's adaptive burn (§5)
replaces the guess with what the scale shows.

---

## 3. Exercise energy cost

### 3.1 MET method (default)

```
gross kcal/min = MET × 3.5 × kg / 200
net   kcal/min = (MET − 1) × 3.5 × kg / 200      ← USE THIS
```

Derivation: 1 MET = 3.5 mL O₂·kg⁻¹·min⁻¹; 1 L O₂ ≈ 5 kcal.
Subtracting 1 MET removes the resting metabolism already counted in REE.
**Always store and display the net figure.** Gross inflates a 60-min session by
~60–80 kcal for an 80 kg person.

- Herrmann SD, Willis EA, Ainsworth BE, et al.
  *2024 Adult Compendium of Physical Activities: A third update of the energy
  costs of human activities.* J Sport Health Sci. 2024;13(1):6–12.
  Free MET tables: https://pacompendium.com
- Ainsworth BE, Haskell WL, Herrmann SD, et al.
  *2011 Compendium of Physical Activities.* Med Sci Sports Exerc. 2011;43(8):1575–81.

Representative METs (bundle the table locally — it is free and offline-safe):

| Activity | MET |
|---|---|
| Resistance training, moderate effort | 3.5 |
| Resistance training, vigorous / free weights | 5.0–6.0 |
| Walking 5.6 km/h, level | 3.5 |
| Walking 6.4 km/h, level | 5.0 |
| Running 8.0 km/h | 8.3 |
| Running 11.3 km/h | 11.0 |
| Stationary cycling, moderate (~100 W) | 6.8 |
| Elliptical, moderate | 5.0 |
| Rowing ergometer, moderate (~100 W) | 7.0 |
| Circuit training, vigorous | 8.0 |

**Other sports, added for Step 2.** Quoted from the 2024 Adult Compendium with the
activity code, so each one can be checked against the published table. Activities with no
published cost are left out of the app rather than estimated.

| Activity | MET | Code |
|---|---|---|
| Boxing, punching bag | 5.8 | 15110 |
| Boxing, sparring | 7.8 | 15120 |
| Football (soccer), casual | 7.0 | 15610 |
| Football (soccer), competitive | 9.5 | 15605 |
| Cricket, batting / bowling / fielding | 4.8 | 15150 |
| Badminton, social | 5.5 | 15030 |
| Badminton, competitive | 7.0 | 15020 |
| Basketball, general | 7.5 | 15055 |
| Basketball, game | 8.0 | 15040 |
| Table tennis | 4.0 | 15660 |
| Volleyball, non-competitive | 3.0 | 15720 |
| Swimming, leisurely (not laps) | 6.0 | 18310 |
| Swimming laps, freestyle, recreational | 5.8 | 18240 |
| Swimming laps, freestyle, vigorous | 9.8 | 18230 |
| Bicycling, 10–11.9 mph, light | 6.8 | 01020 |
| Bicycling, 12–13.9 mph, moderate | 8.0 | 01030 |
| Bicycling, 14–15.9 mph, vigorous | 10.0 | 01040 |
| Rope skipping, general | 11.0 | 02068 |
| Stair-treadmill ergometer, general | 9.3 | 02065 |
| Elliptical, vigorous | 9.0 | 02049 |
| Rowing ergometer, <100 W, moderate | 5.0 | 02071 |
| Rowing ergometer, 100–149 W, vigorous | 7.5 | 02072 |
| Circuit training, moderate | 5.0 | 02035 |
| Calisthenics, moderate | 3.8 | 02022 |
| Calisthenics, vigorous | 7.5 | 02020 |
| Yoga, general | 2.3 | 02175 |
| Stretching, mild | 2.3 | 02101 |

Codes read from https://pacompendium.com on 2026-12-12. The Compendium prints estimated
values in red rather than tagging them in the text, so a value taken from there should be
re-checked on the page before being treated as measured.

### 3.2 Heart-rate method (if an HR strap/watch is available)

Keytel et al. regression, kcal/min:

```
male:   (−55.0969 + 0.6309·HR + 0.1988·kg + 0.2017·age) / 4.184
female: (−20.4022 + 0.4472·HR − 0.1263·kg + 0.0740·age) / 4.184
```

- Keytel LR, Goedecke JH, Noakes TD, et al. *Prediction of energy expenditure
  from heart rate monitoring during submaximal exercise.*
  J Sports Sci. 2005;23(3):289–97. PMID 15966347.

Valid for **steady-state submaximal aerobic work only**. It is invalid for
resistance training — HR rises from pressor response and breath-holding, not
oxygen cost, and over-reports badly. Lock this method to cardio modalities.

### 3.3 EPOC ("afterburn")

Do not add an EPOC bonus. Post-exercise oxygen consumption contributes roughly
6–15% of session cost and is within the noise of every other estimate here.

- LaForgia J, Withers RT, Gore CJ. *Effects of exercise intensity and duration
  on the excess post-exercise oxygen consumption.*
  J Sports Sci. 2006;24(12):1247–64.

### 3.4 Honest accuracy ceiling
Consumer wearables misestimate energy expenditure by meaningful margins against
doubly-labelled water. Label all §3 output as **Modeled**, never **Measured**.

- Murakami H, Kawakami R, Nakae S, et al. *Accuracy of Wearable Devices for
  Estimating Total Energy Expenditure.* JAMA Intern Med. 2016;176(5):702–3.

### 3.5 Steps → kcal

A cadence of ~100 steps/min marks moderate intensity, ≈ 3 METs, in adults. Applying
the net formula (§3.1) at that cadence:

```
net kcal per step = (3 − 1) × 3.5 × kg / 200 / 100 = 0.00035 × kg
  78 kg × 5,000 steps ≈ 137 kcal
```

- Tudor-Locke C, Han H, Aguiar EJ, et al. *How fast is fast enough? Walking cadence
  (steps/min) as a practical estimate of intensity in adults: a narrative review.*
  Br J Sports Med. 2018;52(12):776–788.

Slow incidental steps cost a little less per step and brisk walks a little more; the
figure is **modeled**. Steps inside a logged walk or run are not added again: when
Step 2 logs a walk, its steps come off the day's count.

**Goal update rule:** the daily goal is recomputed (a new `targets` row, rule 6) when
the 14-day step average moves ≥ 1,500 steps from the steps the current goal used.
1,500 steps ≈ 40–50 kcal/day, so one busy day never moves the goal.

---

## 4. Energy balance → weight change

### 4.1 The 3500 kcal rule is wrong. Don't ship it.

"3500 kcal = 1 lb" assumes a static body. Real expenditure falls as mass falls,
so the rule overpredicts long-run loss by ~2× and will make GRIT look broken
after month two.

- Hall KD, Sacks G, Chandramohan D, et al. *Quantification of the effect of
  energy imbalance on bodyweight.* Lancet. 2011;378(9793):826–37.
- Thomas DM, Martin CK, Heymsfield S, et al. *A simple model predicting
  individual weight change in humans.* J Biol Dyn. 2011;5(6):579–99.
- NIH Body Weight Planner (the Hall model, implemented):
  https://www.niddk.nih.gov/bwp

Practical substitute for projections: a sustained deficit of **~10 kcal/day per
pound eventually lost** (≈22 kcal/day per kg), approached asymptotically over
~1–3 years. Short-horizon (≤12 week) projections may use 7700 kcal/kg with an
explicit confidence band.

**What GRIT implements** (`engine/forecast.ts`). Eventual change
`L = Δintake / 22` kg, approached exponentially with **half the change in the
first year**, so τ = 365 / ln 2 ≈ 527 days and
`w(t) = w₀ − L·(1 − e^(−t/τ))`. Inverted for a target weight this gives
`t = −τ·ln(1 − need/L)`, which is undefined when `need ≥ L` — the honest answer
there is "not at this intake", not a far-off date. Every projection is shown as a
±25% range on the time, never a single day (CLAUDE.md rule 3). At 500 kcal/day
below maintenance this predicts ~5 kg in 130 days where the 3500-kcal rule claims
~8.4 kg, and a plateau at −22.7 kg rather than loss without end.

### 4.2 Target rate of change

**Fat loss:** 0.5–1.0% body weight per week. Faster costs lean mass.

- Garthe I, Raastad T, Refsnes PE, Koivisto A, Sundgot-Borgen J. *Effect of two
  different weight-loss rates on body composition and strength and
  power-related performance in elite athletes.*
  Int J Sport Nutr Exerc Metab. 2011;21(2):97–104.
  → 0.7%/wk preserved lean mass and performance; 1.4%/wk did not.
- Helms ER, Aragon AA, Fitschen PJ. *Evidence-based recommendations for natural
  bodybuilding contest preparation: nutrition and supplementation.*
  J Int Soc Sports Nutr. 2014;11:20.

**Muscle gain:** 0.25–0.5% body weight per week, from a **10–20% surplus**
(roughly +200–400 kcal/day). Larger surpluses add fat, not muscle, and a trained
lifter's ceiling is well under 0.5%/wk.

- Garthe I, Raastad T, Refsnes PE, Sundgot-Borgen J. *Effect of nutritional
  intervention on body composition and performance in elite athletes.*
  Eur J Sport Sci. 2013;13(3):295–303.
- Slater G, Phillips SM. *Nutrition guidelines for strength sports.*
  J Sports Sci. 2011;29(S1):S67–77.

**Floors.** Never recommend intake below the greater of (REE × 1.0) or
~1500 kcal (male) / ~1200 kcal (female). Below that, hard-stop the suggestion
engine and surface a referral message instead.

### 4.3 Metabolic adaptation is real and must be modeled

Sustained deficits reduce expenditure beyond what mass loss predicts — lower
NEAT, reduced thyroid output, improved efficiency. This is the reason GRIT needs
§5 rather than a fixed calorie target.

- Trexler ET, Smith-Ryan AE, Norton LE. *Metabolic adaptation to weight loss:
  implications for the athlete.* J Int Soc Sports Nutr. 2014;11:7.
- Müller MJ, Enderle J, Bosy-Westphal A. *Changes in Energy Expenditure with
  Weight Gain and Weight Loss in Humans.* Curr Obes Rep. 2016;5(4):413–423.

### 4.4 Body recomposition — losing fat and gaining muscle at once

Real, and most likely in exactly the people GRIT is built for: **untrained or
detrained lifters, and people carrying fat to lose**. It is slow in trained,
lean lifters, and the scale is a poor instrument for seeing it, so GRIT tracks
waist and lift progress alongside weight when this goal is set.

Conditions that make it work, in order of importance:

1. **A small deficit, not a large one.** Large deficits cost lean mass
   (§4.2). GRIT uses maintenance **−5%**, which keeps the deficit inside the
   noise of the TDEE estimate itself and is why the forecast for this goal is
   deliberately vague.
2. **High protein: 2.2 g/kg body weight**, the upper-benefit figure from
   §6.1 rather than the 1.6 g/kg maintenance target.
3. **Resistance training with progressive overload** (§7).

- Barakat C, Pearson J, Escalante G, Campbell B, De Souza EO. *Body
  Recomposition: Can Trained Individuals Build Muscle and Lose Fat at the Same
  Time?* Strength Cond J. 2020;42(5):7–21.
  → Most reliable in untrained, detrained and higher-body-fat populations;
  recommends a small deficit with protein at the high end.
- Longland TM, Oikawa SY, Mitchell CJ, Macdonald MJ, Phillips SM. *Higher
  compared with lower dietary protein during an energy deficit combined with
  intense exercise promotes greater lean mass gain and fat mass loss: a
  randomized trial.* Am J Clin Nutr. 2016;103(3):738–46.
  → 2.4 g/kg gained lean mass in a 40% deficit; 1.2 g/kg did not.
- Garthe I, et al. 2011; Helms ER, et al. 2014 — as cited in §4.2.

**Pace, when the goal is loss or gain.** §4.2's ranges are offered as three
choices rather than one number: loss at 0.5 / 0.75 / 1.0% of body weight a week,
gain from a 10 / 15 / 20% surplus. Recomp and maintain take no pace, because
neither has a rate to choose.

**The gentle end is the default, and this is not timidity.** For a sedentary
80 kg man, 0.75%/wk needs a ~660 kcal/day deficit against a ~2370 maintenance,
which lands under his ~1755 REE — straight into the §4.2 floor. A default that
trips the safety net on every first run teaches people to ignore it. The faster
paces stay one tap away, and say plainly when they would cross the floor.

---

## 5. Adaptive TDEE (GRIT's core engine)

Formula TDEE is a *prior*. The user's own data is the *evidence*. Blend them.

### 5.1 Trend weight (EWMA)

Raw scale weight swings ±1–2 kg on glycogen, sodium, and gut content. Never
drive decisions off a single reading.

```
trend_0 = weight_0
trend_t = trend_{t−1} + α · (weight_t − trend_{t−1})          α = 0.10
```

α = 0.10 ≈ a 10-day smoothing constant. Technique from John Walker,
*The Hacker's Diet* (1991) — engineering, not clinical, and cited as such.

### 5.2 Expenditure back-calculation

Over a rolling 28-day window with ≥21 logged intake days:

```
TDEE_observed = mean_intake_kcal − (Δtrend_kg × 7700) / days
```

Sign convention: trend down → subtracting a negative → TDEE above intake. ✓

Energy density of tissue change:
- in a deficit (≈75% fat / 25% lean): ~7000–7500 kcal/kg
- in a surplus: ~5000–6000 kcal/kg
- unknown/maintenance: 7700 kcal/kg

### 5.3 Bayesian-ish blend

```
w = min(logged_days / 28, 1) × completeness_factor
TDEE_estimate = w · TDEE_observed + (1 − w) · TDEE_formula
```

Cap any single weekly calorie adjustment at ±10% and enforce a minimum of
14 days between target changes. Otherwise the engine chases noise.

### 5.4 Under-reporting guard — the integrity feature

Self-reported intake runs **20–30% below** doubly-labelled-water truth, and the
bias grows with BMI. So when `TDEE_observed` comes out far below
`TDEE_formula`, the likeliest explanation is **under-logging, not a slow
metabolism.**

- Lichtman SW, Pestone M, Dowling H, et al. *Discrepancy between self-reported
  and actual caloric intake and exercise in obese subjects.*
  N Engl J Med. 1992;327(27):1893–8.
- Schoeller DA. *Limitations in the assessment of dietary energy intake by
  self-report.* Metabolism. 1995;44(2 Suppl 2):18–22.

**Rule:** if |TDEE_observed − TDEE_formula| > 25%, do not adjust targets.
Show both hypotheses and ask for a 7-day high-rigour logging window.

---

## 6. Macronutrients

### 6.1 Protein — set this first, everything else fills the remainder

| Context | g/kg body weight/day |
|---|---|
| General health floor (RDA) | 0.8 |
| Resistance training, maintenance | 1.6 (practical target) |
| Resistance training, upper benefit | 2.2 |
| In a deficit, lean & trained | 2.3–3.1 **g/kg fat-free mass** |

- Morton RW, Murphy KT, McKellar SR, et al. *A systematic review, meta-analysis
  and meta-regression of the effect of protein supplementation on resistance
  training-induced gains in muscle mass and strength in healthy adults.*
  Br J Sports Med. 2018;52(6):376–384.
  → Breakpoint at **1.62 g/kg/day** (95% CI 1.03–2.20); no added benefit above.
- Jäger R, Kerksick CM, Campbell BI, et al. *ISSN Position Stand: Protein and
  Exercise.* J Int Soc Sports Nutr. 2017;14:20. → 1.4–2.0 g/kg/day.
- Helms ER, Zinn C, Rowlands DS, Brown SR. *A systematic review of dietary
  protein during caloric restriction in resistance trained lean athletes.*
  Int J Sport Nutr Exerc Metab. 2014;24(2):127–38.

**Distribution:** ~0.4 g/kg per meal across ≥4 meals ≈ 1.6 g/kg/day. Total
matters most; distribution is a second-order refinement worth maybe a few
percent.

- Schoenfeld BJ, Aragon AA. *How much protein can the body use in a single meal
  for muscle-building?* J Int Soc Sports Nutr. 2018;15:10.

### 6.2 Fat
Floor of **0.5–0.8 g/kg/day**, or ≥20% of energy, for hormone synthesis and
fat-soluble vitamin absorption. Saturated fat <10% of energy.

- Dietary Guidelines for Americans, 2020–2025. 9th ed. USDA/HHS.
- AMDR for fat: 20–35% of energy (IOM DRI, 2005).

### 6.3 Carbohydrate
Remainder of the calorie budget. Performance-relevant for training volume:
3–5 g/kg (general), 5–7 g/kg (1h/day moderate), 6–10 g/kg (endurance).

- Thomas DT, Erdman KA, Burke LM. *ACSM/AND/DC Joint Position Statement:
  Nutrition and Athletic Performance.* Med Sci Sports Exerc. 2016;48(3):543–68.

### 6.4 Fibre & sugar
- Fibre: **14 g per 1000 kcal** (DGA 2020–2025).
- Free/added sugar: **<10% of energy**, with further benefit below 5%.
  - WHO. *Guideline: Sugars intake for adults and children.* Geneva, 2015.

### 6.5 Calculation order (implement exactly this)
```
1. protein_g  = g_per_kg × kg                 (goal-dependent, §6.1)
2. fat_g      = max(0.6 × kg, 0.20 × kcal / 9)
3. carb_g     = (kcal − 4·protein_g − 9·fat_g) / 4
4. if carb_g < 2 × kg  → reduce fat toward its floor, then warn
```

---

## 7. Training prescription

### 7.1 Baseline activity (the health floor, independent of goals)
150–300 min/wk moderate **or** 75–150 min/wk vigorous aerobic activity,
**plus** muscle-strengthening on ≥2 days/wk.

- WHO. *Guidelines on physical activity and sedentary behaviour.* Geneva, 2020.
- US Dept. of Health and Human Services. *Physical Activity Guidelines for
  Americans*, 2nd ed., 2018.

### 7.2 Hypertrophy volume
Count **hard sets per muscle group per week** (within ~5 reps of failure).

| Tier | Sets/muscle/week |
|---|---|
| Minimum effective | 4–6 |
| Recommended | **10–20** |
| Diminishing / fatigue-limited | >20–25 |

- Schoenfeld BJ, Ogborn D, Krieger JW. *Dose-response relationship between
  weekly resistance training volume and increases in muscle mass: A systematic
  review and meta-analysis.* J Sports Sci. 2017;35(11):1073–1082.
- Baz-Valle E, Balsalobre-Fernández C, Alix-Fages C, Santos-Concejero J.
  *A Systematic Review of The Effects of Different Resistance Training Volumes
  on Muscle Hypertrophy.* J Hum Kinet. 2022;81:199–210.
- Schoenfeld BJ, Grgic J, Krieger J. *How many times per week should a muscle be
  trained to maximize muscle hypertrophy?* J Sports Sci. 2019;37(11):1286–1295.
  → ≥2 sessions/muscle/week beats 1 when volume is equated.

### 7.3 Load and rep ranges
- Hypertrophy: broad range 6–30 reps works **if taken near failure**; 6–12 is
  the time-efficient middle.
- Strength: ≥80% 1RM, 1–6 reps, longer rest.
- Rest between sets: **≥2 min** on compound work for hypertrophy and strength.

- American College of Sports Medicine. *Position Stand: Progression Models in
  Resistance Training for Healthy Adults.* Med Sci Sports Exerc. 2009;41(3):687–708.
- Schoenfeld BJ, Grgic J, Van Every DW, Plotkin DL. *Loading Recommendations for
  Muscle Strength, Hypertrophy, and Local Endurance.* Sports (Basel). 2021;9(2):32.
- Grgic J, Schoenfeld BJ, Skrepnik M, et al. *Effects of Rest Interval Duration
  in Resistance Training on Measures of Muscular Strength.*
  Sports Med. 2018;48(1):137–151.

### 7.4 Autoregulation: RIR / RPE
Log **reps in reserve**, not just weight × reps. RIR is what makes effort
comparable across sessions and is the input the progression engine needs.

```
RPE 10 = 0 RIR (failure)   RPE 9 = 1 RIR   RPE 8 = 2 RIR   RPE 7 = 3 RIR
```
Productive hypertrophy work: RPE 7–9. Note that novices systematically
underestimate proximity to failure — weight RIR confidence by training age.

- Zourdos MC, Klemp A, Dolan C, et al. *Novel Resistance Training-Specific Rating
  of Perceived Exertion Scale Measuring Repetitions in Reserve.*
  J Strength Cond Res. 2016;30(1):267–75.
- Helms ER, Cronin J, Storey A, Zourdos MC. *Application of the Repetitions in
  Reserve-Based Rating of Perceived Exertion Scale for Resistance Training.*
  Strength Cond J. 2016;38(4):42–49.

### 7.5 Estimated 1RM (progress metric, no testing required)

```
Epley:    e1RM = w · (1 + reps/30)
Brzycki:  e1RM = w / (1.0278 − 0.0278·reps)
```
Accurate to ~10 reps; degrades badly beyond that — cap input at 12 reps.
Adjust for RIR by treating reps as `reps + RIR` before applying the formula.

- Epley B. *Poundage Chart.* Boyd Epley Workout, Univ. of Nebraska, 1985.
- Brzycki M. *Strength Testing—Predicting a One-Rep Max from Reps-to-Fatigue.*
  JOPERD. 1993;64(1):88–90.
- Grgic J, Lazinica B, Schoenfeld BJ, Pedisic Z. *Test–Retest Reliability of the
  One-Repetition Maximum (1RM) Strength Assessment: a Systematic Review.*
  Sports Med Open. 2020;6:31.

### 7.6 Volume load (secondary metric)
`volume_load = Σ (sets × reps × load)` — useful per-muscle trend line, but it
rewards high-rep light work. Never use it alone to judge progress.

### 7.7 GRIT's own choices, where the literature does not reach
Recorded here rather than buried in code, because each one is a judgement call and
not a finding. All are implemented in `src/lib/engine/strength.ts`.

| Choice | Value | Why |
|---|---|---|
| A helper muscle's share of a set | **0.5** | §7.2 counts sets per muscle but does not say what a triceps earns from a bench press. Half is the common practice; counting it as a whole set would double the apparent chest-and-triceps volume of any push day. |
| Novice RIR discount | **−1 rep** | §7.4: novices systematically underestimate proximity to failure. Reading a reported RIR one rep closer to failure makes the 1RM estimate smaller and the load progression slower — conservative in both directions. |
| Weekly target for a novice | **10–14 sets** | The bottom of §7.2's 10–20 band, built into rather than opened at. A default that starts at 20 buys fatigue before it buys muscle in someone who has been training a month. |
| Walking cadence for step de-duplication | **100 / 120 steps·min⁻¹** | 100 is §3.5's cited moderate cadence; 120 is the brisk pace in the same row. Used only to subtract a logged walk's steps from the day's count, so the sensitivity is low. |
| Running cadence | **160 / 175 steps·min⁻¹** | An assumption, not a citation. Same purpose and the same low sensitivity as above. |
| How a lifting session is priced | elapsed time **less** logged cardio minutes | A run logged inside a gym session is already paid for by its own entry (§3.1); charging the session clock for it as well would count the same work twice. |
| Default rest | **120 s compound, 90 s isolation** | §7.3 asks for ≥2 min on compound work for hypertrophy and strength, and does not require it of isolation work. |

---

## 8. Recovery

### 8.1 Sleep — the highest-leverage, least-logged variable
In a matched calorie deficit, 5.5h vs 8.5h of sleep produced the **same total
weight loss** but **55% less fat loss** and **60% more lean mass loss**.

- Nedeltcheva AV, Kilkus JM, Imperial J, Schoeller DA, Penev PD.
  *Insufficient sleep undermines dietary efforts to reduce adiposity.*
  Ann Intern Med. 2010;153(7):435–41.
- Hirshkowitz M, Whiton K, Albert SM, et al. *National Sleep Foundation's sleep
  time duration recommendations.* Sleep Health. 2015;1(1):40–43. → 7–9h adults.
- Watson NF, Badr MS, Belenky G, et al. *Recommended Amount of Sleep for a
  Healthy Adult: AASM/SRS Consensus Statement.* Sleep. 2015;38(6):843–4.

**This is why GRIT logs sleep.** It is not a wellness garnish; it changes the
composition of the result.

### 8.2 Deload triggers (heuristic, weak evidence — label as such)
Honest position: deload protocols are under-researched. Autoregulate instead of
scheduling dogmatically. Flag a deload when ≥2 of:
- e1RM flat or falling on a main lift for 3 consecutive weeks
- session RPE rising while load is static
- sleep <6.5h average over 7 days
- resting HR elevated >7 bpm over 14-day baseline
- subjective readiness ≤2/5 for 3+ sessions

### 8.3 Hydration
Total water ~3.7 L/day (men) / ~2.7 L/day (women), **including** water from
food (~20%). Replace 1.25–1.5 L per kg of body mass lost in a session.

- Institute of Medicine. *DRI for Water, Potassium, Sodium, Chloride, and
  Sulfate.* NAP, 2005.
- Sawka MN, Burke LM, Eichner ER, et al. *ACSM Position Stand: Exercise and
  Fluid Replacement.* Med Sci Sports Exerc. 2007;39(2):377–90.

---

## 9. Body composition & anthropometrics

### 9.1 Waist-to-height ratio — preferred simple screen
```
WtHR = waist_cm / height_cm        target < 0.5
```
Outperforms BMI for central adiposity and cardiometabolic risk, and does not
penalise a muscular build. NICE recommends it alongside BMI (for BMI <35).

- NICE. *Overweight and obesity management.* NICE guideline, 2025 (and CG189
  2022 update introducing WtHR).
- Ashwell M, Gunn P, Gibson S. *Waist-to-height ratio is a better screening tool
  than waist circumference and BMI for adult cardiometabolic risk factors.*
  Obes Rev. 2012;13(3):275–86.

### 9.2 BMI — show it, caveat it
`BMI = kg / m²`. Population screening tool; misclassifies muscular individuals.
Never use it to set a target in a training app.

### 9.3 US Navy circumference body-fat estimate (±3–4%)
```
male:   %BF = 495 / (1.0324 − 0.19077·log10(waist−neck) + 0.15456·log10(height)) − 450
female: %BF = 495 / (1.29579 − 0.35004·log10(waist+hip−neck) + 0.22100·log10(height)) − 450
```
(all circumferences in cm)

- Hodgdon JA, Beckett MB. *Prediction of percent body fat for U.S. Navy men and
  women from body circumferences and height.* Naval Health Research Center
  Reports No. 84-29 / 84-11, San Diego, 1984.

Treat as a **trend instrument, not a measurement.** Report the ±4% band every
time. Measure under identical conditions (morning, fasted, post-void).

---

## 10. Supplements (only those with position-stand support)

| Supplement | Dose | Evidence |
|---|---|---|
| Creatine monohydrate | 3–5 g/day, no loading needed | Kreider et al., ISSN 2017 |
| Caffeine | 3–6 mg/kg, 60 min pre | Guest et al., ISSN 2021 |
| Protein powder | only to close a §6.1 gap | Jäger et al., ISSN 2017 |
| Vitamin D | test first; supplement if deficient | NIH ODS |

- Kreider RB, Kalman DS, Antonio J, et al. *ISSN position stand: safety and
  efficacy of creatine supplementation in exercise, sport, and medicine.*
  J Int Soc Sports Nutr. 2017;14:18.
- Guest NS, VanDusseldorp TA, Nelson MT, et al. *ISSN position stand: caffeine
  and exercise performance.* J Int Soc Sports Nutr. 2021;18:1.

Everything else — BCAAs, testosterone boosters, fat burners, glutamine — is
deliberately absent. GRIT does not list a supplement without a position stand
or meta-analysis behind it.

---

## 11. Health-floor metrics

### 11.1 Daily steps
Mortality benefit accrues up to ~8,000–10,000 steps/day (adults <60) and
~6,000–8,000 (adults ≥60), then plateaus. Default target 8,000 — not 10,000,
which has no scientific origin.

- Paluch AE, Bajpai S, Bassett DR, et al. *Daily steps and all-cause mortality:
  a meta-analysis of 15 international cohorts.*
  Lancet Public Health. 2022;7(3):e219–e228.

### 11.2 Cardiorespiratory fitness
Worth tracking: it is a stronger mortality predictor than most risk factors, with
no observed upper limit of benefit.

- Mandsager K, Harb S, Cremer P, et al. *Association of Cardiorespiratory
  Fitness With Long-term Mortality Among Adults Undergoing Exercise Treadmill
  Testing.* JAMA Netw Open. 2018;1(6):e183605.

Field estimates (no lab needed): Cooper 12-min run, Rockport 1-mile walk test,
or resting HR + step-test proxies.

---

## 12. Free, licence-safe data sources

| Source | Content | Licence / terms |
|---|---|---|
| USDA FoodData Central API | ~2M foods, Foundation/SR Legacy/Branded | Free API key; US public domain |
| Open Food Facts API | 3M+ barcoded products, global | ODbL (attribution + share-alike) |
| 2024 Adult Compendium | MET values, all activities | Free, cite the paper |
| free-exercise-db (GitHub) | 800+ exercises + images | Public domain (Unlicense) |
| wger | Exercise DB + nutrition API, self-hostable | AGPL-3.0 |
| NIH Body Weight Planner | Hall-model reference implementation | US Gov, public domain |
| Android Health Connect | Steps, HR, sleep, weight from device | Free SDK |

**Known gap:** USDA's coverage of South Asian, Middle Eastern, and African home
cooking is poor, and Open Food Facts covers packaged goods far better than
cooked dishes. Any non-Western user needs a **custom recipe/food library** —
plan for a "define my own dish once, reuse forever" flow as a first-class
feature, not an afterthought.

### 12.1 The bundled Bangladesh food table, and how sure a food number is (dated 2026-12-14)

**Source.** `src/lib/foods.ts` holds 42 foods carried over from the user's own meal-plan
page (artifact "Recomp meal plan"). Each row is tagged:
`usda` = matches USDA FoodData Central SR Legacy for that ingredient (raw chicken, cooked
white rice, dry lentils, eggs…); `label` = a typical pack label (whey, protein bar, soya
chunks, brown bread) — brands differ; `estimate` = a home-cooked or regional average with
no single reference (ruti, chira, muri, paneer, mixed sabji, shak, salad, lean beef,
1.5% milk). **To do:** cross-check the `estimate` rows against the *Food Composition
Table for Bangladesh* (INFS, University of Dhaka / FAO, 2013) and correct row by row.
A unit test checks every non-vegetable row's kcal against Atwater 4/4/9 within 15%,
which catches a typo in a column; vegetables are exempt because their carbs are mostly
fibre, which 4 kcal/g overstates.

**Band: ±20% on every logged food (GRIT choice).** Anchor: US food labels may legally
understate energy by up to 20% (21 CFR 101.9(g)(5), Class II nutrients). A home plate is
weighed by eye and its oil guessed from the pot, so a band no tighter than a label's is
honest. Carried as `intakeFigure()`, provenance `estimated` (rule 4).

**Day verdict (GRIT choice).** "On target" = within ±10% of the calorie goal with at least
90% of the protein target. Tighter would be false precision when every entry is ±20%.
`over` / `under` / `protein-low` otherwise. Shown as a word and a dot, never a score.

**The plan's balancer (engine `balanceAmounts`).** Scales protein, starch and fat foods
by one factor each (exact 3×3 solve, factors clamped to 0.35×–3.5× of the menu amount),
then nudges single portions by their own step; error weights protein ×3, fat ×2, carbs ×1,
so carbs give way first. It aims at targets `computeTargets` already floored, so it cannot
plan under a floor (rule 9). Tested: all seven menu days land within ±5% of P, C and F for
both the page's targets and a GRIT cut.

---

## 13. Non-negotiable design rules derived from the above

1. **Label every number's provenance.** Three tiers:
   `Measured` (scale, logged load/reps) · `Estimated` (±band: body fat, food
   entries) · `Modeled` (TDEE, exercise kcal, projections).
   No app does this. It is the difference between a tool and a slot machine.
2. **Net, not gross**, for exercise calories. Always.
3. **No PAL + logged exercise double-count.** Component model only.
4. **Decisions off trend weight**, never a single reading.
5. **No change to targets more than once per 14 days**, capped at ±10%.
6. **Hard floors** on calories, protein, and fat. The suggestion engine refuses
   to cross them rather than optimising past them.
7. **Under-reporting is the default hypothesis** for an implausibly low observed
   TDEE — not metabolic damage.
8. **Cite in the UI.** Every suggestion carries a "why" with the reference from
   this document. Tap-through, one line, no jargon.
9. **No clinical claims.** No disease, medication, or eating-disorder territory.
   Detect rapid-loss / very-low-intake patterns and surface a referral, not a
   congratulation.
10. **Evidence changes.** Date every claim. Re-review this document annually.

---

*Last reviewed: 2026-12-12. §3.1 other-sports table and §7.7 added for Step 2.*
