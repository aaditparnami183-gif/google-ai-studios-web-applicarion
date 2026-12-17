import { Eye, Type, Volume2, VolumeX, X } from 'lucide-react';
import type { AccessibilitySettings } from '../types/play.ts';

interface AccessibilityModalProps {
  isOpen: boolean;
  settings: AccessibilitySettings;
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  onChange: (next: AccessibilitySettings) => void;
  onClose: () => void;
}

export function AccessibilityModal({
  isOpen,
  settings,
  playerName,
  onPlayerNameChange,
  onChange,
  onClose,
}: AccessibilityModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl w-full max-w-md p-6 space-y-5 animate-card-enter">
        <div className="flex items-center justify-between gap-4">
          <h2 id="a11y-modal-title" className="text-xl font-display font-bold text-slate-900 dark:text-slate-100">
            Reading &amp; Play Settings
          </h2>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="player-name-input" className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Explorer Nickname (for Leaderboard &amp; Challenges)
            </label>
            <input
              id="player-name-input"
              type="text"
              maxLength={24}
              value={playerName}
              onChange={(e) => onPlayerNameChange(e.target.value)}
              placeholder="Curious Explorer"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <button
            type="button"
            aria-pressed={settings.dyslexiaFont}
            onClick={() => onChange({ ...settings, dyslexiaFont: !settings.dyslexiaFont })}
            className={`w-full flex items-center justify-between p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
              settings.dyslexiaFont
                ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-300 dark:border-sky-700 text-sky-950 dark:text-sky-100'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <div className="flex items-center gap-3">
              <Type className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <div>
                <div className="text-sm font-bold">Dyslexia-Friendly Font</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">Uses Atkinson Hyperlegible + extra spacing</div>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
              {settings.dyslexiaFont ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={settings.highContrast}
            onClick={() => onChange({ ...settings, highContrast: !settings.highContrast })}
            className={`w-full flex items-center justify-between p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
              settings.highContrast
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <div className="flex items-center gap-3">
              <Eye className="w-5 h-5 shrink-0" aria-hidden="true" />
              <div>
                <div className="text-sm font-bold">High Contrast Mode</div>
                <div className="text-xs opacity-80">Stronger borders and dark crisp text</div>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white text-slate-900 border border-slate-300">
              {settings.highContrast ? 'ON' : 'OFF'}
            </span>
          </button>

          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 space-y-2.5">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Text Size</div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Text size">
              {(
                [
                  { id: 'normal', label: 'Normal' },
                  { id: 'large', label: 'Large' },
                  { id: 'xlarge', label: 'Extra Large' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={settings.textSize === opt.id}
                  onClick={() => onChange({ ...settings, textSize: opt.id })}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    settings.textSize === opt.id
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            aria-pressed={!settings.muted}
            onClick={() => onChange({ ...settings, muted: !settings.muted })}
            className="w-full flex items-center justify-between p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              {settings.muted ? (
                <VolumeX className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
              )}
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Game Sound Effects</div>
                <div className="text-xs text-slate-600 dark:text-slate-400">Chimes, ticks, and victory fanfare</div>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
              {settings.muted ? 'MUTED' : 'ON'}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold text-base cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
