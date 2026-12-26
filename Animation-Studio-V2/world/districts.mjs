export const districts = {
  Medical: ['hospital', 'operatingRoom', 'emergencyRoom', 'clinic'],
  Education: ['classroom', 'schoolHallway', 'playground'],
  Emergency: ['policeStation', 'prison', 'fireStation'],
  Commercial: ['restaurant', 'grocery', 'mall', 'convenienceStore'],
  Transportation: ['airport', 'airplaneInterior', 'subway', 'busTerminal'],
  Industrial: ['factory', 'constructionSite', 'powerPlant'],
  Residential: ['apartment', 'mansion', 'bathroom', 'garage'],
  Heritage: ['piratePort', 'ancientTemple', 'battlefield'],
  Wilderness: ['deepSwamp', 'cliffside', 'denseRainforest'],
  'Disaster scenes': ['earthquake', 'landslide', 'tornado', 'sinkingShip'],
  'Below ground': ['secretBunker', 'buriedTunnel', 'undergroundChamber'],
  Philippines: ['sariSariStore', 'palengke', 'barangayHall', 'jeepneyTerminal'],
};
export const districtOf = (id) => Object.keys(districts).find((group) => districts[group].includes(id));
export const indoor = [
  ...districts.Medical,
  'classroom',
  'schoolHallway',
  'policeStation',
  'prison',
  ...districts.Commercial,
  'airplaneInterior',
  'subway',
  'factory',
  'apartment',
  'bathroom',
  'garage',
  ...districts['Below ground'],
];
export const undergroundSets = districts['Below ground'];
