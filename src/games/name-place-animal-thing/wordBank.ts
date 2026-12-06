import type { NpatAnswers, NpatCategoryKey, ScriptMode } from './types';

export const ENGLISH_LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L',
  'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'V', 'W',
] as const;

export const MALAYALAM_LETTERS = [
  'ക', 'ച', 'ട', 'ത', 'പ', 'മ', 'ര', 'വ', 'അ', 'ആ', 'ന', 'ല', 'ശ', 'സ', 'ജ', 'ബ',
] as const;

export const NPAT_CATEGORIES: Array<{
  key: NpatCategoryKey;
  label: string;
  malayalamLabel: string;
  placeholderEn: string;
  placeholderMl: string;
  emoji: string;
}> = [
  {
    key: 'name',
    label: 'Name',
    malayalamLabel: 'പേര്',
    placeholderEn: 'e.g. Karthik, Ammu...',
    placeholderMl: 'ഉദാ: കമൽ, അമ്മു...',
    emoji: '🧑',
  },
  {
    key: 'place',
    label: 'Place',
    malayalamLabel: 'സ്ഥലം',
    placeholderEn: 'e.g. Kochi, Thrissur...',
    placeholderMl: 'ഉദാ: കൊച്ചി, തൃശ്ശൂർ...',
    emoji: '📍',
  },
  {
    key: 'animal',
    label: 'Animal',
    malayalamLabel: 'മൃഗം',
    placeholderEn: 'e.g. Elephant, Tiger...',
    placeholderMl: 'ഉദാ: ആന, കടുവ...',
    emoji: '🐘',
  },
  {
    key: 'thing',
    label: 'Fruit / Thing',
    malayalamLabel: 'പഴം / സാധനം',
    placeholderEn: 'e.g. Chaya, Banana...',
    placeholderMl: 'ഉദാ: കപ്പ, ചായ...',
    emoji: '🍌',
  },
];

