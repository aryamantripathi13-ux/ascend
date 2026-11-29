// All built-in content: CFA 2027 Level I modules, the 12-week program, foods and meals.

// Names and counts: CFA Institute "2027 Level I Topic Outlines". Array order = study order.
// days = study days (Sundays excluded) in the default 30 Nov 2026 plan. Leading digit = difficulty 1-3.
const topic = (id, name, weight, days, modules) => ({
  id, name, weight, days,
  modules: modules.trim().split('\n').map((line, i) => ({
    id: `${id}-${i + 1}`, topic: id, n: i + 1, diff: +line.trim()[0], name: line.trim().slice(2),
  })),
});

export const TOPICS = [
  topic('QM', 'Quantitative Methods', [11, 14], 8, `
    1 Returns of Financial Assets and Instruments
    1 Types of Financial Returns
    2 Benchmarking Returns
    3 The Time Value of Money in Finance
    2 Statistical Characteristics of Asset Returns
    2 Statistical Distributions for Financial Asset Prices and Returns
    3 Estimation and Hypothesis Testing
    2 The Return and Risk of a Financial Portfolio
    2 Simulation of Financial Asset Prices and Returns
    3 Applications of Simple Linear Regression in Finance
    1 Introduction to Financial Data Science`),
  topic('EC', 'Economics', [6, 9], 5, `
    2 The Firm and Market Structures
    2 Understanding Business Cycles
    2 Fiscal Policy
    2 Monetary Policy
    1 Introduction to Geopolitics
    2 International Trade
    2 Capital Flows and the FX Market
    2 Exchange Rate Calculations`),
  topic('FSA', 'Financial Statement Analysis', [11, 14], 11, `
    1 Introduction to Financial Statement Analysis
    2 Analyzing Income Statements
    2 Analyzing Balance Sheets
    3 Analyzing Statements of Cash Flows I
    3 Analyzing Statements of Cash Flows II
    3 Analysis of Inventories
    3 Analysis of Long-Term Assets
    2 Topics in Long-Term Liabilities and Equity
    3 Analysis of Income Taxes
    2 Financial Reporting Quality
    2 Financial Analysis Techniques
    2 Introduction to Financial Statement Modeling`),
  topic('CI', 'Corporate Finance', [6, 9], 5, `
    1 Organizational Forms, Corporate Issuer Features, and Ownership
    1 Investors and Other Stakeholders
    1 Corporate Governance: Conflicts, Mechanisms, Risks, and Benefits
    2 Working Capital and Liquidity
    2 Capital Investments and Capital Allocation
    2 Capital Structure
    1 Business Models`),
  topic('EQ', 'Equities', [11, 14], 8, `
    1 Equity Instrument Features
    1 Equity Jurisdictions, Classes, and the Voting Process
    2 Equity Issuance and Trading
    2 Sources of Equity Returns
    2 Introduction to Equity Valuation
    3 Discounted Cash Flow (DCF) and Growth Models
    2 Relative Value Equity Valuation Approaches
    2 Financial Statement Forecasting in Equity Valuation
    2 Industry and Competitive Analysis
    2 Company Analysis: Past, Present, and Future
    1 Equity Analyst Research Reports
    2 The Capital Asset Pricing Model, Market Model, and Other Factor-Based Equity Models`),
  topic('FI', 'Fixed Income', [11, 14], 11, `
    1 Fixed-Income Instrument Features
    1 Fixed-Income Cash Flows and Types
    1 Fixed-Income Issuance and Trading
    1 Fixed-Income Markets for Corporate Issuers
    1 Fixed-Income Markets for Government Issuers
    3 Fixed-Income Bond Valuation: Prices and Yields
    3 Yield and Yield Spread Measures for Fixed-Rate Bonds
    2 Yield and Yield Spread Measures for Floating-Rate Instruments
    3 The Term Structure of Interest Rates: Spot, Par, and Forward Curves
    2 Interest Rate Risk and Return
    3 Yield-Based Bond Duration Measures and Properties
    3 Yield-Based Bond Convexity and Portfolio Properties
    2 Curve-Based and Empirical Fixed-Income Risk Measures
    2 Credit Risk
    2 Credit Analysis for Government Issuers
    2 Credit Analysis for Corporate Issuers
    2 Fixed-Income Securitization
    2 Asset-Backed Security (ABS) Instrument and Market Features
    2 Mortgage-Backed Security (MBS) Instrument and Market Features`),
  topic('DER', 'Derivatives and Risk Management', [6, 9], 5, `
    1 Derivative Instrument and Derivative Market Features
    1 Forward Commitment and Contingent Claim Features and Instruments
    1 Derivative Benefits, Risks, and Issuer and Investor Uses
    3 Arbitrage, Replication, and the Cost of Carry in Pricing Derivatives
    3 Pricing and Valuation of Forward Contracts and for an Underlying with Varying Maturities
    3 Pricing and Valuation of Futures Contracts
    3 Pricing and Valuation of Interest Rate and Other Swaps
    3 Pricing and Valuation of Options
    3 Option Replication Using Put–Call Parity
    3 Valuing a Derivative Using a One-Period Binomial Model`),
  topic('ALT', 'Alternative Investments', [6, 9], 1, `
    1 Alternative Investment Features, Methods, and Structures
    1 Alternative Investment Performance and Returns
    1 Investments in Private Capital: Equity and Debt
    1 Real Estate and Infrastructure
    1 Natural Resources
    1 Hedge Funds
    1 Introduction to Digital Assets`),
  topic('PM', 'Portfolio Construction', [8, 12], 2, `
    2 Portfolio Risk and Return: Part I
    2 Portfolio Risk and Return: Part II
    1 Portfolio Management: An Overview
    2 Basics of Portfolio Planning and Construction
    2 The Behavioral Biases of Individuals
    1 Introduction to Risk Management`),
  topic('ETH', 'Ethical and Professional Standards', [10, 15], 3, `
    1 Ethics and Trust in the Investment Profession
    2 Code of Ethics and Standards of Professional Conduct
    2 Guidance for Standard I: Professionalism
    2 Guidance for Standard II: Integrity of Capital Markets
    2 Guidance for Standard III: Duties to Clients
    2 Guidance for Standard IV: Duties to Employers
    2 Guidance for Standard V: Investment Analysis, Recommendations, and Actions
    2 Guidance for Standard VI: Conflicts of Interest
    2 Guidance for Standard VII: Responsibilities as a CFA Institute Member or CFA Candidate
    2 Application of the Code and Standards: Level I`),
];
export const MODULES = TOPICS.flatMap((t) => t.modules);
export const TOPIC = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m]));
export const STANDARDS = MODULES.filter((m) => m.name.startsWith('Guidance for ')).map((m) => m.name.slice(13));

