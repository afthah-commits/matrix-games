import type { HangmanCategory } from './types';

export interface HangmanPrompt {
  word: string;
  hint: string;
  category: Exclude<HangmanCategory, 'mixed'>;
}

export const HANGMAN_PROMPTS: HangmanPrompt[] = [
  // Malayalam Cinema
  { word: 'DRISHYAM', hint: 'Georgekutty and a family secret', category: 'cinema' },
  { word: 'MANICHITRATHAZHU', hint: 'Classic haunted tharavadu thriller', category: 'cinema' },
  { word: 'PREMAM', hint: 'Three chapters of love and black shirt', category: 'cinema' },
  { word: 'KUMBHALANGI NIGHTS', hint: 'Four brothers in an island home', category: 'cinema' },
  { word: 'SPADIKAM', hint: 'Aadu Thoma and his Ray-Ban glasses', category: 'cinema' },
  { word: 'CID MOOSA', hint: 'Dileep as a clumsy detective', category: 'cinema' },
  { word: 'BANGALORE DAYS', hint: 'Three cousins chasing dreams', category: 'cinema' },
  { word: 'MINNAL MURALI', hint: 'Kurukkanmoola superhero struck by lightning', category: 'cinema' },
  { word: 'MANJUMMEL BOYS', hint: 'Guna Caves friendship rescue', category: 'cinema' },
  { word: 'AAVESHAM', hint: 'Ranga Annan in Bengaluru', category: 'cinema' },

  // Kerala & Geography
  { word: 'ALLEPPEY BACKWATERS', hint: 'Houseboats cruising emerald canals', category: 'kerala' },
  { word: 'ATHIRAPPILLY FALLS', hint: 'Niagara of South India', category: 'kerala' },
  { word: 'MUNNAR TEA GARDENS', hint: 'Misty green hills of Idukki', category: 'kerala' },
  { word: 'THRISSUR POORAM', hint: 'Grand festival of caparisoned elephants', category: 'kerala' },
  { word: 'VEMBANAD LAKE', hint: 'Longest lake in India', category: 'kerala' },
  { word: 'BEKAL FORT', hint: 'Keyhole seaside fort in Kasaragod', category: 'kerala' },
  { word: 'PERIYAR TIGER RESERVE', hint: 'Famous wildlife sanctuary in Thekkady', category: 'kerala' },
  { word: 'KOVALAM LIGHTHOUSE', hint: 'Red-and-white tower by crescent beaches', category: 'kerala' },
  { word: 'WAYANAD', hint: 'Spice-scented northern hill district', category: 'kerala' },
  { word: 'FORT KOCHI', hint: 'Historic harbor with Chinese fishing nets', category: 'kerala' },

  // Sports & Football
  { word: 'KERALA BLASTERS', hint: 'Yellow Army at Kaloor Stadium', category: 'sports' },
  { word: 'SANTHOSH TROPHY', hint: 'Prestigious Indian state football cup', category: 'sports' },
  { word: 'VALLAM KALI', hint: 'Chundan snake boat race', category: 'sports' },
  { word: 'KALARIPAYATTU', hint: 'Ancient martial art born in Kerala', category: 'sports' },
  { word: 'PENALTY SHOOTOUT', hint: 'Dramatic tie-breaker from twelve yards', category: 'sports' },
  { word: 'BICYCLE KICK', hint: 'Acrobatic overhead goal strike', category: 'sports' },
  { word: 'GRANDMASTER', hint: 'Highest chess title earned on 64 squares', category: 'sports' },
  { word: 'CARROM QUEEN', hint: 'Red center coin needing a cover', category: 'sports' },
  { word: 'GOLDEN BOOT', hint: 'Award for top tournament goalscorer', category: 'sports' },
  { word: 'WORLD CUP', hint: 'Quadrennial global football crown', category: 'sports' },
];
