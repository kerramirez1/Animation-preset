// Small score compiler. A path always comes from the destination set.
// Each stage is a real runtime cue. Feature tracks require an authored child joint.
const definitions = {
  sprintStart: 'run|sprint|arangkada',
  emergencyStop: 'react|stepBack crouch idle|biglang hinto',
  uphillRun: 'run|run|tumakbo paakyat',
  downhillWalk: 'walk|walkDownstairs|lakad pababa',
  slipperyWalk: 'walk|walk stumble|madulas na lakad',
  recoverStumble: 'react|stumble crouch standUp|bumawi ng balanse',
  changeDirection: 'walk|stepBack run|liko',
  retreat: 'escape|stepBack|umatras',
  cautiousApproach: 'walk|walk lookAround|dahan dahang lapit',
  faceTurn: 'react|lookLeft lookRight|lingon',
  coatGrab: 'grab|reach pull|hablutin ang damit',
  collarGrab: 'grab|reach pull|kuwelyo',
  wristGrab: 'grab|reach pull|pulso',
  restrain: 'grab|reach struggle|pigilan',
  pullPartner: 'pull|reach pull|hilahin',
  pushPartner: 'push|reach push|itulak',
  blockPath: 'walk|stepBack handsOnHips|harang',
  assist: 'pull|helpStand|alalay',
  confront: 'react|argue point|komprontasyon',
  releaseRecoil: 'react|leanBack stepBack|bitaw',
  heavyLift: 'lift|lift holdTwoHands|buhatin ang mabigat',
  heavyCarry: 'carry|carry|pasan',
  carryWalk: 'carry|carry|maglakad may dala',
  adjustGrip: 'grab|holdTwoHands|ayusin ang hawak',
  dragObject: 'pull|pull|kaladkarin',
  lowerLoad: 'putDown|putDown|ilapag',
  dropLoad: 'drop|release|bitawan',
  lockDoor: 'lock|reach push|ikandado ang pinto|slide',
  unlockDoor: 'open|reach pull|buksan kandado|slide',
  slideBolt: 'lock|reach push|trangka|slide',
  turnKey: 'lock|reach pressButton|susi|hinge',
  pullLever: 'pull|reach pull|pingga|hinge',
  switchLight: 'switch|reach pressButton|ilaw|switch',
  lightTorch: 'ignite|reach pressButton|sindihan sulo|fire',
  lightFire: 'ignite|reach pressButton|sindihan ang apoy|fire',
  pourLiquid: 'react|pour|ibuhos',
  ringBell: 'ring|holdOneHand|kampana|swing',
  inspectObject: 'react|think lookDown|suriin',
  angryConfrontation: 'react|angryTalk point|galit',
  panicRetreat: 'react|panic stepBack|taranta',
  plead: 'react|explain sigh|makiusap',
  accuse: 'react|point angryTalk|akusahan',
  defend: 'react|leanBack argue|depensa',
  suspicion: 'react|lookAround think|hinala',
  resolve: 'react|think nodYes|desisyon',
  hesitate: 'react|lookLeft shrug|alinlangan',
  realize: 'react|doubleTake surprise|napagtanto',
  relief: 'react|sigh nodYes|ginhawa',
  regret: 'react|lookDown sigh|pagsisisi',
  trip: 'fall|stumble fall|tisod',
  slipFall: 'fall|slip|dulas',
  forwardFall: 'fall|stumble fall|dapa',
  backFall: 'fall|leanBack fall|tumba',
  waterEntry: 'fall|fall struggleWater|mahulog sa tubig|splash',
  brace: 'react|leanBack crouch|salagin',
  impactKneel: 'react|stumble kneel|luhod',
  balance: 'react|stumble standUp|balanse',
  rise: 'react|getUp|bangon',
  surround: 'surround|run|palibutan ang kalaban',
  scatter: 'escape|sprint|maghiwa hiwalay',
  chase: 'run|run|habulin',
  gather: 'walk|walk|magtipon',
  waves: 'walk|walk|sunod sunod',
  makeWay: 'walk|stepBack|tumabi',
  groupAssist: 'react|helpStand|tumulong',
  groupPanic: 'react|panic stepBack|takot',
  groupConfront: 'react|argue point|sugurin',
  hullSplit: 'break||mabiyak barko|split',
  structuralDamage: 'break||pinsala|split',
  debris: 'break||kalat|debris',
  impact: 'crash||bangga|impact',
  splash: 'show||tilamsik|splash',
  sinking: 'show||lubog|sink',
  growingFire: 'ignite||apoy|fire',
  signalFlashes: 'signal||kislap|signal',
  shockwave: 'react|surprise leanBack|yanig',
};
const travel = new Set(['run', 'walk', 'sprint', 'walkDownstairs', 'stepBack', 'carry']);
const paired = new Set([
  'coatGrab',
  'collarGrab',
  'wristGrab',
  'restrain',
  'pullPartner',
  'pushPartner',
  'assist',
  'groupAssist',
]);
const props = new Set([
  'heavyLift',
  'heavyCarry',
  'carryWalk',
  'adjustGrip',
  'lowerLoad',
  'dropLoad',
  'pourLiquid',
  'ringBell',
  'dragObject',
]);
export const recipesV3 = Object.freeze(
  Object.fromEntries(
    Object.entries(definitions).map(([id, s]) => {
      const [verb, names, filipino, feature] = s.split('|');
      const stages = names ? names.split(' ') : [];
      const partner = paired.has(id),
        prop = props.has(id),
        move = stages.some((k) => travel.has(k));
      const duration = stages.includes('getUp') ? 2.1 : move ? 2.4 : stages.length > 1 ? 1.9 : 1.25;
      const use = partner
        ? 'Two actors within measured reach. Bind the hand to a local target and stage resistance.'
        : feature
          ? 'Bind a measured child joint. Inspect before, impact and final pose.'
          : prop
            ? 'Bind the real prop with measured grips and mass.'
            : move
              ? 'Measure a clear supported route before assigning the destination.'
              : 'Use for an intentional reaction with a visible stimulus.';
      return [id, { id, verb, filipino, stages, feature, partner, prop, move, duration, use }];
    }),
  ),
);

