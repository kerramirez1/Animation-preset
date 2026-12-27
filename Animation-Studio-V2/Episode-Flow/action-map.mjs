// Replace both the approved list and the measured beats for a new story.
export const actionMap = {
  version: 3,
  required: ['bringBell', 'ringBell'],
  actions: [
    {
      actionId: 'bringBell',
      actorId: 'nico',
      verb: 'carry',
      targetId: 'bell',
      sourcePhrase: 'Dinala ni Nico ang kampana',
      startTime: 0.4,
      endTime: 3,
      persistUntil: 4,
    },
    {
      actionId: 'ringBell',
      actorId: 'nico',
      verb: 'ring',
      targetId: 'bell',
      sourcePhrase: 'Pinatunog ang kampana',
      startTime: 4.32,
      endTime: 6.5,
      dependencies: ['bringBell'],
    },
  ],
  stillness: [],
  contexts: [],
};