const BOT_WORDS_EN: Record<string, Record<NpatCategoryKey, string[]>> = {
  A: { name: ['Appu', 'Ammu', 'Arjun'], place: ['Alappuzha', 'Agra', 'Athens'], animal: ['Ant', 'Alligator', 'Ape'], thing: ['Apple', 'Avial', 'Anchor'] },
  B: { name: ['Balan', 'Binu', 'Babu'], place: ['Bengaluru', 'Bekal', 'Berlin'], animal: ['Bear', 'Buffalo', 'Bat'], thing: ['Banana', 'Bucket', 'Book'] },
  C: { name: ['Chacko', 'Chitra', 'Charles'], place: ['Calicut', 'Chennai', 'Cairo'], animal: ['Cat', 'Camel', 'Crow'], thing: ['Chaya', 'Coconut', 'Chair'] },
  D: { name: ['Deepak', 'Divya', 'Dev'], place: ['Delhi', 'Dubai', 'Doha'], animal: ['Deer', 'Dolphin', 'Duck'], thing: ['Drum', 'Dosa', 'Desk'] },
  E: { name: ['Elias', 'Elsa', 'Esha'], place: ['Ernakulam', 'Egypt', 'Edappally'], animal: ['Elephant', 'Eagle', 'Eel'], thing: ['Eraser', 'Egg', 'Envelope'] },
  F: { name: ['Faisal', 'Fathima', 'Farhan'], place: ['France', 'Fort Kochi', 'Fiji'], animal: ['Fox', 'Frog', 'Flamingo'], thing: ['Fan', 'Fig', 'Fork'] },
  G: { name: ['Gopan', 'Geetha', 'Gokul'], place: ['Guruvayur', 'Goa', 'Greece'], animal: ['Goat', 'Giraffe', 'Goose'], thing: ['Glass', 'Guava', 'Guitar'] },
  H: { name: ['Harish', 'Hema', 'Hari'], place: ['Hyderabad', 'Haripad', 'Hampi'], animal: ['Horse', 'Hawk', 'Hippo'], thing: ['Hat', 'Hammer', 'Honey'] },
  I: { name: ['Indu', 'Ibrahim', 'Isha'], place: ['Idukki', 'India', 'Italy'], animal: ['Iguana', 'Impala', 'Ibis'], thing: ['Idli', 'Ink', 'Iron'] },
  J: { name: ['Jayan', 'Jincy', 'Jose'], place: ['Jaipur', 'Japan', 'Jodhpur'], animal: ['Jaguar', 'Jackal', 'Jellyfish'], thing: ['Jackfruit', 'Jug', 'Jacket'] },
  K: { name: ['Karthik', 'Kichu', 'Kavya'], place: ['Kochi', 'Kannur', 'Kottayam'], animal: ['Kangaroo', 'Kingfisher', 'Koala'], thing: ['Kappa', 'Kettle', 'Kite'] },
  L: { name: ['Lakshmi', 'Lalu', 'Lijo'], place: ['London', 'Lakshadweep', 'Lucknow'], animal: ['Lion', 'Leopard', 'Llama'], thing: ['Lemon', 'Lamp', 'Ladder'] },
  M: { name: ['Meera', 'Manu', 'Mohan'], place: ['Munnar', 'Malappuram', 'Mumbai'], animal: ['Monkey', 'Mongoose', 'Moth'], thing: ['Mango', 'Mat', 'Mirror'] },
  N: { name: ['Nithin', 'Nisha', 'Nandu'], place: ['Nilambur', 'Nepal', 'Nagpur'], animal: ['Nightingale', 'Newt', 'Narwhal'], thing: ['Notebook', 'Nail', 'Net'] },
  O: { name: ['Omana', 'Omkar', 'Oliver'], place: ['Ooty', 'Oman', 'Oslo'], animal: ['Owl', 'Otter', 'Ostrich'], thing: ['Orange', 'Onion', 'Oar'] },
  P: { name: ['Pranav', 'Priya', 'Parvathy'], place: ['Palakkad', 'Pune', 'Paris'], animal: ['Peacock', 'Panther', 'Parrot'], thing: ['Puttu', 'Pencil', 'Pineapple'] },
  R: { name: ['Rahul', 'Reshma', 'Ramesh'], place: ['Ranni', 'Rome', 'Ranchi'], animal: ['Rabbit', 'Rhino', 'Robin'], thing: ['Ruler', 'Rice', 'Radio'] },
  S: { name: ['Sura', 'Sneha', 'Surya'], place: ['Shornur', 'Salem', 'Sydney'], animal: ['Snake', 'Swan', 'Squirrel'], thing: ['Scale', 'Spoon', 'Sambar'] },
  T: { name: ['Thampi', 'Tessa', 'Tarun'], place: ['Thrissur', 'Trivandrum', 'Tokyo'], animal: ['Tiger', 'Turtle', 'Toucan'], thing: ['Tamarind', 'Table', 'Teapot'] },
  U: { name: ['Unni', 'Usha', 'Uday'], place: ['Udupi', 'Uganda', 'Udaipur'], animal: ['Urchin', 'Urial', 'Umbrellabird'], thing: ['Umbrella', 'Urn', 'Ukulele'] },
  V: { name: ['Vijay', 'Veena', 'Vishnu'], place: ['Varkala', 'Vyttila', 'Venice'], animal: ['Vulture', 'Viper', 'Vole'], thing: ['Vada', 'Vase', 'Violin'] },
  W: { name: ['Wasim', 'Wafa', 'Walter'], place: ['Wayanad', 'Warsaw', 'Wales'], animal: ['Whale', 'Wolf', 'Wombat'], thing: ['Watch', 'Watermelon', 'Whistle'] },
};

