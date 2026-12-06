import type { Player, RoomState } from '../types/room';

export type BannerTone = 'police' | 'thief' | 'royal' | 'myTurn' | 'botThinking' | 'result' | 'neutral';

export interface DerivedGameBanner {
  roleEmoji: string;
  roleMl: string;
  roleEn: string;
  actionMl: string;
  actionEn: string;
  tone: BannerTone;
  isMyTurn: boolean;
  thinkingBotName: string | null;
}

type AnyState = Record<string, unknown>;

function resolveActivePlayerId(gs: AnyState, gameId: string): string | null {
  const activeIds = gs.activePlayerIds as string[] | undefined;
  if (Array.isArray(activeIds) && typeof gs.currentTurnIndex === 'number') {
    return activeIds[gs.currentTurnIndex] ?? null;
  }

  const turnOrder = gs.turnOrder as string[] | undefined;
  if (Array.isArray(turnOrder)) {
    if (gameId === 'kallan-aaru' && gs.phase === 'clues' && typeof gs.clueTurnIndex === 'number') {
      return turnOrder[gs.clueTurnIndex] ?? null;
    }
    if (typeof gs.currentTurnIndex === 'number') {
      return turnOrder[gs.currentTurnIndex] ?? null;
    }
  }

  const rotation = gs.rotationOrder as string[] | undefined;
  if (Array.isArray(rotation)) {
    if (typeof gs.currentTurn === 'number') {
      return rotation[gs.currentTurn] ?? null;
    }
    if (typeof gs.currentTurnIdx === 'number') {
      return rotation[gs.currentTurnIdx] ?? null;
    }
    if (gameId === 'mini-chess' && (gs.turn === 'w' || gs.turn === 'b')) {
      return rotation[gs.turn === 'w' ? 0 : 1] ?? null;
    }
    if (gameId === 'checkers' && (gs.turn === 'red' || gs.turn === 'black')) {
      return rotation[gs.turn === 'red' ? 0 : 1] ?? null;
    }
    if (gameId === 'othello' && (gs.turn === 'green' || gs.turn === 'red')) {
      return rotation[gs.turn === 'green' ? 0 : 1] ?? null;
    }
  }

  const playerOrder = gs.playerOrder as string[] | undefined;
  if (Array.isArray(playerOrder) && typeof gs.currentTurnIdx === 'number') {
    return playerOrder[gs.currentTurnIdx] ?? null;
  }

  if (gameId === 'kallanum-policeum' && (gs.phase === 'reveal-wait' || gs.phase === 'investigation')) {
    return (gs.policePlayerId as string | null) ?? null;
  }

  if (gameId === 'varayum-oohavum' && (gs.phase === 'pick-word' || gs.phase === 'drawing')) {
    return (gs.drawerId as string | null) ?? null;
  }

  return null;
}

