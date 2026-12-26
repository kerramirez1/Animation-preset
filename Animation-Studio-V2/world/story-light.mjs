// Creative starting points, independent of the last frame or camera history.
// gain and contrast operate on display midtones. face is a linear paper gain.
// chroma changes color separation. Positive split cools shadows relative to keys.
function palette(gain, contrast, chroma, split, face, bloom, air) {
  return Object.freeze({ gain, contrast, chroma, split, face, bloom, air });
}

const grades = {
  day: palette(0.96, 1.08, 1.04, 0.07, 1, 1, 0.09),
  meadow: palette(0.78, 1.31, 1.29, 0.04, 1, 0.8, 0.09),
  shade: palette(1.16, 0.95, 0.65, 0.05, 0.92, 0.75, 0.14),
  canopy: palette(1.09, 1.06, 0.92, 0.11, 0.92, 0.72, 0.09),
  bridge: palette(0.8, 0.81, 1.24, 0.21, 0.96, 0.78, 0.14),
  deck: palette(0.98, 1.27, 0.91, 0.06, 1.05, 0.72, 0.08),
  evening: palette(1.13, 1.16, 1, 0.24, 0.83, 0.85, 0.13),
  lantern: palette(1.42, .81, 1.19, .13, .96, .28, .13),
  street: palette(1.04, 1.02, 0.86, 0.03, 1, 1, 0.09),
  streetDusk: palette(1.13, 1.04, 1.19, 0.18, 0.77, 0.29, 0.05),
  lastLight: palette(1.52, 1.16, 1.35, 0.19, 0.77, 0.92, 0.08),
  shadedDusk: palette(1.31, 0.72, 2.36, 0.03, 0.78, 0.74, 0.03),
  storm: palette(0.99, 1.08, 0.97, 0.1, 0.78, 0.66, 0.18),
  moon: palette(1.03, 1.1, 1.09, 0.17, 0.48, 0.54, 0.1),
  moonSea: palette(1.25, 0.95, 1.61, 0.24, 0.5, 0.65, 0.12),
  snow: palette(1, 1.05, 0.88, 0.09, 0.94, 0.6, 0.07),
  moonSnow: palette(1.47, 0.82, 1.5, 0.09, 0.61, 0.38, 0.09),
  moonField: palette(1.18, 1.13, 1.09, 0.17, 0.48, 0.54, 0.1),
  room: palette(0.94, 1.15, 1.19, 0.05, 0.95, 0.58, 0.02),
  amberRoom: palette(0.94, 1.15, 1.49, 0.05, 0.95, 0.58, 0.02),
  timberRoom: palette(1.19, 1.08, 0.9, 0.06, 0.95, 0.51, 0.02),
  whiteRoom: palette(0.89, 1.44, 0.82, 0.05, 1.02, 0.38, 0.01),
  darkRoom: palette(1.16, 0.93, 0.91, 0.09, 0.43, 0.36, 0.02),
  lamp: palette(1.04, 1, 0.91, 0.1, 0.69, 0.32, 0.01),
  fire: palette(1.26, 0.94, 0.9, 0.07, 0.72, 0.47, 0.02),
  galley: palette(1.54, 1.02, 1.14, 0.10, 0.93, 0.16, 0.02),
  deep: palette(1.01, 1.04, 0.88, 0.03, 0.64, 0.42, 0.1),
  deepNight: palette(1.01, 1.04, 0.75, 0.03, 0.64, 0.42, 0.1),
};

export function storyLight(w, mood) {
  const night = mood === 'night',
    fire = mood === 'candlelight';
  const room = w.room || w.vehicle || w.interior || w.belowDeck;
  if (w.sub) return night ? grades.deepNight : grades.deep;
  if (w.space || w.underground) return grades.moon;
  if (room) {
    if (night) return grades.darkRoom;
    if (fire && w.preset === 'shipKitchen') return grades.galley;
    if (fire)
      return ['throneRoom', 'dungeon', 'attic', 'captainsCabin'].includes(w.preset)
        ? grades.fire
        : grades.lamp;
    if (mood === 'fluorescent') return grades.whiteRoom;
    if (w.sea || w.preset === 'throneRoom') return grades.timberRoom;
    return mood === 'goldenHour' ? grades.amberRoom : grades.room;
  }
  if (w.snow || w.weather === 'snow') return night ? grades.moonSnow : grades.snow;
  if (night && w.preset === 'farmland') return grades.moonField;
  if (night) return w.marine ? grades.moonSea : grades.moon;
  if (fire) return grades.lamp;
  if (['overcast', 'rain', 'heavyRain', 'storm', 'dust'].includes(w.weather)) return grades.storm;
  if (mood === 'goldenHour' || mood === 'sunset') {
    if (w.preset === 'lanternCourt') return grades.lantern;
    if (w.urban && mood === 'sunset') return grades.streetDusk;
    if (['cemetery', 'forest', 'denseRainforest', 'jungle'].includes(w.preset)) return grades.shadedDusk;
    return mood === 'sunset' ? grades.lastLight : grades.evening;
  }
  if (w.preset === 'suspensionBridge') return grades.bridge;
  if (w.preset === 'highwayOak') return grades.shade;
  if (['forest', 'denseRainforest', 'jungle'].includes(w.preset)) return grades.canopy;
  if (w.sea) return grades.deck;
  if (w.urban) return grades.street;
  if (['farmland', 'countryside', 'riceFields', 'philippineProvince'].includes(w.preset))
    return grades.meadow;
  return grades.day;
}