export function performRecipe(id, { actor, time = 0, duration, target, to, into, anchor, hand = 'R' }) {
  const r = recipesV3[id];
  if (!r || !Object.hasOwn(recipesV3, id)) throw Error('Unknown recipe');
  duration ??= r.duration;
  if (
    !actor ||
    !(duration > 0) ||
    !Number.isFinite(duration + time) ||
    time < 0 ||
    ((r.partner || r.prop) && !target) ||
    (r.move &&
      (!Array.isArray(to) ||
        (!Array.isArray(to[0]) ? to.length !== 3 : to.length !== 2 || to.some((p) => p.length !== 3)) ||
        !to.flat().every(Number.isFinite)))
  )
    throw Error('Check actor, target, route and duration for ' + id);
  if (id === 'pourLiquid' && !into) throw Error('Pour requires receiving vessel');
  if (r.stages.filter((k) => travel.has(k)).length > 1 && !Array.isArray(to[0]))
    throw Error('Direction changes require a waypoint');
  const span = duration / Math.max(1, r.stages.length);
  return r.stages.map((action, i) => ({
    actor,
    time: time + i * span,
    duration: span,
    action,
    ...(travel.has(action) ? { move: [...(Array.isArray(to[0]) ? to[i] : to)] } : {}),
    ...(r.prop || r.partner || (r.feature && target)
      ? { target, hand: ['lift', 'holdTwoHands', 'carry', 'putDown'].includes(action) ? 'both' : hand }
      : {}),
    ...(action === 'pour' ? { into } : {}),
    ...(action === 'reach' && anchor && !r.partner ? { anchor } : {}),
    ...(r.partner && action === 'reach' ? { hand } : {}),
  }));
}

export function groupCues(id, members, start = 0) {
  if (!members.length || new Set(members.map((m) => m.actor)).size !== members.length)
    throw Error('Unique cast required');
  return members
    .flatMap((m, i) => {
      const time = start + (m.delay ?? i * (id === 'waves' ? 0.42 : 0.14));
      return performRecipe(id, {
        ...m,
        time,
        duration: m.duration ?? recipesV3[id].duration * (1 + 0.07 * (i % 4)),
      }).map((e) => ({
        ...e,
        ...(m.lookAt ? { lookAt: m.lookAt } : {}),
        ...(m.emotion ? { emotion: m.emotion } : {}),
      }));
    })
    .sort((a, b) => a.time - b.time);
}

