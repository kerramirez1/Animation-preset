import {recipesV3} from '../production/action-recipes.mjs';
import { read } from '../build-imports.mjs';
import { keywords, translatedName } from './terms.mjs';
import {
  registry,
  kitchenActions,
  interactions,
  feelings,
  compositions,
  lights,
} from '../production/registry.mjs';
import { cast, props, swimmingActions, climbingActions } from '../src/index.mjs';
import { bodyShapeFor } from '../src/costumes.mjs';
import { sheets, previewCell } from './character-sheets.mjs';
import { extraActions } from '../src/acting.mjs';
import { categories, houses } from '../world/land.mjs';
import { collections, modelFor } from '../world/locations.mjs';
import { storyRooms } from '../world/story-rooms.mjs';
import { dressRoom } from '../production/dressing.mjs';
import { library } from '../world/kit.mjs';
import { prop } from '../production/props.mjs';
import { objectPack } from '../production/object-pack.mjs';
import { Vector3 } from 'three';
import { foodIds } from '../production/food.mjs';
import { phaseDefaults, phases } from '../production/phases.mjs';
import { supplyIds } from '../production/supplies.mjs';
import { cameraGuide } from '../Camera-Presets/guide.mjs';
import { directionFor } from '../Camera-Presets/direction.mjs';
import { recipes } from './recipes.mjs';

// Every category needs an explicit entry point. A new category must not silently disappear.
const sources = {
  characters: 'src/profiles',
  overlays: 'production/composition',
  formations: 'production/plan',
  worlds: 'world/land',
  connectors: 'world/connection-plan',
  travelPresets: 'world/connection-plan',
  recipes: 'production/action-recipes',
  actions: 'src/motion',
  directions: 'src/views',
  emotions: 'src/expressions',
  phonemes: 'src/expressions',
  props: 'production/props',
  dressing: 'production/dressing',
  animals: 'production/animals',
  vehicles: 'production/vehicles',
  costumes: 'production/appearance',
  portraits: 'src/lantern',
  accessories: 'production/appearance',
  states: 'production/appearance',
  effects: 'production/effects',
  physics: 'production/effects',
  cameras: 'Camera-Presets/Camera-Kit',
  lighting: 'world/weather',
  weather: 'world/weather',
  audio: 'production/audio',
};
const aliases = { actions: interactions, emotions: feelings, cameras: compositions };
const groupOf = (groups, id) => Object.keys(groups).find((key) => groups[key].includes(id));

const surveys=JSON.parse(read('AI/aerial-evidence.json'));
function worldInfo(id) {
  const w = modelFor(id, 42);
  const group = groupOf(collections, id) ?? groupOf(categories, id) ?? 'Journey';
  let module, sheet;
  if (!w.location) {
    module = houses.includes(id) ? 'interiors' : w.checkpoint ? 'checkpoint' : 'land';
    sheet = houses.includes(id) ? 'Home-Interiors' : w.checkpoint ? 'Harvest-Preview' : 'World-Catalog';
  } else {
    module =
      id === 'lanternCourt'
        ? 'lantern-court'
        : w.belowDeck
          ? 'below-deck'
          : storyRooms.includes(id)
            ? 'story-rooms'
            : w.room
              ? w.districtName
                ? 'venues'
                : 'rooms'
              : w.vehicle || w.sea || w.rail
                ? 'transport'
                : w.districtName
                  ? 'landmarks'
                  : 'estates';
    sheet = w.belowDeck
      ? 'Below-Deck'
      : storyRooms.includes(id)
        ? 'Story-Rooms'
        : w.districtName
          ? 'World-Districts'
          : 'World-Sets';
  }
  return {
    group,
    source: 'world/' + module + '.mjs',
    preview: id === 'lanternCourt' ? 'Previews/Lantern-Court.jpg' : sheet + '.png',
    checks: w.belowDeck
      ? ['deck motion', 'water level', 'door swing', 'foot contact']
      : w.room || w.vehicle || w.interior
        ? ['floor support', 'door clearance', 'camera path']
        : ['ground or water', 'route', 'sight lines'],
  };
}

