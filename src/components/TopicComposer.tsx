import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  GitCompare,
  ImagePlus,
  Mic,
  MicOff,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  EXAMPLE_TOPICS,
  LANGUAGE_OPTIONS,
  LENGTH_OPTIONS,
  LEVEL_OPTIONS,
  pickRandomSurpriseTopic,
  THEME_OPTIONS,
  TONE_OPTIONS,
  type AnalogyTheme,
  type ExplanationLanguage,
  type ExplanationLength,
  type ExplanationTone,
  type ReadingLevel,
} from '../utils/explanation.ts';

export interface UploadedImageAsset {
  data: string;
  mimeType: string;
  previewUrl: string;
  name: string;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const COMPARE_EXAMPLES: ReadonlyArray<{ label: string; a: string; b: string }> = [
  { label: 'Stocks vs Mutual funds', a: 'Stocks', b: 'Mutual funds' },
  { label: 'Weather vs Climate', a: 'Weather', b: 'Climate' },
  { label: 'Bacteria vs Viruses', a: 'Bacteria', b: 'Viruses' },
  { label: 'RAM vs Storage', a: 'RAM', b: 'Storage' },
];

interface TopicComposerProps {
  topic: string;
  level: ReadingLevel;
  theme: AnalogyTheme;
  tone: ExplanationTone;
  length: ExplanationLength;
  language: ExplanationLanguage;
  compareMode: boolean;
  itemA: string;
  itemB: string;
  uploadedImage: UploadedImageAsset | null;
  isLoading: boolean;
  validationError: string | null;
  onTopicChange: (value: string) => void;
  onLevelChange: (level: ReadingLevel) => void;
  onThemeChange: (theme: AnalogyTheme) => void;
  onToneChange: (tone: ExplanationTone) => void;
  onLengthChange: (length: ExplanationLength) => void;
  onLanguageChange: (lang: ExplanationLanguage) => void;
  onCompareModeChange: (isCompare: boolean) => void;
  onItemAChange: (value: string) => void;
  onItemBChange: (value: string) => void;
  onImageChange: (image: UploadedImageAsset | null) => void;
  onSubmit: (overrideTopic?: string) => void;
  onCompareSubmit: (overrideA?: string, overrideB?: string) => void;
}

export function TopicComposer({
  topic,
  level,
  theme,
  tone,
  length,
  language,
  compareMode,
  itemA,
  itemB,
  uploadedImage,
  isLoading,
  validationError,
  onTopicChange,
  onLevelChange,
  onThemeChange,
  onToneChange,
  onLengthChange,
  onLanguageChange,
  onCompareModeChange,
  onItemAChange,
  onItemBChange,
  onImageChange,
  onSubmit,
  onCompareSubmit,
}: TopicComposerProps) {
  const activeLevel = LEVEL_OPTIONS.find((opt) => opt.value === level) ?? LEVEL_OPTIONS[1];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [showCustomize, setShowCustomize] = useState(true);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (compareMode) {
      onCompareSubmit();
    } else {
      onSubmit();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  };

  const handleSurpriseMe = () => {
    const surprise = pickRandomSurpriseTopic(topic);
    if (compareMode) {
      onCompareModeChange(false);
    }
    onTopicChange(surprise);
    onSubmit(surprise);
  };

  const handleVoiceToggle = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote('Voice typing is not supported in this browser. Try Chrome or Edge, or type below!');
      return;
    }

    setVoiceNote(null);
    const recognition = new SpeechRec();
    recognition.lang = language === 'Hindi' ? 'hi-IN' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const firstResult = event.results[0];
      const transcript = firstResult?.[0]?.transcript?.trim() ?? '';
      if (transcript) {
        if (compareMode) {
          onItemAChange(transcript);
        } else {
          onTopicChange(topic ? `${topic} ${transcript}` : transcript);
        }
      }
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setVoiceNote('Could not hear your microphone. Check mic permission or type your topic.');
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNote('Could not start microphone right now.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setVoiceNote('Please pick an image file (PNG, JPG, or WebP).');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setVoiceNote('Please choose an image smaller than 6 MB.');
      return;
    }

