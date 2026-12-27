export const environment = {
  world: 'openSea',
  lighting: 'midday',
  props: [
    { id: 'boat', type: 'sailingShip', scale: 0.55, physical: { base: [0, 0, 0] }, at: [0, 0, 0] },
    {
      id: 'buoy',
      type: 'tideStation',
      place: { relation: 'attached', target: 'boat', anchor: 'deckCenter', offset: [0, 0, 2.4] },
    },
    { id: 'shore', type: 'tidalSpit', physical: { surfaceRole: 'coast', base: [0, 0, 0] }, at: [-1, 0, -9] },
  ],
};