const smooth = (x) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};
const rest = new WeakMap();
// Bind independent joints, never overwrite a character or vehicle's simulation root.
export function driveFeature(
  recipe,
  node,
  time,
  { start = 0, duration = 1, amount = 1, count = 3, axis = 'x', side = 1 } = {},
) {
  if (
    !node?.isObject3D ||
    !['x', 'y', 'z'].includes(axis) ||
    !(duration > 0) ||
    !Number.isFinite(time + start + amount + duration + side) ||
    !Number.isInteger(count) ||
    count < 1
  )
    throw Error('Invalid feature track');
  if (!rest.has(node))
    rest.set(node, {
      p: node.position.clone(),
      s: node.scale.clone(),
      q: node.quaternion.clone(),
      visible: node.visible,
    });
  const { p, s, q, visible } = rest.get(node);
  node.position.copy(p);
  node.scale.copy(s);
  node.quaternion.copy(q);
  node.visible = visible;
  const t = Math.min(1, Math.max(0, (time - start) / duration)),
    u = smooth(t),
    k = amount * side;
  switch (recipesV3[recipe]?.feature) {
    case 'slide':
      node.position[axis] += k * u;
      break;
    case 'hinge':
      node.rotation[axis] += k * u;
      break;
    case 'switch':
      node.visible = t >= 0.5 ? !visible : visible;
      break;
    case 'signal':
      node.visible = t > 0 && t < 1 && (t * count) % 1 < 0.45;
      break;
    case 'fire':
      node.visible = t > 0;
      node.scale.y *= u * amount * (1 + 0.06 * Math.sin(time * 13));
      break;
    case 'swing':
      node.rotation.z += k * Math.sin(6 * Math.PI * t) * Math.sin(Math.PI * t);
      break;
    case 'sink':
      node.position.y -= amount * u;
      node.rotation.z += 0.33 * u;
      break;
    case 'split':
      node.position[axis] += k * u;
      node.rotation.z += 0.4 * side * u;
      break;
    case 'impact':
      node.position[axis] += k * Math.sin(5 * Math.PI * t) * (1 - t);
      break;
    case 'splash':
    case 'debris':
      node.visible = t > 0 && (recipe === 'debris' || t < 1);
      node.position.y += amount * 4 * t * (1 - t);
      node.position[axis] += k * t;
      node.rotation.z += side * 4 * t;
      break;
    default:
      throw Error('Recipe needs actor cues, not a joint');
  }
  node.updateMatrixWorld(true);
}

// Expand reviewed compound beats into real cues and a matching evidence plan.
// Route, times and contact anchors are authored inputs, never guessed from text.
export function carrySequence({
  id,
  actor,
  target,
  to,
  landing,
  time,
  lift = 1.8,
  travel = 2.4,
  lower = 1.3,
  sourcePhrase,
}) {
  if (!Array.isArray(landing) || landing.length !== 3 || !landing.every(Number.isFinite))
    throw Error('Measure landing beside the destination');
  if (
    !sourcePhrase?.trim() ||
    !id ||
    !Number.isFinite(time + lift + travel + lower) ||
    lift < 1.3 ||
    travel < 0.6 ||
    lower < 0.65
  )
    throw RangeError('Allow enough time for lift, travel and release');
  const start = time + lift,
    end = start + travel;
  const common = { actorId: actor, targetId: target, sourcePhrase, hand: 'both' };
  const actions = [
    { ...common, actionId: id + 'Lift', verb: 'lift', startTime: time, endTime: start },
    {
      ...common,
      actionId: id + 'Carry',
      verb: 'carry',
      startTime: start,
      endTime: end,
      dependencies: [id + 'Lift'],
    },
    {
      ...common,
      actionId: id + 'Lower',
      verb: 'putDown',
      startTime: end - 0.1,
      endTime: end + lower,
      dependencies: [id + 'Carry'],
    },
  ];
  return {
    actions,
    required: actions.map((a) => a.actionId),
    sequence: [
      ...performRecipe('heavyLift', { actor, target, time, duration: lift }),
      ...performRecipe('heavyCarry', { actor, target, time: start, duration: travel, to }),
      { actor: target, time: start, move: [...landing], duration: travel },
      ...performRecipe('lowerLoad', { actor, target, time: end, duration: lower }),
    ],
  };
}
