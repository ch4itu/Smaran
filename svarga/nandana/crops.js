// What grows in Nandana, in minutes and coins. The same numbers as programs/nandana/src/rules.rs, which decides.
export const STEP = 10000, DAY = 8640, PLOTS = 21, BEDS = 9, WET = 480, AWAY = 720, REWARD = 25; // a step is ten seconds, a day has 8640; water and being away in minutes
export const CROPS = [ // minutes with water until ripe, cost of a seed, what it sells for
  { name: "Marigold", many: "marigolds", grow: 30, seed: 2, sell: 4 }, { name: "Tomato", many: "tomatoes", grow: 120, seed: 4, sell: 9 }, { name: "Chilli", many: "chillies", grow: 360, seed: 6, sell: 16 }, { name: "Brinjal", many: "brinjals", grow: 720, seed: 10, sell: 28 }, { name: "Pumpkin", many: "pumpkins", grow: 1440, seed: 16, sell: 50 } ];
export const dayOf = (n) => Math.floor(n / DAY);
/** What the kitchen asks for on this day: [crop, how many] twice. The same for everybody. */
export const order = (n) => { const d = dayOf(n); return [[d % 3, 4], [(d % 3) + 1 + (d % 2), 2]]; };
export const ripe = (b) => !!b && b.a >= CROPS[b.k].grow;
