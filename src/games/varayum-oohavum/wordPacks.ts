import type { DrawingStroke, VarayumWordPack, WordPrompt } from './types';

export const WORD_PACKS: Record<VarayumWordPack, WordPrompt[]> = {
  nostalgia: [
    { word: 'Pazham Pori', hint: 'പഴംപൊരി • Golden tea-shop snack' },
    { word: 'Auto Rickshaw', hint: 'ഓട്ടോറിക്ഷ • Yellow-and-black ride' },
    { word: 'Coconut Tree', hint: 'തെങ്ങ് • Kerala skyline icon' },
    { word: 'Paper Boat', hint: 'കടലാസ് തോണി • Rainy day puddle toy' },
    { word: 'Chaya Glass', hint: 'ചായ ഗ്ലാസ് • Hot yard-pulled tea' },
    { word: 'Houseboat', hint: 'ഹൗസ്ബോട്ട് • Alappuzha backwater cruise' },
    { word: 'Umbrella', hint: 'കുട • Monsoon essential' },
    { word: 'Kathakali', hint: 'കഥകളി • Painted green crown dance' },
    { word: 'Sadya', hint: 'സദ്യ • Feast on a banana leaf' },
    { word: 'Pookkalam', hint: 'പൂക്കളം • Onam flower carpet' },
    { word: 'Cycle Bell', hint: 'സൈക്കിൾ • School commute ride' },
    { word: 'Maveli', hint: 'മാവേലി • King with umbrella & crown' },
    { word: 'Kallan', hint: 'കള്ളൻ • Sneaky chit thief' },
    { word: 'Puttu', hint: 'പുട്ട് • Steamed rice cylinder' },
    { word: 'Chenda', hint: 'ചെണ്ട • Temple festival drum' },
  ],
  movies: [
    { word: 'Drishyam', hint: 'ദൃശ്യം • Georgekutty classic thriller' },
    { word: 'Manichithrathazhu', hint: 'മണിച്ചിത്രത്താഴ് • Ganga & Nagavalli' },
    { word: 'Minnal Murali', hint: 'മിന്നൽ മുരളി • Lightning superhero' },
    { word: 'Premam', hint: 'പ്രേമം • Black shirt & mundu' },
    { word: 'Kumbalangi Nights', hint: 'കുമ്പളങ്ങി നൈറ്റ്സ് • Backwater brothers' },
    { word: 'Kilukkam', hint: 'കിലുക്കം • Ooty hill station laughs' },
    { word: 'Spadikam', hint: 'സ്ഫടികം • Ray-Ban & mundu twist' },
    { word: 'Dashamoolam Damu', hint: 'ദശമൂലം ദാമു • Iconic comedy goon' },
    { word: 'Punjabi House', hint: 'പഞ്ചാബി ഹൗസ് • Ramanan & boat' },
    { word: 'Aavesham', hint: 'ആവേശം • Ranga anna!' },
    { word: 'CID Moosa', hint: 'സി.ഐ.ഡി മൂസ • Detective & Arjun dog' },
    { word: 'Chotta Mumbai', hint: 'ഛോട്ടാ മുംബൈ • Vasco da Gama' },
  ],
  mixed: [
    { word: 'Mango', hint: 'മാങ്ങ • Summer fruit' },
    { word: 'Elephant', hint: 'ആന • Tusker with nettipattam' },
    { word: 'Cricket Bat', hint: 'ക്രിക്കറ്റ് • Street game willow' },
    { word: 'Rainbow', hint: 'മഴവില്ല് • Seven colors after rain' },
    { word: 'Bus Stop', hint: 'ബസ് സ്റ്റോപ്പ് • Waiting for KSRTC' },
    { word: 'Kite', hint: 'പട്ടം • Flying in sea breeze' },
    { word: 'Pencil', hint: 'പെൻസിൽ • Exam hall tool' },
    { word: 'Fish Curry', hint: 'മീൻ കറി • Clay pot special' },
    { word: 'Sun', hint: 'സൂര്യൻ • Bright morning sky' },
    { word: 'Moon', hint: 'ചന്ദ്രൻ • Night sky crescent' },
    { word: 'Tea Kettle', hint: 'ചായക്കട • Steaming spout' },
    { word: 'Train', hint: 'തീവണ്ടി • Window seat view' },
  ],
};