function propInfo(lib, id) {
  const module = supplyIds.includes(id)
    ? 'production/supplies'
    : phaseDefaults.includes(id)
      ? 'production/phases'
      : foodIds.includes(id)
        ? 'production/food'
        : props.includes(id) && !['shovel', 'rope', 'door'].includes(id)
          ? 'src/story'
          : 'production/props';
  const asset = prop(lib, id);
  try {
    const anchors = [...asset.anchors.keys()];
    const actions = Object.keys(kitchenActions).filter((k) =>
      kitchenActions[k].some((ids) => ids.includes(id)),
    );
    const recipe = objectPack.get(id);
    if (recipe) {
      const { source, group, placement, keywords } = recipe;
      return {
        source,
        group,
        placement,
        keywords,
        anchors,
        actions,
        phases: phases[id],
        sizeM: asset.bounds
          .getSize(new Vector3())
          .toArray()
          .map((n) => +n.toFixed(3)),
        collider: asset.root.userData.physical.shape,
        joints: asset.joints.length ? asset.joints : undefined,
        artwork: asset.setArtwork ? asset.anchors.get('image').userData : undefined,
        previewKind: 'object',
        preview: 'Previews/objects/' + id + '.webp',
      };
    }
    const preview =
      module === 'production/food'
        ? 'Food-Props.png'
        : module === 'production/supplies'
          ? 'Story-Supplies.png'
          : id === 'katana'
            ? 'Previews/Lantern-Court.jpg'
            : [
                  'lifeRing',
                  'lifeJacket',
                  'watertightDoor',
                  'valveWheel',
                  'pressureGauge',
                  'porthole',
                ].includes(id)
              ? 'Ship-Props.png'
              : undefined;
    return { source: module + '.mjs', anchors, actions, phases: phases[id], preview };
  } finally {
    asset.dispose();
  }
}

