// The week, in the keeper's own hand.
'use strict';
const STORY = [
  { day: 'Monday', sky: 'Clear, light airs', log: ["Took over the watch from Pruett, who kept this lamp thirty-one years and went ashore without looking back.", "They left me the chart, half a ham and one piece of advice: the rocks don't move, so watch the ships."],
    how: 'Point the lamp at a ship. Click the ship and it turns onto a safe course for the harbour. If you don\'t, it goes straight on.' },
  { day: 'Tuesday', sky: 'Clear, herring running', log: ["The board has written. They mean to put an electric lamp on this rock, one that needs no keeper.", "I read the letter twice and used it to light the stove."],
    how: 'Hold the right mouse button, the space bar or the Narrow button to narrow the beam. It reaches much further but burns oil. Light a far ship with it, then click. The ring round your lamp is the oil you have left.' },
  { day: 'Wednesday', sky: 'Fog', log: ["Fog came in about four and sat down on the water. Light goes into it and doesn't come out.", "Pruett has scratched a note on the lens housing: turn it in tight and burn through."],
    how: 'A wide beam dies in fog. A narrow one gets through.' },
  { day: 'Thursday', sky: 'Fair, excursion season', log: ["The excursion steamers have started. They go half as fast again as anything else and turn like a wardrobe.", "Ninety people on deck, most of them singing."],
    how: 'Steamers are fast and slow to turn. Find them early.' },
  { day: 'Friday', sky: 'No moon', log: ["Someone is showing lamps out on the rocks. A captain in the dark will make for any light on offer, and these are standing where no light should be.", "They want what washes up. They don't care for being looked at."],
    how: 'False lights burn green and draw ships in. Keep your beam on one for a second to drive it off.' },
  { day: 'Saturday', sky: 'Gale, glass falling', log: ["The glass has dropped all day and the gulls have gone inland, which tells you what gulls know.", "When the lightning comes, every captain gets a look at the rocks. So do I."],
    how: 'The wind pushes ships sideways, so a safe course may not stay safe. Go back and check.' },
  { day: 'Sunday', sky: 'Fog, wind, failing lamp', log: ["The last night. The mechanism is worn and the lamp drops out for a second or two when it pleases.", "The tender Constance is due before dawn with the electric lamp and the four people who will fit it. I suppose nobody could blame me if I didn't see them."],
    how: 'Everything at once. The Constance comes last.' }
];
const ENDINGS = {
  home: ["The Constance tied up before it was light. Her engineer climbed all the stairs, looked at the lamp, and asked how I had known where to point it.", "I showed her the chart, with every course of the week inked on it. She asked if it could stay in the new lamp house. I said that was where it lived."],
  lost: ["The Constance never came in. The new lamp is on the bottom, with the four who were bringing it.", "The board will send another. Until then the light is mine, and I'll keep it, knowing what I know about last night."]
};
