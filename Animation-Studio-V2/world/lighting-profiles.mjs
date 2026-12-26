// Editorial guides for displayed sRGB frames. Never auto-expose a shot to pass a check.
const guide = (name, brightness, saturation, shadows = null, faceMin = 48,
  contrast = [11, 33], darkArea = [1, 75]) =>
  Object.freeze({ name, brightness, saturation, shadows, faceMin, contrast, darkArea });
const daylight = guide('Daylight', [54, 70], [35, 55], [20, 25]);
const dusk = guide('Golden hour', [40, 68], [38, 76], [14, 45]);
const night = guide('Night', [12, 46], [15, 77], null, 32);
const fire = guide('Firelight', [18, 53], [25, 82], null, 36);
const room = guide('Interior', [35, 73], [16, 64]);
const wet = guide('Overcast', [30, 69], [12, 56]);
const back = guide('Backlit', [16, 66], [15, 80], null, 0);
const submerged = guide('Underwater', [17, 66], [27, 91], null, 28);
const snow = guide('Snow', [48, 84], [4, 50]);
// Dark pixels include ink and painted surfaces. Track directional shade separately.
const moonRoom = guide('Night interior', [16,39], [33,80], null, 38, [10,29], [33,94]);
const moonSea = guide('Moonlit sea', [17,41], [55,93], null, 36, [8,27], [25,94]);
const moonSnow = guide('Snow at night', [30,56], [32,78], null, 40, [10,30], [7,64]);
const deck = guide('Day on deck', [38,62], [43,78], [13,36], 52, [16,34]);
const roadside = guide('Tree shade', [34,61], [19,54], [15,43], 48);
const kitchen = guide('Warm galley', [36,65], [31,72], null, 46, [14,34]);
const warm = guide('Warm interior', [24,57], [27,77], null, 40, [10,32], [4,89]);
const office = guide('Fluorescent office', [51,76], [5,44], null, 52, [15,34]);
const sunset = guide('Sunset', [38,66], [32,69], [10,46], 44);
const bridge = guide('Bridge', [32,60], [32,71], [15,48]);
export function lookProfile({ lighting, weather }, world = {}, immersion = 0) {
  if (world.sub || immersion > 0.5 || ['caustics', 'submerged'].includes(lighting)) return submerged;
  if (['silhouette', 'strongBacklight'].includes(lighting)) return back;
  const inside = world.interior || world.room || world.vehicle || world.belowDeck;
  const place = world.preset ?? world.location;
  if (place === 'shipKitchen' && ['warmRoom','windowSunlight','candlelight'].includes(lighting)) return kitchen;
  if (inside && lighting === 'warmRoom') return warm;
  if (inside && ['fluorescent','beauty','threePoint'].includes(lighting)) return office;
  if (['night','blueHour','cinematicNight','coldDramatic','darkHallway','rimLight','flashlight','flickeringBulb'].includes(lighting)) {
    if (inside) return moonRoom;
    if (world.snow || weather === 'snow') return moonSnow;
    if (world.marine) return moonSea;
  }
  if (['fireplace', 'torchlight', 'candlelight', 'fireIllumination'].includes(lighting)) return fire;
  if (world.space || world.underground || [
    'night', 'blueHour', 'rimLight', 'cinematicNight', 'emergency', 'coldDramatic',
    'flashlight', 'flickeringBulb', 'darkHallway',
  ].includes(lighting)) return night;
  if (world.interior || world.room || world.vehicle || [
    'warmRoom', 'fluorescent', 'windowSunlight', 'threePoint', 'beauty', 'softWarm',
  ].includes(lighting)) return room;
  if (weather === 'snow' || world.snow) return snow;
  if (['rain', 'heavyRain', 'storm', 'overcast', 'dust'].includes(weather)) return wet;
  if (lighting === 'sunset') return sunset;
  if (['goldenHour', 'sunrise'].includes(lighting)) return dusk;
  if (world.sea) return deck;
  if (place === 'suspensionBridge') return bridge;
  if (['highwayOak','forest','denseRainforest','jungle'].includes(place)) return roadside;
  return daylight;
}