const BOT_WORDS_ML: Record<string, Record<NpatCategoryKey, string[]>> = {
  'ക': { name: ['കമൽ', 'കാർത്തിക്', 'കാവ്യ'], place: ['കൊച്ചി', 'കണ്ണൂർ', 'കോട്ടയം'], animal: ['കുരങ്ങൻ', 'കടുവ', 'കാക്ക'], thing: ['കപ്പ', 'കസേര', 'കുട'] },
  'ച': { name: ['ചാക്കോ', 'ചിത്ര', 'ചന്തു'], place: ['ചാലക്കുടി', 'ചെന്നൈ', 'ചങ്ങനാശ്ശേരി'], animal: ['ചെന്നായ', 'ചിലന്തി', 'ചീവീട്'], thing: ['ചായ', 'ചക്ക', 'ചട്ടി'] },
  'ട': { name: ['ടോമി', 'ടിന്റു', 'ടീന'], place: ['ടോക്കിയോ', 'ടാറ്റാനഗർ'], animal: ['ടർക്കി', 'ടൈഗർ'], thing: ['ടേബിൾ', 'ടോർച്ച്', 'ടയർ'] },
  'ത': { name: ['തമ്പി', 'തേജസ്', 'താര'], place: ['തൃശ്ശൂർ', 'തിരുവനന്തപുരം', 'തഞ്ചാവൂർ'], animal: ['തത്ത', 'തവള', 'താറാവ്'], thing: ['തേങ്ങ', 'തൂവാല', 'താക്കോൽ'] },
  'പ': { name: ['പ്രണവ്', 'പ്രിയ', 'പാർവതി'], place: ['പാലക്കാട്', 'പത്തനംതിട്ട', 'പാരീസ്'], animal: ['പൂച്ച', 'പുലി', 'പരുന്ത്'], thing: ['പുട്ട്', 'പഴം', 'പെൻസിൽ'] },
  'മ': { name: ['മീര', 'മനു', 'മോഹൻ'], place: ['മൂന്നാർ', 'മലപ്പുറം', 'മുംബൈ'], animal: ['മുയൽ', 'മയിൽ', 'മീൻ'], thing: ['മാങ്ങ', 'മേശ', 'മുളക്'] },
  'ര': { name: ['രാഹുൽ', 'രേഷ്മ', 'രമേശ്'], place: ['റാന്നി', 'രാജസ്ഥാൻ', 'റോം'], animal: ['രാജവെമ്പാല', 'രോഹി'], thing: ['റബ്ബർ', 'രസം', 'റേഡിയോ'] },
  'വ': { name: ['വിജയ്', 'വീണ', 'വിഷ്ണു'], place: ['വർക്കല', 'വയനാട്', 'വൈറ്റില'], animal: ['വവ്വാൽ', 'വണ്ട്', 'വരയാട്'], thing: ['വട', 'വിളക്ക്', 'വാഴപ്പഴം'] },
  'അ': { name: ['അപ്പു', 'അമ്മു', 'അർജുൻ'], place: ['അങ്കമാലി', 'അമേരിക്ക', 'അമ്പലപ്പുഴ'], animal: ['അണ്ണാൻ', 'അരയന്നം', 'അട്ട'], thing: ['അപ്പം', 'അരി', 'അലമാര'] },
  'ആ': { name: ['ആനന്ദ്', 'ആര്യ', 'ആദർശ്'], place: ['ആലപ്പുഴ', 'ആലുവ', 'ആഗ്ര'], animal: ['ആന', 'ആട്', 'ആമ'], thing: ['ആപ്പിൾ', 'ആണി', 'ആനക്കൊമ്പ്'] },
  'ന': { name: ['നിതിൻ', 'നിഷ', 'നന്ദു'], place: ['നിലമ്പൂർ', 'നേപ്പാൾ', 'നാഗ്പൂർ'], animal: ['നായ', 'നരി', 'ഞണ്ട്'], thing: ['നാരങ്ങ', 'നൂൽ', 'നെയ്'] },
  'ല': { name: ['ലക്ഷ്മി', 'ലാലു', 'ലിജോ'], place: ['ലണ്ടൻ', 'ലക്ഷദ്വീപ്', 'ലഖ്നൗ'], animal: ['ലംഗൂർ'], thing: ['ലഡ്ഡു', 'ലാമ്പ്'] },
  'ശ': { name: ['ശരത്', 'ശിൽപ', 'ശങ്കർ'], place: ['ഷൊർണൂർ', 'ശബരിമല', 'ഷിംല'], animal: ['ശലഭം', 'ശംഖ്'], thing: ['ശർക്കര', 'ശംഖ്'] },
  'സ': { name: ['സുരേഷ്', 'സ്നേഹ', 'സൂര്യ'], place: ['സേലം', 'സിഡ്നി', 'സൂററ്റ്'], animal: ['സിംഹം', 'സ്രാവ്'], thing: ['സാമ്പാർ', 'സൈക്കിൾ', 'സോപ്പ്'] },
  'ജ': { name: ['ജയൻ', 'ജിൻസി', 'ജോസ്'], place: ['ജയ്പൂർ', 'ജപ്പാൻ'], animal: ['ജിറാഫ്', 'ജാഗ്വാർ'], thing: ['ജനൽ', 'ജഗ്ഗ്', 'ജിലേബി'] },
  'ബ': { name: ['ബാലൻ', 'ബിനു', 'ബാബു'], place: ['ബേക്കൽ', 'ബാംഗ്ലൂർ', 'ബർലിൻ'], animal: ['ബട്ടർഫ്ലൈ'], thing: ['ബക്കറ്റ്', 'ബസ്', 'ബോൾ'] },
};

export function pickBotAnswers(letter: string, scriptMode: ScriptMode): NpatAnswers {
  const bank = scriptMode === 'malayalam' ? BOT_WORDS_ML[letter] : BOT_WORDS_EN[letter];
  const pick = (arr?: string[]) => {
    if (!arr || arr.length === 0) return '';
    // Small chance a bot leaves one blank for realism
    if (Math.random() < 0.12) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  };

  return {
    name: pick(bank?.name),
    place: pick(bank?.place),
    animal: pick(bank?.animal),
    thing: pick(bank?.thing),
  };
}