function describe(category, id, lib, guide) {
  if (!Object.hasOwn(sources, category)) throw Error('Unmapped category ' + category);
  const entry = { category, id, source: sources[category] + '.mjs' };
  const target = aliases[category]?.[id];
  if (target && target !== id) entry.aliasOf = target;
  const base = entry.aliasOf ?? id;
  if (category === 'worlds') {
    if(!surveys[id])throw Error('Missing world survey. Run npm run audit:aerial for '+id);
    Object.assign(entry, worldInfo(id),{aerial:surveys[id]});
  }
  if (category === 'worlds' && storyRooms.includes(id))
    entry.cleanProps = dressRoom(id, 'clean').map((item) => item.type);
  if (category === 'dressing') entry.compatibleWorlds = storyRooms;
  if (category === 'props') Object.assign(entry, propInfo(lib, id));
  if (category === 'characters') {
    entry.role = cast.find((a) => a.id === id).role;
    entry.preview = 'portraits/' + id + '.png';
  }
  if (category === 'characters' || category === 'costumes') {
    const person = category === 'characters';
    const model = person ? cast.find(a => a.id === id) : null;
    const parts = (person ? {sol:['wrench'], timo:['bag'], mina:['camera'], vera:['scarf'], remy:['cape']}
      : {businessSuit:['tie','chain'], teacher:['tie'], officeUniform:['tie'], king:['chain'], queen:['chain']})[id] ?? [];
    const terms = {
      sol:'mekaniko liyabe wrench apron suspenders', nico:'polo bulsa botones',
      bruno:'istasyon formal', businessSuit:'pormal kurbata kadena boss opisina',
      engineer:'inhinyero vest helmet', doctor:'doktor ospital', student:'estudyante paaralan',
      raincoat:'kapote ulan', police:'pulis uniporme', farmer:'magsasaka bukid'
    };
    entry.hybrid = {
      guide:'AI/HYBRID-CHARACTERS.md',
      cutout:{guide:'AI/CUTOUT-DEPTH.md', preview:'Previews/Cutout-Review/Directions.jpg'},
      sheet:'Previews/'+sheets[category].name+'.jpg',
      cell:previewCell(category,registry[category].indexOf(id)),
      ...(person?{bodyShape:bodyShapeFor(model)}:{}),
      parts,
      use:"Keep the Episode-Flow hybrid and cutout defaults. Ease bodyTurn, headTurn or nod from -1 to 1 with fade. Verify hands and eyes."
    };
    entry.keywords=['hybrid','2.5d','bodyTurn','headTurn','lingon','toon','cutout','directional outline',
      'makapal na outline','tingala','yuko','head depth','body depth','dark backing','side thickness',
      'illustrated character',...parts,...(terms[id]??'').split(' ').filter(Boolean)];
  }
  if (category === 'actions') {
    if (extraActions.includes(base)) entry.source = 'src/acting.mjs';
    if (swimmingActions.includes(base) || climbingActions.includes(base))
      entry.source = 'src/adventure.mjs';
    if (kitchenActions[id]) {
      const [tools, surfaces] = kitchenActions[id];
      entry.requires = { target: tools, link: surfaces, hand: 'one hand' };
      entry.source = 'production/acting.mjs';
      if (id === 'chop') entry.preview = 'Story-Chop.png';
    }
    if (base === 'getUp') entry.preview = 'Rise-Preview.png';
  }
  if (category === 'emotions') entry.preview = 'Expressions.jpg';
  if (category === 'portraits') entry.preview = 'Previews/Lantern-Court.jpg';
  if (category === 'lighting') {
    entry.mood = lights[id]?.[0] ?? id;
    entry.source = lights[id] ? 'production/registry.mjs' : 'world/engine.mjs';
  }
  if (category === 'cameras' || category === 'travelPresets') {
    entry.cue = guide[id];
    const {keywords: tags,...direction}=directionFor(id,category==='travelPresets');
    entry.direction=direction;
    entry.keywords=tags;
    if (!entry.cue) throw Error('Missing camera cue ' + id);
    if (base === 'worldRoute') entry.source = 'world/routes.mjs';
    if (base === 'twoCharacterTracking')
      entry.checks = ['partner in target or include', 'both faces visible'];
  }
  const recipe=recipes[category+'/'+id];
  if(recipe){
    const [terms,use,check]=recipe;
    entry.polish={use,check,guide:'AI/STORY-POLISH.md'};
    entry.keywords=[...(entry.keywords??[]),...terms.split(' ')];
  }
  if(category==='vehicles'&&['fishingBoat','sailingShip','yacht','banca'].includes(id)){
    entry.anchors=['deckCenter','shipBow','shipStern'];
    entry.polish={use:'Measure the hull at the waterline and plan an elevated route.',
      check:'Check draft, deck, sail and visible water.',guide:'AI/AERIAL.md'};
  }else if(category==='vehicles')entry.polish={use:'Follow a measured road with move and duration.',
    check:'Clear pedestrians, doors and sight lines.',guide:'AI/STORY-POLISH.md'};
  if(category==='recipes'){
    const r=recipesV3[id];
    entry.recipe={...r,avoid:'Do not substitute the gesture for a required physical result.',
      setup:r.partner?'Bind actor and partner to measured clothing or limb anchor':r.feature?'Independent named joint and measured rest pose':r.prop?'Real prop and grip':r.move?'Supported path and destination':'Actor and stimulus',
      parameters:['time','duration',...(r.move?['to']:[]),...(r.feature?['start','amount','axis']:[])],guide:'AI/ACTION-DIRECTOR.md',check:'Verify '+r.verb+' after direct and in the phone frame.',
      example:r.feature&&!r.stages.length?`driveFeature('${id}', joint, time)`:`performRecipe('${id}', {actor, time, target, to, into})`};
    entry.keywords=[r.filipino,r.verb];
  }
  entry.keywords = [...new Set([...keywords(entry), ...(entry.keywords ?? [])])];
  entry.nameTerms = translatedName(id) || undefined;
  entry.capability = entry.aliasOf ? 'alias' : entry.anchors ? 'measured anchors' : 'registered';
  if (entry.requires) entry.capability = 'linked action';
  return entry;
}

export function catalog() {
  const lib = library(42);
  try {
    const guide = cameraGuide(read('Camera-Presets/STORY-CAMERA.md'));
    return Object.entries(registry).flatMap(([category, ids]) =>
      ids.map((id) => describe(category, id, lib, guide)),
    );
  } finally {
    lib.dispose();
  }
}