// ---------- Training program ----------
// ex(id, name, type, sets per phase, reps per phase, rest min, cue, swaps, mainLift)
// types: w = weight x reps (optional logging); plyo / sprint = counted contacts; reps; sec; task = tick only
const ex = (id, name, type, sets, reps, rest, cue, swaps, main = false) => ({
  id, name, type, sets, reps, rest, cue, swaps, main,
});
const same = (v) => [v, v, v];
// A basketball drill: one tick, no numbers to type.
const task = (id, name, dose, cue) => ({ ...ex(id, name, 'task', same(1), same([1, 1]), 0, cue, []), dose });
// Easy, low-impact cardio sits only on non-jump days, because hard or frequent cardio blunts power first.
const ZONE2 = { name: 'Incline walk or bike', minutes: [20, 25, 30] };

export const PHASES = { F: 'Foundation', B: 'Build', P: 'Peak' };
export const CONTACT_CAP = { F: 110, B: 140, P: 130 };

export const SESSIONS = [
  {
    key: 'upperA', name: 'Upper A — Push', focus: 'Upper chest, shoulders, triceps, abs', cardio: ZONE2,
    skills: { name: 'Right-hand handles', drills: [
      task('sk-pound', 'Right-hand pound series', '4 moves × 30 s, 3 rounds', 'Waist, knee, cross in front, in-and-out. Eyes up.'),
      task('sk-pace', 'Change of pace into right layup', '15 makes', 'Slow, then explode. Finish with the right hand.'),
      task('sk-mikan', 'Mikan and reverse Mikan', '3 × 10 makes', 'Ball stays high. Do an extra round on the right.'),
    ] },
    warmup: ['5 min easy cardio', 'Band pull-aparts and arm circles, 2 × 15', 'Scapular push-ups, 2 × 10', '2 ramp-up sets of the first lift'],
    exercises: [
      ex('incline', 'Incline barbell press', 'w', [3, 4, 5], [[6, 10], [6, 8], [4, 6]], 2.5, 'Bench at about 30°. Shoulder blades pinned, bar to upper chest.', ['Incline dumbbell press', 'Incline machine press'], true),
      ex('ohp', 'Standing overhead press', 'w', [3, 4, 4], [[6, 10], [5, 8], [4, 6]], 2.5, 'Squeeze glutes, ribs down, bar finishes over mid-foot.', ['Seated dumbbell press', 'Machine shoulder press'], true),
      ex('lateral', 'Dumbbell lateral raise', 'w', [4, 5, 4], same([12, 20]), 1, 'Lead with the elbows, stop at shoulder height, lower slowly.', ['Cable lateral raise', 'Machine lateral raise']),
      ex('dips', 'Weighted dips', 'w', [3, 3, 3], [[6, 10], [6, 10], [5, 8]], 2, 'Log added weight (0 = bodyweight). Slight forward lean.', ['Assisted dips', 'Close-grip bench press']),
      ex('fly', 'Low-to-high cable fly', 'w', [3, 3, 2], same([10, 15]), 1, 'Sweep up toward chin height, squeeze the upper chest.', ['Incline dumbbell fly', 'Pec deck']),
      ex('ohext', 'Overhead cable triceps extension', 'w', [3, 4, 3], same([10, 15]), 1, 'Elbows still, full stretch at the bottom.', ['EZ-bar skull crusher', 'Rope pushdown']),
      ex('legraise', 'Hanging leg raise', 'reps', [3, 3, 3], same([8, 15]), 1, 'Curl the pelvis up, no swinging.', ['Cable crunch', 'Ab wheel rollout']),
    ],
  },
  {
    key: 'athleticA', name: 'Athletic A — Track + Legs', focus: 'Acceleration, jumps, heavy pull, tendons',
    warmup: ['5 min jog on the track', 'Leg swings and walking lunges', 'A-skips and B-skips, 2 × 20 m', '3 build-up sprints at 60, 70, 80%'],
    exercises: [
      ex('accel', '20–30 m accelerations', 'sprint', [1, 1, 1], [[6, 6], [7, 8], [6, 8]], 2, 'Full recovery between reps. Stay low for the first steps. Log sprints done.', ['Gentle hill sprints', 'Bike sprints (low impact)']),
      ex('boxjump', 'Box jumps', 'plyo', [3, 4, 4], [[4, 4], [4, 4], [3, 3]], 1.5, 'Max intent, quiet landing, step down.', ['Squat jump to low box', 'Step-up jumps']),
      ex('broad', 'Broad jumps', 'plyo', [3, 4, 4], same([3, 3]), 1.5, 'Big arm swing, stick the landing.', ['Medicine ball broad throw', 'Standing vertical jumps']),
      ex('trapbar', 'Trap-bar deadlift', 'w', [3, 4, 4], [[4, 6], [3, 5], [2, 4]], 3, 'Heavy but fast. Leave 1–2 reps in the tank.', ['Back squat', 'Front squat'], true),
      ex('pogo', 'Pogo hops', 'plyo', [3, 3, 3], [[15, 15], [20, 20], [20, 20]], 1, 'Stiff ankles, short ground contact.', ['Ankle bounces', 'Jump rope']),
      ex('calfiso', 'Isometric calf raise hold', 'sec', [3, 4, 3], same([30, 45]), 1.5, 'Hold mid-range and push hard. Tendon work.', ['Seated calf isometric', 'Single-leg calf raise hold']),
    ],
  },
  {
    key: 'upperB', name: 'Upper B — Pull', focus: 'Lats, upper back, rear delts, biceps', cardio: ZONE2,
    skills: { name: 'Right-hand finishing', drills: [
      task('sk-onefoot', 'Right layups off the left foot', '20 makes', 'Both sides of the rim. Use the glass.'),
      task('sk-power', 'Power and reverse layups, right hand', '10 makes each', 'Two feet, chin the ball, protect it.'),
      task('sk-inside', 'Inside-hand layups', '10 makes', 'Right hand from the left side. Soft touch.'),
    ] },
    warmup: ['5 min easy cardio', 'Dead hangs, 2 × 20 s', 'Band face pulls, 2 × 15', '2 ramp-up sets of the first lift'],
    exercises: [
      ex('pullup', 'Weighted pull-up', 'w', [4, 4, 5], [[4, 8], [4, 8], [3, 6]], 2.5, 'Log added weight (0 = bodyweight). Full hang to chin over bar.', ['Assisted pull-up', 'Neutral-grip pulldown'], true),
      ex('row', 'Chest-supported row', 'w', [4, 4, 4], [[6, 10], [6, 10], [5, 8]], 2, 'Pull to the lower ribs, pause, control down.', ['Barbell row', 'Seated cable row'], true),
      ex('pulldown', 'Lat pulldown', 'w', [3, 4, 3], same([8, 12]), 1.5, 'Drive elbows to your sides.', ['Straight-arm pulldown', 'Single-arm pulldown']),
      ex('reardelt', 'Rear delt fly', 'w', [4, 4, 3], same([12, 20]), 1, 'Soft elbows, move from the shoulder.', ['Face pull', 'Reverse pec deck']),
      ex('inccurl', 'Incline dumbbell curl', 'w', [3, 4, 3], same([8, 12]), 1.5, 'Arms hang behind the torso, no swing.', ['EZ-bar curl', 'Cable curl']),
      ex('hammer', 'Hammer curl', 'w', [3, 3, 3], same([8, 12]), 1, 'Neutral grip, control the descent.', ['Rope hammer curl', 'Cross-body curl']),
      ex('carry', 'Farmer carry', 'sec', [3, 3, 3], same([30, 45]), 1.5, 'Heavy, tall posture. Log seconds.', ['Dead hang', 'Wrist curl hold']),
    ],
  },
  {
    key: 'court', name: 'Court Day', focus: 'Right-hand finishing, handles, shooting, conditioning',
    warmup: ['5 min jog and dynamic stretches', 'Defensive slides, 2 lengths', 'Form shooting close to the rim, 25 makes'],
    exercises: [
      task('ct-mikan', 'Mikan series', '4 × 10 makes', 'Mikan, then reverse Mikan. Extra round on the right.'),
      task('ct-finish', 'Right-hand finishing package', '10 makes each', 'Layup, power layup, reverse, floater.'),
      task('ct-handle', 'Right-hand handles on the move', '12 min', 'Crossovers, hesitations, change of pace into a finish.'),
      task('ct-form', 'Form shooting', '40 makes', 'Start at the rim, step back only when it is clean.'),
      task('ct-spots', 'Catch-and-shoot, 5 spots', '10 makes per spot', 'Feet set before the catch.'),
      task('ct-pull', 'Pull-up jumpers off the dribble', '15 makes each direction', 'Drive right as often as left.'),
      task('ct-ft', 'Free throws', '30 shots', 'Same routine every shot.'),
      ex('suicide', 'Full-court sprints / suicides', 'sprint', [1, 1, 1], [[4, 4], [6, 6], [6, 6]], 1.5, 'Touch each line. Stop if form breaks.', ['Bike intervals (low impact)', 'Half-court shuttles']),
      task('ct-cool', 'Cool-down mobility', '10 min', 'Hips, ankles, hamstrings.'),
    ],
  },
  {
    key: 'upperC', name: 'Upper C — Shoulders + Arms', focus: 'Delt width and arm volume', cardio: ZONE2,
    skills: { name: 'Shooting', drills: [
      task('sk-form', 'Form shooting, close range', '40 makes', 'Elbow under the ball, hold the follow-through.'),
      task('sk-spots', 'Catch-and-shoot, 5 spots', '8 makes per spot', 'Same footwork every rep.'),
      task('sk-ft', 'Free throws', '25 shots', 'Same routine every shot.'),
    ] },
    warmup: ['5 min easy cardio', 'Band external rotations, 2 × 15', '2 ramp-up sets of the first press'],
    exercises: [
      ex('dbpress', 'Seated dumbbell shoulder press', 'w', [4, 4, 4], [[6, 10], [6, 10], [5, 8]], 2, 'Elbows slightly forward, full range.', ['Machine shoulder press', 'Arnold press'], true),
      ex('cablelat', 'Cable lateral raise', 'w', [4, 5, 4], same([12, 20]), 1, 'Constant tension, no hip drive.', ['Dumbbell lateral raise', 'Lean-away lateral raise']),
      ex('facepull', 'Cable face pull', 'w', [3, 3, 3], same([12, 20]), 1, 'Pull to the forehead, rotate out.', ['Reverse pec deck', 'Band face pull']),
      ex('ezcurl', 'EZ-bar curl (superset A1)', 'w', [3, 4, 3], same([8, 12]), 0.5, 'Go straight to A2.', ['Barbell curl', 'Machine curl']),
      ex('pushdown', 'Rope pushdown (superset A2)', 'w', [3, 4, 3], same([10, 15]), 1.5, 'Split the rope at the bottom.', ['Bar pushdown', 'Close-grip push-up']),
      ex('cablecurl', 'Cable curl (superset B1)', 'w', [3, 3, 2], same([10, 15]), 0.5, 'Go straight to B2.', ['Preacher curl', 'Concentration curl']),
      ex('dbext', 'Overhead dumbbell extension (superset B2)', 'w', [3, 3, 2], same([10, 15]), 1.5, 'Full stretch, elbows pointing up.', ['Dumbbell skull crusher', 'Triceps machine']),
      ex('revcurl', 'Reverse curl', 'w', [2, 3, 2], same([10, 15]), 1, 'Forearms. Wrists straight.', ['Wrist curl', 'Plate pinch curl']),
      ex('crunch', 'Cable crunch', 'w', [3, 3, 3], same([10, 15]), 1, 'Ribs to hips.', ['Decline sit-up', 'Hanging knee raise']),
    ],
  },
  {
    key: 'athleticB', name: 'Athletic B — Jump + Posterior', focus: 'Reactive jumps, hamstrings, single leg, core',
    warmup: ['5 min jog', 'Ankle and hip prep, glute bridges', 'Skips and 3 build-up jumps'],
    exercises: [
      ex('depth', 'Depth jumps', 'plyo', [3, 4, 4], same([4, 4]), 2, 'Low box. Land and explode up immediately.', ['Drop landings', 'Box jumps']),
      ex('approach', 'Approach jumps at the rim', 'plyo', [3, 4, 5], [[4, 4], [4, 4], [3, 3]], 2, 'Max effort, full rest. Touch as high as you can.', ['Standing vertical jumps', 'One-step jumps']),
      ex('rdl', 'Romanian deadlift', 'w', [3, 4, 3], [[6, 8], [5, 8], [4, 6]], 2.5, 'Hips back, flat back, stop when hamstrings are tight.', ['Dumbbell Romanian deadlift', '45° back extension'], true),
      ex('nordic', 'Nordic curl', 'reps', [3, 3, 3], [[3, 5], [4, 6], [4, 6]], 2, 'Lower as slowly as you can.', ['Lying leg curl', 'Slider leg curl']),
      ex('split', 'Bulgarian split squat (each leg)', 'w', [2, 2, 2], same([6, 8]), 1.5, 'Low volume. Controlled, drive through the front foot.', ['Step-up', 'Reverse lunge']),
      ex('pallof', 'Pallof press (each side)', 'w', [3, 3, 3], same([10, 12]), 1, 'Resist rotation.', ['Dead bug', 'Suitcase carry']),
    ],
  },
  {
    key: 'recovery', name: 'Recovery', focus: 'Mobility, sleep, easy movement', cardio: { name: 'Easy walk', minutes: [30, 35, 40] },
    warmup: ['10–15 min mobility: hip flexors, hamstrings, ankles, upper back, shoulders', 'Optional: light shootaround', 'Optional: sauna, drink water', 'Sleep 8+ hours'],
    exercises: [],
  },
];

