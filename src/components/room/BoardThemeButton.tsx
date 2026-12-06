import type { BoardThemeConfig, BoardThemeId } from '../../utils/boardThemes';

interface BoardThemeButtonProps {
  themeId: BoardThemeId;
  theme: BoardThemeConfig;
  onCycle: () => void;
}

export function BoardThemeButton({ themeId, theme, onCycle }: BoardThemeButtonProps) {
  return (
    <button
      type="button"
      data-testid="board-theme-btn"
      data-board-theme={themeId}
      onClick={onCycle}
      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 text-xs font-bold text-[#1E2433] transition active:scale-95"
      title="Change board theme"
    >
      🎨 <span className="hidden sm:inline">{theme.labelMl}</span>
    </button>
  );
}
