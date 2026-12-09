import type { ReactNode } from 'react';

interface GameThumbnailProps {
  gameId: string;
  accentColor: string;
  badgeBg: string;
  icon: string;
  compact?: boolean;
}

export function GameThumbnail({
  gameId,
  accentColor,
  badgeBg,
  icon,
  compact = false,
}: GameThumbnailProps) {
  let scene: ReactNode = null;

  switch (gameId) {
    case 'kallanum-policeum':
      scene = (
        <g>
          <rect width="240" height="120" fill="#EBD8B7" />
          <g transform="translate(55,22) rotate(-12)">
            <rect width="54" height="70" rx="6" fill="#FFFDF8" stroke="#1E2433" strokeWidth="2.5" />
            <text x="27" y="42" textAnchor="middle" fontSize="22">👑</text>
          </g>
          <g transform="translate(96,18) rotate(4)">
            <rect width="54" height="70" rx="6" fill="#FFFDF8" stroke="#2E6F40" strokeWidth="2.5" />
            <text x="27" y="42" textAnchor="middle" fontSize="22">🚔</text>
          </g>
          <g transform="translate(135,28) rotate(14)">
            <rect width="54" height="70" rx="6" fill="#FFFDF8" stroke="#C84B31" strokeWidth="2.5" />
            <text x="27" y="42" textAnchor="middle" fontSize="22">🕵️</text>
          </g>
          <circle cx="172" cy="82" r="14" fill="#FFFDF8" stroke="#1E2433" strokeWidth="3" />
          <line x1="182" y1="92" x2="194" y2="104" stroke="#1E2433" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
      break;

    case 'name-place-animal-thing':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FFFDF8" />
          {[32, 54, 76, 98].map((y) => (
            <line key={y} x1="12" y1={y} x2="228" y2={y} stroke="#CBD5E1" strokeWidth="1.5" />
          ))}
          {[75, 130, 185].map((x) => (
            <line key={x} x1={x} y1="14" x2={x} y2="108" stroke="#F87171" strokeWidth="1.5" />
          ))}
          <text x="42" y="27" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#1E3A5F">NAME</text>
          <text x="102" y="27" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#2E6F40">PLACE</text>
          <text x="157" y="27" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#C84B31">ANIMAL</text>
          <text x="208" y="27" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#9B6B0D">THING</text>
          <text x="42" y="48" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#1E2433">Kiran</text>
          <text x="102" y="48" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#1E2433">Kochi</text>
          <circle cx="198" cy="84" r="20" fill="#E8F3EB" stroke="#2E6F40" strokeWidth="2.5" />
          <text x="198" y="90" textAnchor="middle" fontSize="18" fontWeight="900" fill="#2E6F40">ക</text>
        </g>
      );
      break;

    case 'kattakali':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FAF7F0" />
          <rect x="70" y="16" width="44" height="44" fill="#E8F3EB" />
          <rect x="114" y="60" width="44" height="44" fill="#FCEAEA" />
          <line x1="70" y1="16" x2="158" y2="16" stroke="#2E6F40" strokeWidth="3.5" />
          <line x1="70" y1="60" x2="158" y2="60" stroke="#C84B31" strokeWidth="3.5" />
          <line x1="70" y1="16" x2="70" y2="104" stroke="#2E6F40" strokeWidth="3.5" />
          <line x1="114" y1="16" x2="114" y2="104" stroke="#1D4E89" strokeWidth="3.5" />
          <line x1="158" y1="60" x2="158" y2="104" stroke="#C84B31" strokeWidth="3.5" />
          <line x1="114" y1="104" x2="158" y2="104" stroke="#C84B31" strokeWidth="3.5" />
          {[70, 114, 158].map((x) =>
            [16, 60, 104].map((y) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="4.5" fill="#1E2433" />
            ))
          )}
        </g>
      );
      break;

    case 'sos-notebook':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FFFDF8" />
          <g transform="translate(66,12)">
            {[0, 1, 2].map((r) =>
              [0, 1, 2].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={c * 34}
                  y={r * 32}
                  width="34"
                  height="32"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                />
              ))
            )}
            <text x="17" y="22" textAnchor="middle" fontSize="18" fontWeight="900" fill="#1D4E89">S</text>
            <text x="51" y="54" textAnchor="middle" fontSize="18" fontWeight="900" fill="#C84B31">O</text>
            <text x="85" y="86" textAnchor="middle" fontSize="18" fontWeight="900" fill="#2E6F40">S</text>
            <line x1="8" y1="8" x2="94" y2="90" stroke="#C84B31" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
          </g>
        </g>
      );
      break;

    case 'hand-cricket':
      scene = (
        <g>
          <rect width="240" height="120" fill="#E8F3EB" />
          <rect x="20" y="78" width="200" height="24" rx="6" fill="#D9B98B" stroke="#1E2433" strokeWidth="2" />
          <g transform="translate(56,28) rotate(-18)">
            <rect x="0" y="0" width="16" height="52" rx="4" fill="#DEB887" stroke="#1E2433" strokeWidth="2" />
            <rect x="5" y="-16" width="6" height="18" rx="2" fill="#1E3A5F" />
          </g>
          <circle cx="145" cy="46" r="14" fill="#C84B31" stroke="#1E2433" strokeWidth="2.5" />
          <path d="M 136 37 Q 145 46 154 55" stroke="#FFFDF8" strokeWidth="2" strokeDasharray="3 3" fill="none" />
          <text x="188" y="56" fontSize="24" fontWeight="900" fill="#2E6F40">6!</text>
        </g>
      );
      break;

    case 'vadamvali':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FBF6EE" />
          <rect x="0" y="82" width="240" height="38" fill="#86EFAC" />
          <line x1="120" y1="20" x2="120" y2="110" stroke="#D95D39" strokeWidth="3" strokeDasharray="5 5" />
          <line x1="25" y1="62" x2="215" y2="62" stroke="#9B6B0D" strokeWidth="8" strokeLinecap="round" />
          <rect x="112" y="52" width="16" height="20" rx="3" fill="#FACC15" stroke="#1E2433" strokeWidth="2" />
          <circle cx="52" cy="54" r="12" fill="#2E6F40" stroke="#1E2433" strokeWidth="2" />
          <circle cx="188" cy="54" r="12" fill="#C84B31" stroke="#1E2433" strokeWidth="2" />
        </g>
      );
      break;

    case 'varayum-oohavum':
      scene = (
        <g>
          <rect width="240" height="120" fill="#EEF4FB" />
          <rect x="56" y="14" width="128" height="92" rx="10" fill="#FFFDF8" stroke="#1E2433" strokeWidth="2.5" />
          <path d="M 88 86 Q 94 60 105 46" stroke="#7C4A2D" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M 105 46 Q 85 32 72 46" stroke="#2E6F40" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <path d="M 105 46 Q 125 32 138 46" stroke="#2E6F40" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <text x="155" y="75" fontSize="24">🖌️</text>
        </g>
      );
      break;

    case 'pallankuzhi':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FAF7F0" />
          <rect x="24" y="24" width="192" height="72" rx="18" fill="#7C4A2D" stroke="#1E2433" strokeWidth="2.5" />
          {[52, 86, 120, 154, 188].map((x) => (
            <g key={x}>
              <circle cx={x} cy="45" r="12" fill="#4A2B18" />
              <circle cx={x - 3} cy="43" r="3" fill="#EF4444" />
              <circle cx={x + 4} cy="47" r="3" fill="#EF4444" />
              <circle cx={x} cy="75" r="12" fill="#4A2B18" />
              <circle cx={x + 2} cy="73" r="3" fill="#FACC15" />
              <circle cx={x - 3} cy="77" r="3" fill="#EF4444" />
            </g>
          ))}
        </g>
      );
      break;

    case 'carrom-duel':
      scene = (
        <g>
          <rect width="240" height="120" fill="#F3E5CE" />
          <rect x="52" y="10" width="136" height="100" rx="10" fill="#E6C391" stroke="#6B3E26" strokeWidth="8" />
          <circle cx="64" cy="22" r="7" fill="#1E2433" />
          <circle cx="176" cy="22" r="7" fill="#1E2433" />
          <circle cx="64" cy="98" r="7" fill="#1E2433" />
          <circle cx="176" cy="98" r="7" fill="#1E2433" />
          <circle cx="120" cy="56" r="18" fill="none" stroke="#C84B31" strokeWidth="1.5" />
          <circle cx="120" cy="56" r="6" fill="#E11D48" stroke="#1E2433" strokeWidth="1.5" />
          <circle cx="108" cy="50" r="5.5" fill="#FFFDF8" stroke="#1E2433" strokeWidth="1.5" />
          <circle cx="131" cy="61" r="5.5" fill="#1E2433" />
          <circle cx="120" cy="90" r="8" fill="#FACC15" stroke="#1E2433" strokeWidth="2" />
        </g>
      );
      break;

    case 'pool-duel':
      scene = (
        <g>
          <rect width="240" height="120" fill="#4A2816" />
          <rect x="18" y="14" width="204" height="92" rx="8" fill="#15803D" stroke="#6B3E26" strokeWidth="6" />
          <circle cx="24" cy="20" r="7" fill="#0B1310" />
          <circle cx="120" cy="18" r="6.5" fill="#0B1310" />
          <circle cx="216" cy="20" r="7" fill="#0B1310" />
          <circle cx="24" cy="100" r="7" fill="#0B1310" />
          <circle cx="120" cy="102" r="6.5" fill="#0B1310" />
          <circle cx="216" cy="100" r="7" fill="#0B1310" />
          <line x1="40" y1="68" x2="72" y2="62" stroke="#E6B98A" strokeWidth="4" strokeLinecap="round" />
          <circle cx="84" cy="60" r="8" fill="#FFFDF8" stroke="#1E2433" strokeWidth="1.5" />
          <line x1="92" y1="58" x2="150" y2="48" stroke="#FFFDF8" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="158" cy="46" r="8" fill="#1E2433" />
          <circle cx="158" cy="46" r="3.5" fill="#FFFDF8" />
          <circle cx="174" cy="56" r="8" fill="#EAB308" stroke="#1E2433" strokeWidth="1.5" />
          <circle cx="174" cy="36" r="8" fill="#DC2626" stroke="#1E2433" strokeWidth="1.5" />
        </g>
      );
      break;

    case 'mini-chess':
      scene = (
        <g>
          <rect width="240" height="120" fill="#6B4423" />
          <g transform="translate(64,12)">
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={c * 28}
                  y={r * 24}
                  width="28"
                  height="24"
                  fill={(r + c) % 2 === 0 ? '#F5ECD7' : '#9E6F4B'}
                />
              ))
            )}
            <text x="14" y="18" textAnchor="middle" fontSize="18" fill="#1E2433">♜</text>
            <text x="70" y="66" textAnchor="middle" fontSize="18" fill="#FFFDF8" stroke="#1E2433" strokeWidth="0.6">♘</text>
            <text x="98" y="90" textAnchor="middle" fontSize="18" fill="#FFFDF8" stroke="#1E2433" strokeWidth="0.6">♔</text>
          </g>
        </g>
      );
      break;

    case 'checkers':
      scene = (
        <g>
          <rect width="240" height="120" fill="#8D6242" />
          <g transform="translate(64,12)">
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={c * 28}
                  y={r * 24}
                  width="28"
                  height="24"
                  fill={(r + c) % 2 === 0 ? '#F5ECD7' : '#6B4423'}
                />
              ))
            )}
            <circle cx="42" cy="12" r="9" fill="#2E6F40" stroke="#184425" strokeWidth="2" />
            <circle cx="70" cy="36" r="9" fill="#C84B31" stroke="#7F2312" strokeWidth="2" />
            <circle cx="98" cy="60" r="9" fill="#2E6F40" stroke="#184425" strokeWidth="2" />
            <text x="98" y="64" textAnchor="middle" fontSize="11">👑</text>
          </g>
        </g>
      );
      break;

    case 'othello':
      scene = (
        <g>
          <rect width="240" height="120" fill="#1E4D2B" />
          <g transform="translate(68,14)">
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={c * 26}
                  y={r * 23}
                  width="26"
                  height="23"
                  fill="#266337"
                  stroke="#163B20"
                  strokeWidth="1.5"
                />
              ))
            )}
            <circle cx="39" cy="34" r="8.5" fill="#D94B30" stroke="#FDEAEA" strokeWidth="1.5" />
            <circle cx="65" cy="34" r="8.5" fill="#52B765" stroke="#DDFBE2" strokeWidth="1.5" />
            <circle cx="39" cy="57" r="8.5" fill="#52B765" stroke="#DDFBE2" strokeWidth="1.5" />
            <circle cx="65" cy="57" r="8.5" fill="#D94B30" stroke="#FDEAEA" strokeWidth="1.5" />
            <circle cx="91" cy="57" r="6" fill="none" stroke="#FDE047" strokeWidth="2" strokeDasharray="3 2" />
          </g>
        </g>
      );
      break;

    case 'connect-four':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FAF7F0" />
          <rect x="60" y="16" width="120" height="90" rx="10" fill="#1D4ED8" stroke="#1E2433" strokeWidth="2.5" />
          {[0, 1, 2, 3].map((c) =>
            [0, 1, 2].map((r) => {
              const color =
                r === 2 && c <= 2
                  ? '#EF4444'
                  : r === 1 && c === 3
                    ? '#EF4444'
                    : (r + c) % 2 === 0
                      ? '#FACC15'
                      : '#FFFDF8';
              return (
                <circle
                  key={`${r}-${c}`}
                  cx={80 + c * 26}
                  cy={36 + r * 26}
                  r="9.5"
                  fill={color}
                  stroke="#1E2433"
                  strokeWidth="1.5"
                />
              );
            })
          )}
        </g>
      );
      break;

    case 'dominoes':
      scene = (
        <g>
          <rect width="240" height="120" fill="#F4EFE4" />
          <g transform="translate(36,38)">
            <rect width="62" height="32" rx="6" fill="#FFFDF8" stroke="#1E2433" strokeWidth="2.5" />
            <line x1="31" y1="3" x2="31" y2="29" stroke="#94A3B8" strokeWidth="2" />
            <circle cx="15" cy="16" r="3.5" fill="#C84B31" />
            <circle cx="42" cy="10" r="3" fill="#1E3A5F" />
            <circle cx="52" cy="22" r="3" fill="#1E3A5F" />
          </g>
          <g transform="translate(104,38)">
            <rect width="62" height="32" rx="6" fill="#FFFDF8" stroke="#2E6F40" strokeWidth="2.5" />
            <line x1="31" y1="3" x2="31" y2="29" stroke="#94A3B8" strokeWidth="2" />
            <circle cx="10" cy="10" r="3" fill="#1E3A5F" />
            <circle cx="20" cy="22" r="3" fill="#1E3A5F" />
            <circle cx="46" cy="16" r="3.5" fill="#2E6F40" />
          </g>
        </g>
      );
      break;

    case 'tambola':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FDF5E2" />
          <rect x="28" y="24" width="150" height="72" rx="8" fill="#FFFDF8" stroke="#9B6B0D" strokeWidth="2.5" strokeDasharray="5 3" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3, 4].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={38 + c * 26}
                y={33 + r * 19}
                width="22"
                height="15"
                rx="3"
                fill={(r + c) % 2 === 0 ? '#FCEAEA' : '#F1ECE1'}
                stroke="#CBD5E1"
              />
            ))
          )}
          <circle cx="192" cy="60" r="22" fill="#FFFDF8" stroke="#C84B31" strokeWidth="4" />
          <text x="192" y="66" textAnchor="middle" fontSize="16" fontWeight="900" fill="#1E3A5F">88</text>
        </g>
      );
      break;

    case 'penalty-shootout':
      scene = (
        <g>
          <rect width="240" height="120" fill="#2E6F40" />
          <rect x="46" y="18" width="148" height="68" fill="rgba(255,255,255,0.12)" stroke="#FFFFFF" strokeWidth="5" />
          <line x1="95" y1="18" x2="95" y2="86" stroke="rgba(255,255,255,0.3)" strokeDasharray="4 4" />
          <line x1="145" y1="18" x2="145" y2="86" stroke="rgba(255,255,255,0.3)" strokeDasharray="4 4" />
          <text x="150" y="64" fontSize="26">🧤</text>
          <text x="72" y="54" fontSize="24">⚽</text>
        </g>
      );
      break;

    case 'bumper-arena':
      scene = (
        <g>
          <rect width="240" height="120" fill="#0284C7" />
          <circle cx="120" cy="60" r="50" fill="#E8DFC8" stroke="#9B6B0D" strokeWidth="5" />
          <circle cx="96" cy="54" r="14" fill="#FACC15" stroke="#1E2433" strokeWidth="2.5" />
          <rect x="86" y="45" width="11" height="18" rx="3" fill="#1E2433" />
          <circle cx="134" cy="62" r="14" fill="#C84B31" stroke="#1E2433" strokeWidth="2.5" />
          <rect x="132" y="53" width="11" height="18" rx="3" fill="#1E2433" />
          <text x="115" y="62" textAnchor="middle" fontSize="18">💥</text>
        </g>
      );
      break;

    case 'pocket-tanks':
      scene = (
        <g>
          <rect width="240" height="120" fill="#DBEAFE" />
          <path d="M 0 88 Q 60 66 120 90 T 240 82 L 240 120 L 0 120 Z" fill="#5C4033" />
          <path d="M 0 88 Q 60 66 120 90 T 240 82" stroke="#2E6F40" strokeWidth="5" fill="none" />
          <rect x="34" y="68" width="22" height="11" rx="4" fill="#2E6F40" stroke="#1E2433" strokeWidth="2" />
          <line x1="48" y1="68" x2="64" y2="54" stroke="#1E2433" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="184" y="66" width="22" height="11" rx="4" fill="#C84B31" stroke="#1E2433" strokeWidth="2" />
          <path d="M 66 52 Q 125 14 184 62" stroke="#D95D39" strokeWidth="2.5" strokeDasharray="5 4" fill="none" />
        </g>
      );
      break;

    case 'ink-blob-io':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FFFDF8" />
          {[30, 60, 90].map((y) => (
            <line key={y} x1="0" y1={y} x2="240" y2={y} stroke="#E2E8F0" strokeWidth="1.5" />
          ))}
          {[40, 80, 120, 160, 200].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="120" stroke="#E2E8F0" strokeWidth="1.5" />
          ))}
          <circle cx="88" cy="60" r="28" fill="#1E3A5F" stroke="#1E2433" strokeWidth="3" />
          <text x="88" y="64" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#FFF">48</text>
          <circle cx="160" cy="48" r="15" fill="#C84B31" stroke="#1E2433" strokeWidth="2" />
          <circle cx="145" cy="84" r="5" fill="#22C55E" />
          <circle cx="188" cy="76" r="5" fill="#F59E0B" />
          <circle cx="40" cy="36" r="5" fill="#3B82F6" />
        </g>
      );
      break;

    case 'flappy-race':
      scene = (
        <g>
          <rect width="240" height="120" fill="#E0F2FE" />
          <rect x="95" y="0" width="26" height="42" fill="#2E6F40" stroke="#1E2433" strokeWidth="2" />
          <rect x="95" y="78" width="26" height="42" fill="#2E6F40" stroke="#1E2433" strokeWidth="2" />
          <rect x="172" y="0" width="26" height="28" fill="#2E6F40" stroke="#1E2433" strokeWidth="2" />
          <rect x="172" y="66" width="26" height="54" fill="#2E6F40" stroke="#1E2433" strokeWidth="2" />
          <circle cx="62" cy="56" r="11" fill="#EAB308" stroke="#1E2433" strokeWidth="2" />
          <circle cx="48" cy="74" r="10" fill="#C84B31" stroke="#1E2433" strokeWidth="2" />
        </g>
      );
      break;

    case 'fruit-slice':
      scene = (
        <g>
          <rect width="240" height="120" fill="#F5E7CE" />
          <text x="58" y="66" fontSize="32">🥭</text>
          <text x="115" y="54" fontSize="34">🍉</text>
          <text x="170" y="76" fontSize="28">🥥</text>
          <path d="M 32 90 Q 120 30 212 42" stroke="#1E3A5F" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M 32 90 Q 120 30 212 42" stroke="#FACC15" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
      );
      break;

    case 'archer-duel':
      scene = (
        <g>
          <rect width="240" height="120" fill="#E0F2FE" />
          <rect x="0" y="96" width="240" height="24" fill="#2E6F40" />
          <rect x="28" y="72" width="28" height="24" fill="#7C4A2D" />
          <circle cx="42" cy="50" r="7" fill="#FFFDF8" stroke="#2E6F40" strokeWidth="2.5" />
          <line x1="42" y1="57" x2="42" y2="72" stroke="#2E6F40" strokeWidth="3" />
          <path d="M 52 50 Q 64 60 52 70" stroke="#9B6B0D" strokeWidth="2.5" fill="none" />
          <path d="M 60 56 Q 120 20 184 60" stroke="#C84B31" strokeWidth="2.5" strokeDasharray="5 3" fill="none" />
          <circle cx="192" cy="64" r="14" fill="#FFFDF8" stroke="#C84B31" strokeWidth="3" />
          <circle cx="192" cy="64" r="6" fill="#C84B31" />
        </g>
      );
      break;

    case 'lane-runner':
      scene = (
        <g>
          <rect width="240" height="120" fill="#2E6F40" />
          <rect x="46" y="0" width="148" height="120" fill="#475569" />
          <line x1="95" y1="0" x2="95" y2="120" stroke="#FACC15" strokeWidth="2.5" strokeDasharray="10 8" />
          <line x1="145" y1="0" x2="145" y2="120" stroke="#FACC15" strokeWidth="2.5" strokeDasharray="10 8" />
          <circle cx="71" cy="34" r="9" fill="#FACC15" stroke="#9B6B0D" strokeWidth="2" />
          <rect x="152" y="42" width="32" height="14" rx="4" fill="#C84B31" stroke="#FFFDF8" strokeWidth="1.5" />
          <circle cx="120" cy="88" r="13" fill="#38BDF8" stroke="#1E2433" strokeWidth="2" />
          <text x="120" y="93" textAnchor="middle" fontSize="14">🏃</text>
        </g>
      );
      break;

    case 'whack-mole':
      scene = (
        <g>
          <rect width="240" height="120" fill="#E8F3EB" />
          {[62, 120, 178].map((x, idx) => (
            <g key={x}>
              <ellipse cx={x} cy="80" rx="22" ry="12" fill="#7C4A2D" stroke="#1E2433" strokeWidth="2" />
              {idx === 1 && <text x={x} y="68" textAnchor="middle" fontSize="28">👹</text>}
              {idx === 2 && <text x={x} y="68" textAnchor="middle" fontSize="24">👑</text>}
            </g>
          ))}
        </g>
      );
      break;

    case 'slide-puzzle':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FAF7F0" />
          <g transform="translate(68,12)">
            <rect width="104" height="96" rx="8" fill="#5C3A21" />
            {[1, 2, 3, 4, 5, 6, 7, 8, 0].map((val, idx) => {
              const r = Math.floor(idx / 3);
              const c = idx % 3;
              if (val === 0) return null;
              return (
                <g key={val} transform={`translate(${8 + c * 30}, ${8 + r * 28})`}>
                  <rect width="26" height="24" rx="4" fill={val <= 3 ? '#E8F3EB' : '#FFFDF8'} />
                  <text x="13" y="17" textAnchor="middle" fontSize="13" fontWeight="900" fill="#1E3A5F">
                    {val}
                  </text>
                </g>
              );
            })}
          </g>
        </g>
      );
      break;

    case 'wordle-duel':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FFFDF8" />
          {[
            { ch: 'C', bg: '#2E6F40' },
            { ch: 'H', bg: '#2E6F40' },
            { ch: 'A', bg: '#D99B26' },
            { ch: 'Y', bg: '#64748B' },
            { ch: 'A', bg: '#2E6F40' },
          ].map((item, idx) => (
            <g key={idx} transform={`translate(${30 + idx * 36}, 40)`}>
              <rect width="32" height="36" rx="6" fill={item.bg} stroke="#1E2433" strokeWidth="2" />
              <text x="16" y="25" textAnchor="middle" fontSize="18" fontWeight="900" fill="#FFF">
                {item.ch}
              </text>
            </g>
          ))}
        </g>
      );
      break;

    case 'matchstick-nim':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FDF5E2" />
          {[48, 76, 104, 132, 160, 188].map((x, idx) => (
            <g key={x} transform={`translate(${x}, ${idx >= 4 ? 22 : 30})`}>
              <rect x="0" y="10" width="7" height="58" rx="2" fill="#DEB887" stroke="#8B5A2B" strokeWidth="1.5" />
              <circle cx="3.5" cy="8" r="6" fill={idx >= 4 ? '#FACC15' : '#C84B31'} stroke="#1E2433" strokeWidth="1.5" />
            </g>
          ))}
        </g>
      );
      break;

    case 'brick-breaker':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FFFDF8" />
          {[0, 1].map((r) =>
            [0, 1, 2, 3, 4].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={22 + c * 40}
                y={16 + r * 18}
                width="36"
                height="13"
                rx="3"
                fill={r === 0 ? '#C84B31' : '#2E6F40'}
              />
            ))
          )}
          <circle cx="128" cy="68" r="6.5" fill="#C84B31" stroke="#1E2433" strokeWidth="2" />
          <rect x="92" y="96" width="60" height="10" rx="5" fill="#1E3A5F" />
        </g>
      );
      break;

    case 'tower-stacker':
      scene = (
        <g>
          <rect width="240" height="120" fill="#EEF4FB" />
          <rect x="74" y="88" width="92" height="16" rx="3" fill="#2E6F40" stroke="#1E2433" strokeWidth="2" />
          <rect x="80" y="70" width="80" height="16" rx="3" fill="#1D4E89" stroke="#1E2433" strokeWidth="2" />
          <rect x="86" y="52" width="68" height="16" rx="3" fill="#D97706" stroke="#1E2433" strokeWidth="2" />
          <rect x="108" y="24" width="68" height="16" rx="3" fill="#C84B31" stroke="#1E2433" strokeWidth="2" />
        </g>
      );
      break;

    case 'kallan-aaru':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FDF5E2" />
          {[42, 96, 150].map((x, idx) => (
            <g key={x} transform={`translate(${x}, 24)`}>
              <rect width="46" height="68" rx="8" fill={idx === 1 ? '#1E2433' : '#FFFDF8'} stroke="#1E2433" strokeWidth="2.5" />
              <text x="23" y="42" textAnchor="middle" fontSize="18" fontWeight="900" fill={idx === 1 ? '#FACC15' : '#2E6F40'}>
                {idx === 1 ? '?' : '✓'}
              </text>
            </g>
          ))}
        </g>
      );
      break;

    case 'kappal-yuddham':
      scene = (
        <g>
          <rect width="240" height="120" fill="#DBEAFE" />
          <g transform="translate(52,14)">
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3, 4].map((c) => (
                <rect key={`${r}-${c}`} x={c * 26} y={r * 23} width="26" height="23" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.5" />
              ))
            )}
            <rect x="28" y="26" width="74" height="18" rx="8" fill="#475569" stroke="#1E2433" strokeWidth="2" />
            <circle cx="65" cy="35" r="5" fill="#EF4444" />
            <circle cx="117" cy="80" r="4" fill="#0284C7" />
          </g>
        </g>
      );
      break;

    case 'word-chain':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FAF7F0" />
          <rect x="22" y="38" width="58" height="32" rx="10" fill="#E8F3EB" stroke="#2E6F40" strokeWidth="2.5" />
          <text x="51" y="58" textAnchor="middle" fontSize="11" fontWeight="900" fill="#2E6F40">MANGO</text>
          <line x1="80" y1="54" x2="94" y2="54" stroke="#1E3A5F" strokeWidth="3" />
          <rect x="94" y="38" width="52" height="32" rx="10" fill="#EEF4FB" stroke="#1D4E89" strokeWidth="2.5" />
          <text x="120" y="58" textAnchor="middle" fontSize="11" fontWeight="900" fill="#1D4E89">OWL</text>
          <line x1="146" y1="54" x2="160" y2="54" stroke="#1E3A5F" strokeWidth="3" />
          <rect x="160" y="38" width="58" height="32" rx="10" fill="#FCEAEA" stroke="#C84B31" strokeWidth="2.5" />
          <text x="189" y="58" textAnchor="middle" fontSize="11" fontWeight="900" fill="#C84B31">LION</text>
        </g>
      );
      break;

    case 'memory-flip':
      scene = (
        <g>
          <rect width="240" height="120" fill="#E8F3EB" />
          <rect x="46" y="18" width="44" height="40" rx="8" fill="#FFFDF8" stroke="#2E6F40" strokeWidth="2.5" />
          <text x="68" y="45" textAnchor="middle" fontSize="22">☕</text>
          <rect x="98" y="18" width="44" height="40" rx="8" fill="#1E3A5F" stroke="#1E2433" strokeWidth="2.5" />
          <text x="120" y="45" textAnchor="middle" fontSize="16" fontWeight="bold" fill="#FACC15">?</text>
          <rect x="150" y="18" width="44" height="40" rx="8" fill="#FFFDF8" stroke="#2E6F40" strokeWidth="2.5" />
          <text x="172" y="45" textAnchor="middle" fontSize="22">☕</text>
          <rect x="98" y="64" width="44" height="40" rx="8" fill="#1E3A5F" stroke="#1E2433" strokeWidth="2.5" />
        </g>
      );
      break;

    case 'minesweeper-duel':
      scene = (
        <g>
          <rect width="240" height="120" fill="#E2E8F0" />
          <g transform="translate(64,14)">
            {[0, 1, 2].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect key={`${r}-${c}`} x={c * 28} y={r * 28} width="26" height="26" rx="4" fill={r === 1 && c === 2 ? '#FCEAEA' : '#FFFDF8'} stroke="#94A3B8" strokeWidth="1.5" />
              ))
            )}
            <text x="13" y="18" textAnchor="middle" fontSize="14" fontWeight="900" fill="#2563EB">1</text>
            <text x="41" y="18" textAnchor="middle" fontSize="14" fontWeight="900" fill="#16A34A">2</text>
            <text x="69" y="46" textAnchor="middle" fontSize="14">💣</text>
            <text x="97" y="46" textAnchor="middle" fontSize="14">🚩</text>
          </g>
        </g>
      );
      break;

    case 'thumb-war':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FDF5E2" />
          <circle cx="120" cy="60" r="46" fill="#FFFDF8" stroke="#1E2433" strokeWidth="3" strokeDasharray="6 4" />
          <rect x="52" y="44" width="44" height="24" rx="12" fill="#2E6F40" stroke="#1E2433" strokeWidth="2.5" />
          <rect x="144" y="44" width="44" height="24" rx="12" fill="#C84B31" stroke="#1E2433" strokeWidth="2.5" />
          <text x="120" y="65" textAnchor="middle" fontSize="22">💥</text>
        </g>
      );
      break;

    case 'ultimate-xo':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FAF7F0" />
          <g transform="translate(72,12)">
            <line x1="32" y1="0" x2="32" y2="96" stroke="#1E3A5F" strokeWidth="3.5" />
            <line x1="64" y1="0" x2="64" y2="96" stroke="#1E3A5F" strokeWidth="3.5" />
            <line x1="0" y1="32" x2="96" y2="32" stroke="#1E3A5F" strokeWidth="3.5" />
            <line x1="0" y1="64" x2="96" y2="64" stroke="#1E3A5F" strokeWidth="3.5" />
            <text x="16" y="23" textAnchor="middle" fontSize="20" fontWeight="900" fill="#C84B31">X</text>
            <text x="48" y="55" textAnchor="middle" fontSize="20" fontWeight="900" fill="#2E6F40">O</text>
            <text x="80" y="87" textAnchor="middle" fontSize="20" fontWeight="900" fill="#C84B31">X</text>
          </g>
        </g>
      );
      break;

    case 'ashtapadam':
      scene = (
        <g>
          <rect width="240" height="120" fill="#F3E5CE" />
          <g transform="translate(65,10)">
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect key={`${r}-${c}`} x={c * 26} y={r * 24} width="26" height="24" fill="#FFFDF8" stroke="#8B5A2B" strokeWidth="1.5" />
              ))
            )}
            <text x="39" y="42" textAnchor="middle" fontSize="14" fontWeight="bold" fill="#C84B31">×</text>
            <circle cx="13" cy="12" r="6" fill="#2E6F40" />
            <circle cx="91" cy="84" r="6" fill="#C84B31" />
          </g>
        </g>
      );
      break;

    case 'air-hockey':
      scene = (
        <g>
          <rect width="240" height="120" fill="#EFF6FF" />
          <rect x="20" y="14" width="200" height="92" rx="18" fill="#FFFDF8" stroke="#1D4E89" strokeWidth="4" />
          <line x1="120" y1="14" x2="120" y2="106" stroke="#EF4444" strokeWidth="2.5" />
          <circle cx="120" cy="60" r="18" fill="none" stroke="#EF4444" strokeWidth="2.5" />
          <circle cx="62" cy="60" r="12" fill="#2E6F40" stroke="#1E2433" strokeWidth="2.5" />
          <circle cx="178" cy="60" r="12" fill="#C84B31" stroke="#1E2433" strokeWidth="2.5" />
          <circle cx="106" cy="48" r="7" fill="#1E2433" />
        </g>
      );
      break;

    case 'snake-battle':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FFFDF8" />
          <path d="M 30 80 L 90 80 L 90 40 L 140 40" stroke="#2E6F40" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M 210 34 L 165 34 L 165 82" stroke="#C84B31" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="152" cy="62" r="7.5" fill="#EF4444" />
        </g>
      );
      break;

    case 'quiz-clash':
      scene = (
        <g>
          <rect width="240" height="120" fill="#EEF4FB" />
          <rect x="44" y="16" width="152" height="36" rx="8" fill="#1E3A5F" />
          <text x="120" y="39" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#FFF">? ? ?</text>
          <rect x="44" y="60" width="72" height="22" rx="6" fill="#2E6F40" />
          <rect x="124" y="60" width="72" height="22" rx="6" fill="#D97706" />
          <rect x="44" y="88" width="72" height="22" rx="6" fill="#C84B31" />
          <rect x="124" y="88" width="72" height="22" rx="6" fill="#7C3AED" />
        </g>
      );
      break;

    case 'oru-card':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FAF7F0" />
          <g transform="translate(56,22) rotate(-12)">
            <rect width="46" height="66" rx="8" fill="#EF4444" stroke="#1E2433" strokeWidth="2.5" />
            <text x="23" y="42" textAnchor="middle" fontSize="22" fontWeight="900" fill="#FFF">7</text>
          </g>
          <g transform="translate(96,18)">
            <rect width="46" height="66" rx="8" fill="#2E6F40" stroke="#1E2433" strokeWidth="2.5" />
            <text x="23" y="42" textAnchor="middle" fontSize="18" fontWeight="900" fill="#FFF">+2</text>
          </g>
          <g transform="translate(136,24) rotate(12)">
            <rect width="46" height="66" rx="8" fill="#EAB308" stroke="#1E2433" strokeWidth="2.5" />
            <text x="23" y="42" textAnchor="middle" fontSize="20" fontWeight="900" fill="#1E2433">🔄</text>
          </g>
        </g>
      );
      break;

    case 'anjamkallu':
      scene = (
        <g>
          <rect width="240" height="120" fill="#F5E7CE" />
          <circle cx="120" cy="30" r="10" fill="#64748B" stroke="#1E2433" strokeWidth="2" />
          <path d="M 120 44 L 120 68" stroke="#C84B31" strokeWidth="2" strokeDasharray="4 3" />
          {[68, 102, 138, 172].map((x) => (
            <circle key={x} cx={x} cy="92" r="9" fill="#94A3B8" stroke="#1E2433" strokeWidth="2" />
          ))}
        </g>
      );
      break;

    case 'thayam-sprint':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FDF5E2" />
          <rect x="64" y="16" width="112" height="88" rx="10" fill="#FFFDF8" stroke="#9B6B0D" strokeWidth="2.5" />
          {[36, 56, 76, 96].map((y, i) => (
            <rect key={y} x="82" y={y} width="76" height="10" rx="4" fill={i % 2 === 0 ? '#8B5A2B' : '#DEB887'} stroke="#1E2433" strokeWidth="1.5" />
          ))}
        </g>
      );
      break;

    case 'tile-2048-duel':
      scene = (
        <g>
          <rect width="240" height="120" fill="#BBADA0" />
          <rect x="52" y="16" width="64" height="40" rx="6" fill="#F2B179" />
          <text x="84" y="42" textAnchor="middle" fontSize="18" fontWeight="900" fill="#FFF">64</text>
          <rect x="124" y="16" width="64" height="40" rx="6" fill="#EDC22E" />
          <text x="156" y="42" textAnchor="middle" fontSize="16" fontWeight="900" fill="#FFF">2048</text>
          <rect x="52" y="64" width="64" height="40" rx="6" fill="#EEE4DA" />
          <text x="84" y="90" textAnchor="middle" fontSize="18" fontWeight="900" fill="#776E65">16</text>
          <rect x="124" y="64" width="64" height="40" rx="6" fill="#F67C5F" />
          <text x="156" y="90" textAnchor="middle" fontSize="18" fontWeight="900" fill="#FFF">512</text>
        </g>
      );
      break;

    case 'word-search-race':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FAF7F0" />
          <g transform="translate(56,14)">
            <line x1="16" y1="16" x2="112" y2="82" stroke="#86EFAC" strokeWidth="16" strokeLinecap="round" />
            {[
              ['K', 'P', 'R', 'M'],
              ['A', 'O', 'T', 'Q'],
              ['B', 'L', 'C', 'H'],
              ['Z', 'W', 'S', 'I'],
            ].map((row, r) =>
              row.map((ch, c) => (
                <text key={`${r}-${c}`} x={18 + c * 30} y={22 + r * 22} textAnchor="middle" fontSize="15" fontWeight="900" fill="#1E3A5F">
                  {ch}
                </text>
              ))
            )}
          </g>
        </g>
      );
      break;

    case 'rps-royale':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FCEAEA" />
          <rect x="34" y="28" width="50" height="64" rx="10" fill="#FFFDF8" stroke="#1E3A5F" strokeWidth="2.5" />
          <text x="59" y="68" textAnchor="middle" fontSize="26">🪨</text>
          <rect x="95" y="22" width="50" height="64" rx="10" fill="#FFFDF8" stroke="#2E6F40" strokeWidth="2.5" />
          <text x="120" y="62" textAnchor="middle" fontSize="26">📄</text>
          <rect x="156" y="28" width="50" height="64" rx="10" fill="#FFFDF8" stroke="#C84B31" strokeWidth="2.5" />
          <text x="181" y="68" textAnchor="middle" fontSize="26">✂️</text>
        </g>
      );
      break;

    case 'pattern-echo':
      scene = (
        <g>
          <rect width="240" height="120" fill="#1E2433" />
          <rect x="52" y="16" width="62" height="40" rx="10" fill="#4ADE80" />
          <rect x="124" y="16" width="62" height="40" rx="10" fill="#C84B31" />
          <rect x="52" y="64" width="62" height="40" rx="10" fill="#D99B26" />
          <rect x="124" y="64" width="62" height="40" rx="10" fill="#1D4ED8" />
        </g>
      );
      break;

    case 'hangman-rescue':
      scene = (
        <g>
          <rect width="240" height="120" fill="#E8F3EB" />
          <path d="M 88 104 Q 82 64 94 34" stroke="#7C4A2D" strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d="M 94 34 Q 60 22 46 38" stroke="#2E6F40" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M 94 34 Q 126 22 140 38" stroke="#2E6F40" strokeWidth="6" fill="none" strokeLinecap="round" />
          <circle cx="88" cy="40" r="6" fill="#6B3E26" />
          <circle cx="101" cy="42" r="6" fill="#6B3E26" />
          <text x="166" y="74" textAnchor="middle" fontSize="18" fontWeight="900" fill="#1E3A5F">_ O _</text>
        </g>
      );
      break;

    case 'pambum-koniyum':
      scene = (
        <g>
          <rect width="240" height="120" fill="#F5EEDC" />
          {[0, 1, 2, 3, 4].map((c) => (
            <rect
              key={c}
              x={24 + c * 38}
              y={16}
              width="38"
              height="88"
              fill={c % 2 === 0 ? '#FFFDF8' : '#E8F3EB'}
              stroke="#1E2433"
              strokeOpacity="0.18"
            />
          ))}
          <line x1="56" y1="96" x2="94" y2="26" stroke="#7C4A2D" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="70" y1="96" x2="108" y2="26" stroke="#7C4A2D" strokeWidth="3.5" strokeLinecap="round" />
          {[0.25, 0.5, 0.75].map((t) => (
            <line
              key={t}
              x1={56 + 38 * t}
              y1={96 - 70 * t}
              x2={70 + 38 * t}
              y2={96 - 70 * t}
              stroke="#B45309"
              strokeWidth="2.5"
            />
          ))}
          <path
            d="M 186 24 Q 144 46 172 64 T 148 98"
            fill="none"
            stroke="#D95D39"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="186" cy="24" r="6" fill="#D95D39" />
          <circle cx="44" cy="92" r="7" fill="#1D4E89" stroke="#FFFFFF" strokeWidth="2" />
          <text x="198" y="102" textAnchor="middle" fontSize="14" fontWeight="900" fill="#2E6F40">100</text>
        </g>
      );
      break;

    case 'bingo':
      scene = (
        <g>
          <rect width="240" height="120" fill="#FFFDF8" />
          <g transform="translate(58,12)">
            {[0, 1, 2, 3, 4].map((r) =>
              [0, 1, 2, 3, 4].map((c) => {
                const crossed = (r === 1 && c !== 4) || (c === 2 && r !== 4);
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={c * 22}
                    y={r * 20}
                    width="22"
                    height="20"
                    fill={crossed ? '#E8F3EB' : '#FAF7F0'}
                    stroke="#94A3B8"
                    strokeWidth="1.2"
                  />
                );
              })
            )}
            <line x1="8" y1="30" x2="86" y2="30" stroke="#C84B31" strokeWidth="3" strokeLinecap="round" />
            <line x1="55" y1="8" x2="55" y2="92" stroke="#C84B31" strokeWidth="3" strokeLinecap="round" />
            <text x="99" y="20" textAnchor="middle" fontSize="11" fontWeight="900" fill="#2E6F40">B</text>
            <text x="99" y="36" textAnchor="middle" fontSize="11" fontWeight="900" fill="#2E6F40">I</text>
            <text x="99" y="52" textAnchor="middle" fontSize="11" fontWeight="900" fill="#2E6F40">N</text>
            <text x="99" y="68" textAnchor="middle" fontSize="11" fontWeight="900" fill="#2E6F40">G</text>
            <text x="99" y="84" textAnchor="middle" fontSize="11" fontWeight="900" fill="#2E6F40">O</text>
          </g>
        </g>
      );
      break;

    case 'quick-math':
      scene = (
        <g>
          <rect width="240" height="120" fill="#EEF4FB" />
          <rect x="34" y="20" width="172" height="40" rx="8" fill="#FFFDF8" stroke="#1E3A5F" strokeWidth="2.5" />
          <text x="120" y="46" textAnchor="middle" fontSize="18" fontWeight="900" fill="#1E3A5F">12 × 7 = ?</text>
          <rect x="48" y="68" width="66" height="32" rx="8" fill="#E8F3EB" stroke="#2E6F40" strokeWidth="2" />
          <text x="81" y="89" textAnchor="middle" fontSize="14" fontWeight="900" fill="#2E6F40">84</text>
          <rect x="126" y="68" width="66" height="32" rx="8" fill="#FFFDF8" stroke="#CBD5E1" strokeWidth="2" />
          <text x="159" y="89" textAnchor="middle" fontSize="14" fontWeight="900" fill="#64748B">72</text>
        </g>
      );
      break;

    default:
      scene = (
        <g>
          <rect width="240" height="120" fill={badgeBg} />
          <circle cx="120" cy="60" r="40" fill="#FFFDF8" stroke={accentColor} strokeWidth="4" />
          <text x="120" y="72" textAnchor="middle" fontSize="38">
            {icon}
          </text>
        </g>
      );
      break;
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border-2 border-[#1E2433]/15 bg-[#FAF7F0] ${
        compact ? 'aspect-[4/3]' : 'aspect-[2/1]'
      }`}
    >
      <svg
        viewBox="0 0 240 120"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        aria-hidden="true"
      >
        {scene}
      </svg>
    </div>
  );
}