// ---------- Food ----------
const food = (name, unit, p, kcal, c, f, extra = {}) => ({ name, unit, p, kcal, c, f, ...extra });
const fruit = (name, unit, p, kcal, c) => food(name, unit, p, kcal, c, 0.4, { fruit: 1 });

export const FOODS = {
  egg: food('Egg', '1 egg', 6, 70, 0.5, 5),
  milk: food('Milk (plain or flavoured)', '250 ml', 8, 150, 12, 7.5),
  chicken: food('Chicken, grilled or boiled', '100 g', 30, 165, 0, 4),
  tikka: food('Chicken tikka', '100 g', 25, 170, 2, 7),
  tandoori: food('Tandoori chicken', '100 g', 26, 180, 2, 8),
  wrap: food('Plain chicken shawarma wrap', '1 wrap', 25, 420, 40, 17, { carb: 'roti' }),
  rice: food('Rice, cooked', '1 plate (250 g)', 6, 320, 70, 1, { carb: 'rice' }),
  roti: food('Roti', '1 roti', 3, 100, 18, 2.5, { carb: 'roti' }),
  bread: food('Bread', '1 slice', 2.5, 70, 13, 1, { carb: 'bread' }),
  oats: food('Oats, dry', '60 g', 8, 230, 40, 4, { carb: 'oats' }),
  fruit: fruit('Fruit, any allowed', '1 serving', 1, 90, 22),
  banana: fruit('Banana', '1', 1.3, 105, 27),
  apple: fruit('Apple', '1', 0.5, 95, 25),
  mango: fruit('Mango', '1 cup', 1.4, 100, 25),
  orange: fruit('Orange', '1', 1.2, 60, 15),
  mosambi: fruit('Mosambi', '1', 1, 50, 12),
  papaya: fruit('Papaya', '1 bowl', 0.7, 65, 16),
  watermelon: fruit('Watermelon', '2 cups', 1.8, 90, 22),
  muskmelon: fruit('Muskmelon', '1 bowl', 1.5, 60, 14),
  grapes: fruit('Grapes', '1 cup', 1, 100, 27),
  pomegranate: fruit('Pomegranate', '1', 2.5, 120, 27),
  chikoo: fruit('Chikoo', '2', 0.8, 140, 34),
  pear: fruit('Pear', '1', 0.6, 100, 27),
  kiwi: fruit('Kiwi', '2', 1.6, 90, 21),
  strawberries: fruit('Strawberries', '1 cup', 1, 50, 12),
  dates: fruit('Dates', '4', 1.6, 190, 50),
  raisins: fruit('Raisins', '30 g', 1, 90, 23),
  curd: food('Curd / yogurt', '200 g', 7, 120, 9, 6, { toggle: 'curd' }),
  paneer: food('Paneer', '100 g', 18, 265, 4, 20, { toggle: 'paneer' }),
  whey: food('Whey protein', '1 scoop', 24, 120, 3, 1.5, { toggle: 'whey' }),
  cheese: food('Cheese', '1 slice', 4, 70, 1, 5.5, { toggle: 'cheese' }),
};