    setVoiceNote(null);
    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = resultStr.indexOf(',');
      if (commaIdx === -1) return;
      const base64Data = resultStr.slice(commaIdx + 1);
      onImageChange({
        data: base64Data,
        mimeType: file.type,
        previewUrl: resultStr,
        name: file.name,
      });
      if (compareMode) {
        onCompareModeChange(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <section
      aria-label="Ask about a topic"
      className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-5 sm:p-8 transition-colors"
    >
      <form onSubmit={handleFormSubmit} className="space-y-5" noValidate>
        {/* Top Row: Mode Switch + Reading Level */}
        <div className="space-y-2">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div
              role="group"
              aria-label="Mode selector"
              className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 self-start"
            >
              <button
                type="button"
                aria-pressed={!compareMode}
                disabled={isLoading}
                onClick={() => onCompareModeChange(false)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
                  !compareMode
                    ? 'bg-white dark:bg-slate-950 text-sky-700 dark:text-sky-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Explain a Topic</span>
              </button>
              <button
                type="button"
                aria-pressed={compareMode}
                disabled={isLoading}
                onClick={() => onCompareModeChange(true)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer ${
                  compareMode
                    ? 'bg-white dark:bg-slate-950 text-indigo-700 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Compare Two Things</span>
              </button>
            </div>

            <div
              role="group"
              aria-label="Explanation level"
              className="inline-flex flex-wrap sm:flex-nowrap items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 self-start md:self-auto gap-0.5"
            >
              {LEVEL_OPTIONS.map((option) => {
                const isSelected = option.value === level;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isLoading}
                    onClick={() => onLevelChange(option.value)}
                    className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      isSelected
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/60'
                    } disabled:opacity-60 disabled:cursor-not-allowed`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 md:text-right">
            {activeLevel.description}
          </p>
        </div>

        {/* Input Area */}
        {compareMode ? (
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-3 items-center">
            <div>
              <label
                htmlFor="compare-item-a"
                className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1"
              >
                First thing
              </label>
              <input
                id="compare-item-a"
                type="text"
                value={itemA}
                disabled={isLoading}
                onChange={(e) => onItemAChange(e.target.value)}
                placeholder="e.g., Stocks"
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-4 py-3.5 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <div className="text-center font-display font-extrabold text-sm text-indigo-600 dark:text-indigo-400 pt-4">
              VS
            </div>

            <div>
              <label
                htmlFor="compare-item-b"
                className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1"
              >
                Second thing
              </label>
              <input
                id="compare-item-b"
                type="text"
                value={itemB}
                disabled={isLoading}
                onChange={(e) => onItemBChange(e.target.value)}
                placeholder="e.g., Mutual funds"
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 px-4 py-3.5 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label htmlFor="topic-input" className="sr-only">
                What complicated topic would you like explained?
              </label>
              <textarea
                id="topic-input"
                name="topic"
                rows={3}
                value={topic}
                onChange={(e) => onTopicChange(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading}
                maxLength={2000}
                placeholder="Type any topic, paste tricky textbook text, or upload a diagram... (e.g., black holes, GST, vaccines)"
                aria-invalid={Boolean(validationError)}
                aria-describedby={validationError ? 'topic-validation-error' : undefined}
                className={`w-full rounded-2xl border bg-slate-50/70 dark:bg-slate-800/80 px-4 py-3.5 text-base sm:text-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-y min-h-[96px] transition-colors focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/30 ${
                  validationError
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:border-sky-500'
                } disabled:opacity-70`}
              />
            </div>

            {/* Uploaded Image Preview */}
            {uploadedImage ? (
              <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={uploadedImage.previewUrl}
                    alt={`Uploaded preview: ${uploadedImage.name}`}
                    className="w-14 h-14 rounded-xl object-cover border border-sky-200 dark:border-sky-700 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {uploadedImage.name}
                    </p>
                    <p className="text-xs text-sky-700 dark:text-sky-300">
                      Ready to explain this image simply!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Remove uploaded image"
                  onClick={() => onImageChange(null)}
                  className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : null}

            {/* Input Helper Toolbar: Voice, Image Upload, Surprise me, Customize toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={handleSurpriseMe}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-50 dark:bg-violet-950/60 hover:bg-violet-100 dark:hover:bg-violet-900/60 text-violet-900 dark:text-violet-200 border border-violet-200 dark:border-violet-800 text-xs sm:text-sm font-semibold transition-colors min-h-[40px] cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Surprise me</span>
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={handleVoiceToggle}
                aria-pressed={isListening}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors min-h-[40px] cursor-pointer whitespace-nowrap ${
                  isListening
                    ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                    : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Listening... (tap to stop)</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Speak topic</span>
                  </>
                )}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Upload an image or diagram to explain"
              />
              <button
                type="button"
                disabled={isLoading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold transition-colors min-h-[40px] cursor-pointer whitespace-nowrap"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Upload image</span>
              </button>

              <button
                type="button"
                aria-expanded={showCustomize}
                onClick={() => setShowCustomize((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold transition-colors min-h-[40px] cursor-pointer whitespace-nowrap ml-auto"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showCustomize ? 'Hide style options' : 'Customize style'}</span>
              </button>
            </div>
          </div>
        )}

        {validationError ? (
          <p
            id="topic-validation-error"
            role="alert"
            className="text-sm font-medium text-rose-600 dark:text-rose-400"
          >
            {validationError}
          </p>
        ) : null}

        {voiceNote ? (
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">{voiceNote}</p>
        ) : null}

        {/* Customization Bar: Theme, Tone, Length, Language */}
        {showCustomize ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1 pb-1 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label
                htmlFor="select-theme"
                className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1"
              >
                Analogy Theme
              </label>
              <select
                id="select-theme"
                value={theme}
                disabled={isLoading}
                onChange={(e) => onThemeChange(e.target.value as AnalogyTheme)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {THEME_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="select-tone"
                className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1"
              >
                Tone
              </label>
              <select
                id="select-tone"
                value={tone}
                disabled={isLoading}
                onChange={(e) => onToneChange(e.target.value as ExplanationTone)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {TONE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="select-length"
                className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1"
              >
                Length
              </label>
              <select
                id="select-length"
                value={length}
                disabled={isLoading || compareMode}
                onChange={(e) => onLengthChange(e.target.value as ExplanationLength)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-60"
              >
                {LENGTH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="select-language"
                className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1"
              >
                Language
              </label>
              <select
                id="select-language"
                value={language}
                disabled={isLoading}
                onChange={(e) => onLanguageChange(e.target.value as ExplanationLanguage)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}

        {/* Bottom Row: Example Chips + Submit */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2" aria-label="Example topics">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
              Try one:
            </span>
            {compareMode
              ? COMPARE_EXAMPLES.map((pair) => (
                  <button
                    key={pair.label}
                    type="button"
                    disabled={isLoading}
                    onClick={() => {
                      onItemAChange(pair.a);
                      onItemBChange(pair.b);
                      onCompareSubmit(pair.a, pair.b);
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border border-indigo-200/80 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer disabled:opacity-60"
                  >
                    {pair.label}
                  </button>
                ))
              : EXAMPLE_TOPICS.map((example) => (
                  <button
                    key={example}
                    type="button"
                    disabled={isLoading}
                    onClick={() => onSubmit(example)}
                    className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {example}
                  </button>
                ))}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-white font-display font-bold text-base shadow-sm transition-all duration-150 whitespace-nowrap shrink-0 min-h-[48px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed ${
              compareMode
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : 'bg-sky-600 hover:bg-sky-700 active:scale-[0.99]'
            }`}
          >
            {compareMode ? (
              <>
                <GitCompare className="w-4 h-4" aria-hidden="true" />
                <span>{isLoading ? 'Comparing...' : 'Compare them!'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{isLoading ? 'Explaining...' : 'Explain it!'}</span>
              </>
            )}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
