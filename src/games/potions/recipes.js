// Keyed by the visible colour. Viscosity affects settling and drainage only,
// so every recipe still uses the same aiming, transfer and stopping rules.
export const RECIPES = {
  cyan:    { viscosity: 0,    motif: [2, 4, 7, 9] }, // frost
  amber:   { viscosity: 1,    motif: [0, 2, 4, 5] }, // sun
  magenta: { viscosity: 0.5,  motif: [4, 7, 6, 9] }, // flower
  emerald: { viscosity: 0.32, motif: [1, 3, 2, 6] }, // vine
  coral:   { viscosity: 0.18, motif: [5, 8, 5, 3] }, // fountain
  violet:  { viscosity: 0.75, motif: [0, 5, 3, 8] }, // twin spiral
};
