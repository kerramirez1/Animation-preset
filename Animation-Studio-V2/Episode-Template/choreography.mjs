export const characters = [
  {
    id: 'nico',
    at: [-0.61, 0, -1.68],
    costume: 'student',
    accessories: ['backpack'],
    emotion: 'curious',
  },
];
export const actions = [
  { time: 0, action: 'pickUp', target: 'fruit', approach: true, duration: 4 },
  { time: 4, action: 'holdOneHand', target: 'fruit', emotion: 'genuineSmile', duration: 1.5 },
  { time: 5.5, action: 'walk', move: [0.18, 0, 1.14], navigate: true, duration: 3 },
  { time: 8.5, action: 'idle', emotion: 'excited' },
];