export const SLOTS = { breakfast: 'Breakfast', lunch: 'Lunch', pre: 'Pre-workout', post: 'Post-workout', dinner: 'Dinner' };

// Every slot keeps at least one option that needs no carb staple and no optional dairy.
const meal = (name, items) => ({ name, items: Object.entries(items) });
export const MEALS = {
  breakfast: [
    meal('4 boiled eggs, 2 bananas, 300 ml milk', { egg: 4, banana: 2, milk: 1.2 }),
    meal('Oats in milk with banana, 3 eggs', { oats: 1, milk: 1.2, banana: 1, egg: 3 }),
    meal('4-egg plain omelette, bread, apple', { egg: 4, bread: 3, apple: 1 }),
    meal('Banana milkshake, 4 boiled eggs', { milk: 1.6, banana: 2, egg: 4 }),
    meal('Curd and oats with banana, 3 eggs', { curd: 1, oats: 1, banana: 1, egg: 3 }),
  ],
  lunch: [
    meal('Chicken rice bowl (200 g chicken)', { chicken: 2, rice: 1.5 }),
    meal('Grilled chicken with 4 roti', { chicken: 2, roti: 4 }),
    meal('2 plain chicken shawarma wraps, milk', { wrap: 2, milk: 1 }),
    meal('Tandoori chicken with rice', { tandoori: 2, rice: 1.2 }),
    meal('Plain egg bhurji, 4 roti, 100 g chicken', { egg: 4, roti: 4, chicken: 1 }),
    meal('Paneer, 4 roti, 3 eggs', { paneer: 1.5, roti: 4, egg: 3 }),
    meal('250 g chicken, 3 boiled eggs, banana', { chicken: 2.5, egg: 3, banana: 1 }),
  ],
  pre: [
    meal('2 bananas, glass of milk', { banana: 2, milk: 1 }),
    meal('Oats in milk with dates', { oats: 1, milk: 1, dates: 1 }),
    meal('Bread, 2 boiled eggs, orange', { bread: 2, egg: 2, orange: 1 }),
    meal('Fruit bowl and milk', { apple: 1, banana: 1, milk: 1 }),
  ],
  post: [
    meal('500 ml milk, 2 bananas', { milk: 2, banana: 2 }),
    meal('Chicken bowl (200 g chicken, rice)', { chicken: 2, rice: 1 }),
    meal('Milk, whey, banana', { milk: 1.2, whey: 1, banana: 1 }),
    meal('3 boiled eggs, milk, banana', { egg: 3, milk: 1.2, banana: 1 }),
  ],
  dinner: [
    meal('Grilled chicken, 4 roti, apple', { chicken: 1.5, roti: 4, apple: 1 }),
    meal('Tandoori chicken with rice', { tandoori: 2, rice: 1 }),
    meal('4-egg plain omelette, 4 bread, milk', { egg: 4, bread: 4, milk: 1 }),
    meal('Chicken tikka, rice, mosambi', { tikka: 2, rice: 1, mosambi: 1 }),
    meal('Paneer, 3 roti, 2 eggs', { paneer: 1.5, roti: 3, egg: 2 }),
    meal('Chicken tikka, 3 eggs, papaya', { tikka: 2, egg: 3, papaya: 1 }),
  ],
};

// Anything matching this can never be added as a food or a log entry.
export const BANNED = /\b(pineapple|guava|d[ha]?al|chana|chole|chick ?peas?|rajma|lentils?|sambar|vegetables?|veg|veggies?|salad|potato(es)?|aloo|tomato(es)?|onions?|spinach|palak|carrots?|cabbage|cauliflower|gobi|broccoli|capsicum|cucumber|lettuce|okra|bhindi|brinjal|eggplant|mushrooms?|beans?|gourd|pumpkin|radish|beetroot|peas|matar|sabzi|sabji|corn)\b/i;
