import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Home, RotateCcw } from 'lucide-react';

interface GameErrorBoundaryProps {
  children: ReactNode;
  isMl?: boolean;
  onBackToLobby?: () => void;
  onLeaveRoom?: () => void;
}

interface GameErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Prevents any single game runtime error from crashing the whole Matrix Games app.
 */
export class GameErrorBoundary extends Component<
  GameErrorBoundaryProps,
  GameErrorBoundaryState
> {
  public state: GameErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): GameErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected game error',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MatrixGames GameErrorBoundary]', error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onBackToLobby?.();
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { isMl = true, onBackToLobby, onLeaveRoom } = this.props;

    return (
      <div className="mx-auto max-w-md rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_8px_0_#1E2433]">
        <span className="text-4xl">🩹</span>
        <h2 className="font-display mt-3 text-xl font-bold text-[#1E2433]">
          {isMl ? 'അയ്യോ! ഈ കളിയിൽ ചെറിയൊരു തകരാർ' : 'Oops! This round hit a snag'}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#1E2433]/70">
          {isMl
            ? 'പേടിക്കണ്ട — ആപ്പ് ക്രാഷ് ആകാതെ സുരക്ഷിതമാണ്. ലോബിയിലേക്കോ ഹോമിലേക്കോ മടങ്ങാം.'
            : 'No worries — the rest of Matrix Games is safe. Return to the lobby or home hub.'}
        </p>
        {this.state.errorMessage ? (
          <p className="mt-2 rounded-xl bg-[#FAF7F0] px-3 py-1.5 font-mono text-[11px] text-[#D95D39]">
            {this.state.errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          {onBackToLobby ? (
            <button
              type="button"
              onClick={this.handleReset}
              className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 py-2.5 font-display text-sm font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" />
              {isMl ? 'ലോബിയിലേക്ക്' : 'Back to Lobby'}
            </button>
          ) : null}
          {onLeaveRoom ? (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                onLeaveRoom();
              }}
              className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border-2 border-[#1E2433] bg-[#FAF7F0] px-5 py-2.5 font-display text-sm font-bold text-[#1E2433]"
            >
              <Home className="h-4 w-4" />
              {isMl ? 'ഹോം പേജിലേക്ക്' : 'Leave to Hub'}
            </button>
          ) : null}
        </div>
      </div>
    );
  }
}