export function sampleThreeWords(pack: VarayumWordPack): WordPrompt[] {
  const list = [...WORD_PACKS[pack]];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, 3);
}

/**
 * Simple doodle strokes for Practice Bots so solo testing shows live drawings.
 */
export function getBotDoodleStrokes(word: string): DrawingStroke[] {
  const lower = word.toLowerCase();
  if (lower.includes('sun') || lower.includes('pookkalam')) {
    return [
      {
        color: '#E5A93B',
        width: 6,
        points: [
          { x: 0.5, y: 0.3 }, { x: 0.65, y: 0.38 }, { x: 0.68, y: 0.55 },
          { x: 0.55, y: 0.68 }, { x: 0.4, y: 0.65 }, { x: 0.34, y: 0.48 },
          { x: 0.42, y: 0.32 }, { x: 0.5, y: 0.3 },
        ],
      },
      { color: '#D95D39', width: 5, points: [{ x: 0.5, y: 0.14 }, { x: 0.5, y: 0.24 }] },
      { color: '#D95D39', width: 5, points: [{ x: 0.5, y: 0.74 }, { x: 0.5, y: 0.85 }] },
      { color: '#D95D39', width: 5, points: [{ x: 0.2, y: 0.5 }, { x: 0.29, y: 0.5 }] },
      { color: '#D95D39', width: 5, points: [{ x: 0.73, y: 0.5 }, { x: 0.84, y: 0.5 }] },
    ];
  }

  if (lower.includes('boat') || lower.includes('houseboat')) {
    return [
      {
        color: '#1D4E89',
        width: 5,
        points: [
          { x: 0.2, y: 0.6 }, { x: 0.8, y: 0.6 }, { x: 0.68, y: 0.76 },
          { x: 0.32, y: 0.76 }, { x: 0.2, y: 0.6 },
        ],
      },
      {
        color: '#D95D39',
        width: 5,
        points: [{ x: 0.5, y: 0.6 }, { x: 0.5, y: 0.26 }, { x: 0.72, y: 0.52 }, { x: 0.5, y: 0.52 }],
      },
      {
        color: '#1D4E89',
        width: 4,
        points: [{ x: 0.15, y: 0.82 }, { x: 0.35, y: 0.86 }, { x: 0.55, y: 0.82 }, { x: 0.75, y: 0.86 }, { x: 0.88, y: 0.82 }],
      },
    ];
  }

  // Generic tea cup / mango / umbrella sketch
  return [
    {
      color: '#1E2433',
      width: 5,
      points: [
        { x: 0.32, y: 0.38 }, { x: 0.68, y: 0.38 }, { x: 0.64, y: 0.74 },
        { x: 0.36, y: 0.74 }, { x: 0.32, y: 0.38 },
      ],
    },
    {
      color: '#2E6F40',
      width: 5,
      points: [{ x: 0.68, y: 0.45 }, { x: 0.78, y: 0.48 }, { x: 0.78, y: 0.62 }, { x: 0.66, y: 0.65 }],
    },
    {
      color: '#D95D39',
      width: 4,
      points: [{ x: 0.42, y: 0.3 }, { x: 0.46, y: 0.22 }, { x: 0.42, y: 0.16 }],
    },
    {
      color: '#D95D39',
      width: 4,
      points: [{ x: 0.56, y: 0.3 }, { x: 0.6, y: 0.22 }, { x: 0.56, y: 0.16 }],
    },
  ];
}