export function deriveGameBanner(
  room: RoomState,
  myId: string,
  players: Record<string, Player>
): DerivedGameBanner {
  const gs = (room.gameState || {}) as AnyState;
  const phase = typeof gs.phase === 'string' ? gs.phase : 'playing';
  const myPlayer = players[myId];
  const activeId = resolveActivePlayerId(gs, room.gameId);
  const activePlayer = activeId ? players[activeId] : undefined;
  const isMyTurn = Boolean(activeId && activeId === myId);
  const thinkingBotName =
    activePlayer?.isBot && phase !== 'finished' && phase !== 'podium' && phase !== 'round-result'
      ? activePlayer.name
      : null;

  // 1. Specialized role-rich games
  if (room.gameId === 'kallanum-policeum') {
    const chits = (gs.chits as Array<{
      claimedBy?: string | null;
      kind?: string;
      roleId?: string;
      label?: string;
      emoji?: string;
      points?: number;
    }>) || [];
    const myChit = chits.find((c) => c.claimedBy === myId);

    let roleEmoji = '📜';
    let roleMl = 'ഒരു ചീട്ട് എടുക്കൂ';
    let roleEn = 'Pick a folded chit';
    let tone: BannerTone = 'neutral';

    if (myChit) {
      if (myChit.kind === 'police') {
        roleEmoji = '👮';
        roleMl = 'നിങ്ങൾ പോലീസാണ്! കള്ളനെ കണ്ടുപിടിക്കുക';
        roleEn = 'You are Police! Find & catch the Kallan';
        tone = 'police';
      } else if (myChit.kind === 'thief') {
        roleEmoji = '🥷';
        roleMl = 'നിങ്ങൾ കള്ളനാണ്! പോലീസ് പിടിക്കാതെ നോക്കുക';
        roleEn = 'You are Kallan! Stay calm and blend in';
        tone = 'thief';
      } else if (myChit.roleId === 'rajavu' || myChit.label === 'Rajavu') {
        roleEmoji = '👑';
        roleMl = 'നിങ്ങൾ രാജാവാണ്! (+1000)';
        roleEn = 'You are Rajavu! (+1000 safe points)';
        tone = 'royal';
      } else if (myChit.roleId === 'manthri' || myChit.label === 'Manthri') {
        roleEmoji = '🛡️';
        roleMl = 'നിങ്ങൾ മന്ത്രിയാണ്! (+800)';
        roleEn = 'You are Manthri! (+800 safe points)';
        tone = 'royal';
      } else {
        roleEmoji = myChit.emoji || '🎖️';
        roleMl = `നിങ്ങൾ ${myChit.label || 'Royal'} ആണ്! (+${myChit.points ?? 0})`;
        roleEn = `Your role: ${myChit.label || 'Citizen'} (+${myChit.points ?? 0})`;
        tone = 'royal';
      }
    }

    let actionMl = 'ഒരു ചീട്ടിൽ തൊട്ട് എടുക്കുക';
    let actionEn = 'Tap any folded paper chit on the desk';

    if (phase === 'chit-toss') {
      if (myChit) {
        const picked = chits.filter((c) => Boolean(c.claimedBy)).length;
        actionMl = `നിങ്ങൾ ചീട്ട് എടുത്തു (${picked}/${chits.length}) — മറ്റുള്ളവർക്കായി കാത്തിരിക്കുന്നു`;
        actionEn = `Chit claimed (${picked}/${chits.length}) — waiting for others`;
      }
    } else if (phase === 'reveal-wait') {
      if (myChit?.kind === 'police') {
        actionMl = 'നിങ്ങളുടെ പോലീസ് ബാഡ്ജ് വെളിപ്പെടുത്തി കളി തുടങ്ങൂ!';
        actionEn = 'Tap "Reveal Identity" to start catching the thief!';
        tone = 'myTurn';
      } else {
        const polName = activePlayer?.name || 'Police';
        actionMl = `${polName} പോലീസ് ആണെന്ന് വെളിപ്പെടുത്താൻ കാത്തിരിക്കുന്നു...`;
        actionEn = 'Waiting for Police to step forward...';
      }
    } else if (phase === 'investigation') {
      if (myChit?.kind === 'police') {
        actionMl = 'നിങ്ങളുടെ ഊഴം! സംശയമുള്ള ആളെ തൊട്ട് പിടിക്കൂ';
        actionEn = 'Your Turn! Tap the suspect you think is Kallan';
        tone = 'myTurn';
      } else {
        const polName = activePlayer?.name || 'Police';
        actionMl = activePlayer?.isBot
          ? `${polName} കള്ളനെ തിരയുന്നു... (ആലോചിക്കുന്നു...)`
          : `${polName} കള്ളനെ തിരയുന്നു... മിണ്ടാതെ ഇരിക്കൂ!`;
        actionEn = `${polName} is investigating — keep a poker face!`;
      }
    } else if (phase === 'round-result') {
      actionMl = 'ഈ റൗണ്ടിലെ കള്ളനും പോലീസും ഇവരാണ്! സ്കോർ നോക്കൂ';
      actionEn = 'Round verdict & everyone’s secret roles revealed below';
      tone = 'result';
    } else if (phase === 'podium') {
      actionMl = 'കളി കഴിഞ്ഞു! വിജയികളെ കാണാം';
      actionEn = 'Match finished — check the final podium!';
      tone = 'result';
    }

    return {
      roleEmoji,
      roleMl,
      roleEn,
      actionMl,
      actionEn,
      tone,
      isMyTurn: phase === 'chit-toss' ? !myChit : isMyTurn,
      thinkingBotName,
    };
  }

  if (room.gameId === 'kallan-aaru') {
    const imposterIds = (gs.imposterIds as string[]) || [];
    const isImp = imposterIds.includes(myId);
    const hasReady = ((gs.readyPlayerIds as string[]) || []).includes(myId);
    return {
      roleEmoji: phase === 'chit-peek' && !hasReady ? '🫣' : isImp ? '🥷' : '✅',
      roleMl:
        phase === 'chit-peek' && !hasReady
          ? 'നിങ്ങളുടെ രഹസ്യ വാക്ക് നോക്കൂ'
          : isImp
            ? 'നിങ്ങൾ കള്ളനാണ്! വാക്ക് അറിയാത്ത പോലെ അഭിനയിക്കൂ'
            : 'നിങ്ങൾ സാധാരണക്കാരനാണ് — കള്ളനെ പിടിക്കൂ!',
      roleEn:
        phase === 'chit-peek' && !hasReady
          ? 'Peek your secret word chit and tap Ready'
          : isImp
            ? 'You are the Imposter — give a clever clue!'
            : 'You know the secret word — spot the Imposter!',
      actionMl:
        phase === 'chit-peek'
          ? 'എല്ലാവരും വാക്ക് നോക്കി Ready അടിക്കൂ'
          : phase === 'clues'
            ? isMyTurn
              ? 'നിങ്ങളുടെ ഊഴം! ഒരു ചെറിയ ക്ലൂ കൊടുക്കൂ'
              : `${activePlayer?.name || 'Player'} ക്ലൂ തരുന്നു...`
            : phase === 'voting'
              ? 'കള്ളൻ ആരാണെന്ന് വോട്ട് ചെയ്യൂ!'
              : 'റൗണ്ട് ഫലം താഴെ കാണാം',
      actionEn:
        phase === 'clues'
          ? isMyTurn
            ? 'Your turn — type a 1-word clue!'
            : `${activePlayer?.name || 'Player'} is giving a clue...`
          : phase === 'voting'
            ? 'Vote for who you suspect is the Imposter'
            : 'Check the round outcome below',
      tone: isImp ? 'thief' : isMyTurn ? 'myTurn' : thinkingBotName ? 'botThinking' : 'neutral',
      isMyTurn,
      thinkingBotName,
    };
  }

  if (room.gameId === 'name-place-animal-thing') {
    const letter = (gs.currentLetter as string) || '?';
    return {
      roleEmoji: '📝',
      roleMl: `അക്ഷരം "${letter}" • പേര്, സ്ഥലം, മൃഗം, സാധനം`,
      roleEn: `Letter "${letter}" • Name, Place, Animal, Thing`,
      actionMl:
        phase === 'wheel'
          ? 'അക്ഷരം കറങ്ങുന്നു... തയ്യാറാകൂ!'
          : phase === 'writing'
            ? `"${letter}" വെച്ച് ശരിയായ ഇംഗ്ലീഷ്/മലയാളം വാക്കുകൾ എഴുതൂ`
            : phase === 'review'
              ? 'എല്ലാവരുടെയും ഉത്തരങ്ങളും പോയിന്റുകളും പരിശോധിക്കൂ!'
              : 'കളി കഴിഞ്ഞു! ഫൈനൽ സ്കോർ കാണാം',
      actionEn:
        phase === 'wheel'
          ? 'Spinning letter wheel...'
          : phase === 'writing'
            ? `Type valid words starting with "${letter}" & Lock sheet`
            : phase === 'review'
              ? 'Review scores & valid/invalid dictionary badges'
              : 'Final standings ready!',
      tone: phase === 'review' ? 'result' : phase === 'writing' ? 'myTurn' : 'neutral',
      isMyTurn: phase === 'writing',
      thinkingBotName: null,
    };
  }

  if (room.gameId === 'hand-cricket') {
    const isBatter = gs.batterId === myId;
    const isBowler = gs.bowlerId === myId;
    return {
      roleEmoji: isBatter ? '🏏' : isBowler ? '⚾' : '👀',
      roleMl: isBatter
        ? 'നിങ്ങൾ ബാറ്റിംഗിലാണ്! 1–6 വിരൽ തൊട്ട് റൺസ് എടുക്കൂ'
        : isBowler
          ? 'നിങ്ങൾ ബൗളിംഗിലാണ്! ബാറ്ററുടെ അതേ നമ്പർ ഇട്ട് ഔട്ടാക്കൂ'
          : 'മറ്റുള്ളവർ കളിക്കുന്നു — കാണാം!',
      roleEn: isBatter
        ? 'You are Batting — tap 1-6 to score runs!'
        : isBowler
          ? 'You are Bowling — match the batter number for an OUT!'
          : 'Spectating current innings',
      actionMl:
        phase === 'clash-reveal'
          ? 'രണ്ട് പേരുടെയും വിരലുകൾ തുറന്നു! റിസൾട്ട് നോക്കൂ'
          : phase === 'innings-break'
            ? 'ആദ്യ ഇന്നിംഗ്സ് കഴിഞ്ഞു! ഇനി ചേസ് തുടങ്ങും'
            : (gs.lastAction as string) || 'ഒരു നമ്പർ തിരഞ്ഞെടുക്കൂ (1–6)',
      actionEn:
        phase === 'clash-reveal'
          ? 'Ball result revealed!'
          : phase === 'innings-break'
            ? 'Innings break — switching bat & bowl!'
            : 'Pick your finger number (1–6)',
      tone: phase === 'clash-reveal' || phase === 'innings-break' ? 'result' : isBatter || isBowler ? 'myTurn' : 'neutral',
      isMyTurn: (phase === 'batting' && (isBatter || isBowler)) || phase === 'toss-fingers',
      thinkingBotName,
    };
  }

  // Generic accurate banner for all remaining board, card, quiz, and arcade games
  const scoresMap = gs.scores as Record<string, number> | undefined;
  const myGameScore = scoresMap?.[myId] ?? myPlayer?.score ?? 0;
  const isFinished = phase === 'finished' || phase === 'podium' || phase === 'match-win' || phase === 'round-result';

  let roleEmoji = '🎮';
  let roleMl = `നിങ്ങൾ: ${myPlayer?.name || 'Player'} (${myGameScore} pts)`;
  let roleEn = `You: ${myPlayer?.name || 'Player'} • Score ${myGameScore}`;

  const rotation = gs.rotationOrder as string[] | undefined;
  if (Array.isArray(rotation) && rotation.length >= 2) {
    const idx = rotation.indexOf(myId);
    if (idx === 0) {
      roleEmoji = '🟢';
      roleMl = `നിങ്ങൾ: Player 1 (${myPlayer?.name || 'You'})`;
      roleEn = `Seat 1 • ${myGameScore} pts`;
    } else if (idx === 1) {
      roleEmoji = '🔴';
      roleMl = `നിങ്ങൾ: Player 2 (${myPlayer?.name || 'You'})`;
      roleEn = `Seat 2 • ${myGameScore} pts`;
    } else if (idx > 1) {
      roleEmoji = '👀';
      roleMl = 'നിങ്ങൾ കാണിയാണ് (Spectator)';
      roleEn = 'Watching match — you rotate in next!';
    }
  }

  let actionMl = 'കളിക്കൂ! സ്ക്രീനിലെ ബട്ടണുകൾ / ബോർഡ് ഉപയോഗിക്കൂ';
  let actionEn = (typeof gs.lastAction === 'string' && gs.lastAction) ||
    (typeof gs.lastShotSummary === 'string' && gs.lastShotSummary) ||
    (typeof gs.lastMoveText === 'string' && gs.lastMoveText) ||
    'Tap controls below to play!';

  let tone: BannerTone = 'neutral';

  if (isFinished) {
    tone = 'result';
    actionMl = 'റിസൾട്ട് വന്നു! സ്കോർ നോക്കി അടുത്ത കളി തുടങ്ങാം';
    actionEn = actionEn || 'Round complete — check the final tally below!';
  } else if (phase === 'reveal' || phase === 'round-win') {
    tone = 'result';
    actionMl = 'റൗണ്ട് ഫലം! സ്കോർ നോക്കൂ';
    actionEn = actionEn || 'Round outcome revealed!';
  } else if (isMyTurn) {
    tone = 'myTurn';
    actionMl = 'നിങ്ങളുടെ ഊഴമാണ്! ഇപ്പോൾ കളിക്കൂ';
    actionEn = actionEn || 'Your Turn — make your move now!';
  } else if (thinkingBotName) {
    tone = 'botThinking';
    actionMl = `${thinkingBotName} ആലോചിക്കുന്നു...`;
    actionEn = `${thinkingBotName} is thinking...`;
  } else if (activePlayer) {
    actionMl = `${activePlayer.name} കളിക്കുന്നു... കാത്തിരിക്കൂ`;
    actionEn = `Waiting for ${activePlayer.name}...`;
  }

  return {
    roleEmoji,
    roleMl,
    roleEn,
    actionMl,
    actionEn,
    tone,
    isMyTurn,
    thinkingBotName,
  };
}
