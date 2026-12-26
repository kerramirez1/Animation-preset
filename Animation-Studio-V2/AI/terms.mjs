// Local, editable search vocabulary. Tags aid discovery and never grant an interaction.
const terms = {
  ladder: 'hagdan',
  stairs: 'hagdan hagdanan',
  staircases: 'hagdan hagdanan',
  stove: 'kalan lutuan',
  kitchen: 'kusina pagluluto',
  dining: 'kainan',
  flooded: 'baha binaha',
  cabin: 'kabina',
  cargo: 'kargamento',
  bridge: 'tulay',
  climb: 'akyat umakyat',
  window: 'bintana',
  floor: 'sahig',
  school: 'paaralan eskwela',
  airplane: 'eroplano',
  street: 'kalsada kalye',
  police: 'pulis',
  nurse: 'nars',
  doctor: 'doktor manggagamot',
  soldier: 'sundalo',
  dog: 'aso',
  cat: 'pusa',
  bird: 'ibon',
  horse: 'kabayo',
  money: 'pera',
  banknote: 'pera salapi',
  water: 'tubig dagat',
  pot: 'kaldero',
  refrigerator: 'ref pridyider',
  lamp: 'ilaw lampara',
  light: 'ilaw',
  morning: 'umaga',
  sunset: 'takipsilim paglubog araw',
  sunrise: 'bukang liwayway pagsikat araw',
  head: 'ulo',
  stand: 'tumayo tayo',
  carry: 'buhat dala bitbit',
  grab: 'hawak dakmain',
  cry: 'iyak umiyak',
  ship: 'barko sasakyang pandagat',
  sinking: 'lumulubog paglubog lumubog',
  interior: 'inside loob panloob',
  room: 'silid kwarto',
  sea: 'dagat karagatan',
  hospital: 'ospital',
  bedroom: 'silid tulugan',
  house: 'bahay tahanan',
  city: 'lungsod siyudad',
  forest: 'gubat kagubatan',
  beach: 'dalampasigan',
  road: 'daan kalsada',
  mountain: 'bundok',
  mountains: 'bundok',
  classroom: 'silid aralan',
  farmland: 'sakahan bukid',
  market: 'palengke tindahan',
  restaurant: 'kainan',
  fire: 'apoy sunog',
  rain: 'ulan umuulan',
  night: 'gabi madilim',
  snow: 'niyebe',
  chair: 'upuan silya',
  table: 'mesa lamesa',
  bed: 'kama higaan',
  door: 'pinto pintuan',
  boat: 'bangka',
  car: 'kotse sasakyan',
  train: 'tren',
  plane: 'eroplano',
  knife: 'kutsilyo',
  plate: 'plato',
  mango: 'mangga prutas fruit',
  rice: 'kanin bigas',
  fish: 'isda',
  apple: 'mansanas prutas fruit',
  banana: 'saging prutas fruit',
  egg: 'itlog',
  chicken: 'manok',
  food: 'pagkain',
  bread: 'tinapay',
  glass: 'baso salamin',
  bottle: 'bote',
  bag: 'supot',
  run: 'takbo tumakbo',
  walk: 'lakad lumakad',
  sit: 'umupo maupo',
  talk: 'magsalita usap',
  swim: 'langoy lumangoy',
  jump: 'talon tumalon',
  fall: 'hulog nahulog',
  hold: 'hawak humawak',
  eat: 'kain kumain',
  drink: 'inom uminom',
  smile: 'ngiti ngumiti',
  sword: 'espada tabak',
  orbit: 'ikot palibot',
  tracking: 'sundan sabayan',
  pullback: 'atras lumayo',
};
export const hints = {
  worlds: {
    sinkingShipInterior:
      'flood flooding leak water tubig tagas pinapasok tumatagilid baha pasilyo alarm watertight door pinto',
    shipEngineRoom: 'machinery makina silid loob inside below deck',
    shipDeck: 'kubierta labas open air',
    shipKitchen: 'galley lutuan loob inside',
    sinkingShip: 'exterior labas paglubog',
    floodedBasement: 'baha tubig silong',
    palengke: 'market puwesto tindahan prutas gulay stall',
    sariSariStore: 'tindahan retail tindera',
    diningRoom: 'hapag kainan',
    forest: 'puno',
    riceFields: 'palayan',
    downtown: 'sentro siyudad',
  },
  props: {
    weighingScale: 'timbangan timbang sukatan bigat',
    katana: 'espada tabak sword',
    spoon: 'kutsara',
    watertightDoor: 'barko ship marine',
    lifeJacket: 'barko rescue salbabida',
    lifeRing: 'barko rescue salbabida',
    ladle: 'sandok pagsandok',
    choppingBoard: 'sangkalan tadtaran',
    fryingPan: 'kawali',
    cup: 'tasa',
    bowl: 'mangkok',
  },
  actions: {
    chop: 'hiwa tadtad maghiwa',
    scoop: 'sandok',
    stir: 'halo haluin',
    getUp: 'bangon bumangon pagbangon',
    wakeUp: 'gising gumising',
  },
  cameras: {
    twoCharacterTracking: 'dalawang kausap usapan dalawa',
    wideStoryFollow: 'sundan paglalakad malawak',
  },
};
const food = new Set(
  (
    'apple banana rice bread cookedMeal mango coconut orange watermelonSlice grapes pineapple tomato carrot ' +
    'eggplant corn onion garlic friedEgg friedChicken grilledFish adobo pancit sinigang silog pandesal lumpia barbecue burger ' +
    'sandwich pizzaSlice donut sardines cannedGoods cake iceCream cookies chocolate hotdog tocino longganisa spaghetti noodles ' +
    'rawChicken rawMeat rawFish egg'
  ).split(' '),
);
export function translatedName(id) {
  return id
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(' ')
    .map((token) => terms[token])
    .filter(Boolean)
    .join(' ');
}
export function keywords(e) {
  const related = [e.role, ...(e.cleanProps ?? [])].filter(Boolean).map(translatedName);
  const tag = e.category === 'props' && food.has(e.id) ? 'food pagkain' : '';
  return [
    ...new Set(
      [hints[e.category]?.[e.id], tag, ...related].filter(Boolean).join(' ').split(' ').filter(Boolean),
    ),
  ];
}
