import { Clock, Globe, Settings, Smartphone, Volume2, VolumeX, X } from 'lucide-react';
import { useSettings, type AppLanguage, type DefaultTurnTimerPref } from '../../context/SettingsContext';
import { useSound } from '../../context/SoundContext';

export function SettingsModal() {
  const { settings, settingsOpen, closeSettings, updateSettings } = useSettings();
  const { sound } = useSound();

  if (!settingsOpen) return null;

  const isMl = settings.language === 'ml';

  const handleLang = (lang: AppLanguage) => {
    sound.playPop();
    updateSettings({ language: lang });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/55 p-4 backdrop-blur-xs">
      <div className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_10px_0_#1E2433] sm:p-6">
        <button
          type="button"
          onClick={() => {
            sound.playPop();
            closeSettings();
          }}
          aria-label="Close settings"
          className="absolute right-4 top-4 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] p-2 text-[#1E2433]/70 hover:text-[#1E2433]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2E6F40]">
          <Settings className="h-3.5 w-3.5" />
          Matrix Games Preferences
        </div>
        <h2 className="font-display mt-1 text-2xl font-bold text-[#1E2433]">
          {isMl ? 'സെറ്റിംഗ്സ് (Settings)' : 'Global Settings'}
        </h2>
        <p className="text-xs text-[#1E2433]/65">
          {isMl
            ? 'ഭാഷ, ശബ്ദം, ടൈമർ എന്നിവ നിങ്ങളുടെ ഇഷ്ടാനുസരണം ക്രമീകരിക്കാം.'
            : 'Customize language, sound effects, vibration, and default turn timers.'}
        </p>

        <div className="mt-5 space-y-5">
          {/* Language Selector */}
          <div className="space-y-2 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/75">
              <Globe className="h-3.5 w-3.5 text-[#1D4E89]" />
              {isMl ? 'ഭാഷ തിരഞ്ഞെടുക്കൂ (Language)' : 'App Language'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleLang('ml')}
                className={`min-h-[48px] rounded-xl border-2 px-3 py-2 text-left transition ${
                  settings.language === 'ml'
                    ? 'border-[#1E2433] bg-[#E8F3EB] text-[#2E6F40] shadow-xs'
                    : 'border-[#1E2433]/10 bg-white text-[#1E2433]/70'
                }`}
              >
                <div className="font-ml text-sm font-extrabold">മലയാളം</div>
                <div className="text-[10px] font-semibold opacity-75">Default UI</div>
              </button>
              <button
                type="button"
                onClick={() => handleLang('en')}
                className={`min-h-[48px] rounded-xl border-2 px-3 py-2 text-left transition ${
                  settings.language === 'en'
                    ? 'border-[#1E2433] bg-[#EEF4FB] text-[#1D4E89] shadow-xs'
                    : 'border-[#1E2433]/10 bg-white text-[#1E2433]/70'
                }`}
              >
                <div className="font-display text-sm font-extrabold">English</div>
                <div className="text-[10px] font-semibold opacity-75">English UI</div>
              </button>
            </div>
          </div>

          {/* Sound & Audio */}
          <div className="space-y-3 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/75">
                {settings.soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-[#2E6F40]" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-[#D95D39]" />
                )}
                {isMl ? 'ശബ്ദവും വൈബ്രേഷനും' : 'Sound & Haptics'}
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = !settings.soundEnabled;
                  updateSettings({ soundEnabled: next });
                  if (next) {
                    sound.setMuted(false);
                    sound.playPop();
                  }
                }}
                className={`min-h-[36px] rounded-full border px-3 text-xs font-bold transition ${
                  settings.soundEnabled
                    ? 'border-[#2E6F40]/40 bg-[#E8F3EB] text-[#2E6F40]'
                    : 'border-[#D95D39]/40 bg-[#FCECE7] text-[#D95D39]'
                }`}
              >
                {settings.soundEnabled ? (isMl ? 'ശബ്ദം: ON' : 'Sound: ON') : isMl ? 'മ്യൂട്ട്: OFF' : 'Muted'}
              </button>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs font-bold text-[#1E2433]">
                <span>{isMl ? 'വോളിയം (SFX Volume)' : 'SFX Volume'}</span>
                <span className="font-mono text-[#2E6F40]">{settings.sfxVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.sfxVolume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateSettings({ sfxVolume: v, soundEnabled: v > 0 });
                  sound.setVolume(v / 100);
                }}
                onPointerUp={() => sound.playPop()}
                className="h-3 w-full accent-[#2E6F40]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !settings.vibrationEnabled;
                updateSettings({ vibrationEnabled: next });
                if (next) sound.playPop();
              }}
              className={`flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                settings.vibrationEnabled
                  ? 'border-[#2E6F40]/35 bg-white text-[#2E6F40]'
                  : 'border-[#1E2433]/10 bg-white/60 text-[#1E2433]/60'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Smartphone className="h-4 w-4" />
                {isMl ? 'ടച്ച് വൈബ്രേഷൻ (Vibration)' : 'Touch Vibration'}
              </span>
              <span>{settings.vibrationEnabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {/* Default Turn Timer */}
          <div className="space-y-2 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/75">
              <Clock className="h-3.5 w-3.5 text-[#D95D39]" />
              {isMl ? 'ഡീഫോൾട്ട് ടേൺ ടൈമർ' : 'Default Turn Timer'}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['off', 15, 30, 45] as DefaultTurnTimerPref[]).map((opt) => (
                <button
                  key={String(opt)}
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    updateSettings({ defaultTurnTimer: opt });
                  }}
                  className={`min-h-[44px] rounded-xl border-2 text-xs font-extrabold transition ${
                    settings.defaultTurnTimer === opt
                      ? 'border-[#1E2433] bg-[#FDF5E2] text-[#9B6B0D]'
                      : 'border-[#1E2433]/10 bg-white text-[#1E2433]/70'
                  }`}
                >
                  {opt === 'off' ? (isMl ? 'ഓഫ്' : 'Off') : `${opt}s`}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playChitClaim();
              closeSettings();
            }}
            className="btn-tactile min-h-[48px] w-full rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-sm font-bold text-white"
          >
            {isMl ? 'സേവ് ചെയ്ത് തുടരുക' : 'Save & Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
