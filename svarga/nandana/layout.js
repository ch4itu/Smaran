/** Where things are in Nandana, seen from its middle. 21 plots in three rows of seven, nine beds each. The paths between the plots stay empty: the gardener walks there. */
const STEP = 4.8;
export const LAYOUT = {
  ground: { west: -18.3, east: 18.3, north: -8.4, south: 8.8 }, gate: [-2.4, -8.4], well: [8, -10], kitchen: [-9.5, -10.2], palm: [1.6, -10.3],
  plotAt: (i) => [((i % 7) - 3) * STEP, (Math.floor(i / 7) - 1) * STEP],
  bedAt(i, b) { const [x, z] = this.plotAt(i); return [x + ((b % 3) - 1) * 0.95, z + (Math.floor(b / 3) - 1) * 0.95]; },
};
