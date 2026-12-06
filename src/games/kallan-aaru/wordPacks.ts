import type { ImposterPackId, SecretWordEntry } from './types';

export const IMPOSTER_PACKS: Record<ImposterPackId, SecretWordEntry[]> = {
  spots: [
    {
      word: 'Chayakkada',
      malayalam: 'ചായക്കട',
      category: 'Kerala Spots & Food',
      safeClues: ['Samovar', 'Morning bench', 'Pazham pori'],
      imposterClues: ['Local hangout', 'Evening snack', 'Busy corner'],
    },
    {
      word: 'Alappuzha Houseboat',
      malayalam: 'ആലപ്പുഴ ഹൗസ്ബോട്ട്',
      category: 'Kerala Spots & Food',
      safeClues: ['Backwaters', 'Karimeen lunch', 'Wooden deck'],
      imposterClues: ['Tourist spot', 'Water view', 'Weekend trip'],
    },
    {
      word: 'Fort Kochi',
      malayalam: 'ഫോർട്ട് കൊച്ചി',
      category: 'Kerala Spots & Food',
      safeClues: ['Fishing nets', 'Cafes', 'Ferry ride'],
      imposterClues: ['Sea breeze', 'Old streets', 'Sunday walk'],
    },
    {
      word: 'Munnar',
      malayalam: 'മൂന്നാർ',
      category: 'Kerala Spots & Food',
      safeClues: ['Tea hills', 'Foggy sweater', 'Hairpin bends'],
      imposterClues: ['Cool weather', 'Road trip', 'Green view'],
    },
    {
      word: 'Onam Sadya',
      malayalam: 'ഓണം സദ്യ',
      category: 'Kerala Spots & Food',
      safeClues: ['Banana leaf', 'Payasam', 'Pappadam'],
      imposterClues: ['Festive meal', 'Full plate', 'Family gathering'],
    },
    {
      word: 'Puttu Kadala',
      malayalam: 'പുട്ടും കടലയും',
      category: 'Kerala Spots & Food',
      safeClues: ['Bamboo cylinder', 'Steamed breakfast', 'Grated coconut'],
      imposterClues: ['Hot breakfast', 'Classic combo', 'Morning dish'],
    },
    {
      word: 'Malabar Biryani',
      malayalam: 'മലബാർ ബിരിയാണി',
      category: 'Kerala Spots & Food',
      safeClues: ['Kaima rice', 'Dum pot', 'Fried cashews'],
      imposterClues: ['Aromatic plate', 'Sunday lunch', 'Celebration food'],
    },
    {
      word: 'Varkala Cliff',
      malayalam: 'വർക്കല ക്ലിഫ്',
      category: 'Kerala Spots & Food',
      safeClues: ['Red rocks', 'Sunset waves', 'Beach steps'],
      imposterClues: ['Coastline', 'Sunset spot', 'Travel reel'],
    },
  ],
  movies: [
    {
      word: 'Drishyam',
      malayalam: 'ദൃശ്യം',
      category: 'Movies & Celebrities',
      safeClues: ['August 2', 'Cable TV', 'Georgekutty'],
      imposterClues: ['Suspense plot', 'Family secret', 'Big hit'],
    },
    {
      word: 'Minnal Murali',
      malayalam: 'മിന്നൽ മുരളി',
      category: 'Movies & Celebrities',
      safeClues: ['Lightning bolt', 'Tailor shop', 'Kurukkanmoola'],
      imposterClues: ['Superpower', 'Village hero', 'Action scene'],
    },
    {
      word: 'Manichithrathazhu',
      malayalam: 'മണിച്ചിത്രത്താഴ്',
      category: 'Movies & Celebrities',
      safeClues: ['Nagavalli', 'Anklet sound', 'Locked room'],
      imposterClues: ['Old mansion', 'Classic song', 'Mystery'],
    },
    {
      word: 'Aavesham',
      malayalam: 'ആവേശം',
      category: 'Movies & Celebrities',
      safeClues: ['Ranga anna', 'White shirt', 'Hostel boys'],
      imposterClues: ['Loud energy', 'College gang', 'Mass entry'],
    },
    {
      word: 'Premam',
      malayalam: 'പ്രേമം',
      category: 'Movies & Celebrities',
      safeClues: ['Black shirt', 'Red velvet', 'Aluva river'],
      imposterClues: ['College days', 'Nostalgia', 'Three chapters'],
    },
    {
      word: 'CID Moosa',
      malayalam: 'സി.ഐ.ഡി മൂസ',
      category: 'Movies & Celebrities',
      safeClues: ['Police dog', 'Green car', 'Detective'],
      imposterClues: ['Slapstick comedy', 'Chase scene', 'Clumsy hero'],
    },
    {
      word: 'Mohanlal',
      malayalam: 'മോഹൻലാൽ',
      category: 'Movies & Celebrities',
      safeClues: ['Lalettan', 'Tilted shoulder', 'Complete actor'],
      imposterClues: ['Superstar', 'Iconic dialogue', 'Legend'],
    },
    {
      word: 'Mammootty',
      malayalam: 'മമ്മൂട്ടി',
      category: 'Movies & Celebrities',
      safeClues: ['Mammookka', 'Bilal style', 'Deep voice'],
      imposterClues: ['Veteran star', 'Classy suit', 'Mass walk'],
    },
  ],
  objects: [
    {
      word: 'Ceiling Fan',
      malayalam: 'സീലിംഗ് ഫാൻ',
      category: 'Everyday Objects',
      safeClues: ['Three blades', 'Summer lifesaver', 'Speed regulator'],
      imposterClues: ['Overhead', 'Daily use', 'Switchboard'],
    },
    {
      word: 'Pressure Cooker',
      malayalam: 'പ്രഷർ കുക്കർ',
      category: 'Everyday Objects',
      safeClues: ['Three whistles', 'Rubber gasket', 'Kitchen steam'],
      imposterClues: ['Steel vessel', 'Cooking fast', 'Hot handle'],
    },
    {
      word: 'KSRTC Bus',
      malayalam: 'കെ.എസ്.ആർ.ടി.സി',
      category: 'Everyday Objects',
      safeClues: ['Red & yellow', 'Fast passenger', 'Conductor bell'],
      imposterClues: ['Highway ride', 'Window seat', 'Ticket'],
    },
    {
      word: 'Umbrella',
      malayalam: 'കുട',
      category: 'Everyday Objects',
      safeClues: ['Popy fold', 'Monsoon wind', 'Three-fold'],
      imposterClues: ['Rainy day', 'School bag', 'Handle'],
    },
    {
      word: 'Mosquito Bat',
      malayalam: 'കൊതുകു ബാറ്റ്',
      category: 'Everyday Objects',
      safeClues: ['Blue spark', 'Evening buzz', 'Rechargeable racket'],
      imposterClues: ['Bedroom', 'Night gadget', 'Zap sound'],
    },
    {
      word: 'Steel Tiffin Box',
      malayalam: 'ചോറ്റുപാത്രം',
      category: 'Everyday Objects',
      safeClues: ['Three tiers', 'School lunch', 'Side clip'],
      imposterClues: ['Lunch break', 'Bag smell', 'Metal'],
    },
    {
      word: 'Coconut Scraper',
      malayalam: 'ചിരവ',
      category: 'Everyday Objects',
      safeClues: ['Sharp wheel', 'Morning grating', 'Wooden seat'],
      imposterClues: ['Kitchen corner', 'Traditional tool', 'Curry prep'],
    },
  ],
};

export function pickSecretWord(packId: ImposterPackId, usedWords: string[]): SecretWordEntry {
  const pool = IMPOSTER_PACKS[packId];
  const unused = pool.filter((e) => !usedWords.includes(e.word));
  const candidates = unused.length > 0 ? unused : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
