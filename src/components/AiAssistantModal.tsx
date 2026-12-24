import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { AiScenePatch, DeviceAiSettings } from '../types/previs';
import {
  checkPromptSceneScope,
  generateSceneViaServer,
} from '../utils/aiSceneService';
import {
  clearByokApiKey,
  loadByokApiKey,
  maskApiKey,
  saveByokApiKey,
} from '../utils/storage';

interface AiAssistantModalProps {
  settings: DeviceAiSettings;
  onUpdateSettings: (next: DeviceAiSettings) => void;
  onApplyPatch: (patch: AiScenePatch) => void;
  onClose: () => void;
}

interface HumanChallenge {
  question: string;
  answer: number;
  choices: number[];
}

function createHumanChallenge(): HumanChallenge {
  const a = Math.floor(Math.random() * 8) + 2;
  const b = Math.floor(Math.random() * 7) + 1;
  const answer = a + b;
  const wrong = new Set<number>([answer]);
  while (wrong.size < 4) {
    const delta = Math.floor(Math.random() * 7) - 3;
    if (answer + delta > 0) wrong.add(answer + delta);
  }
  const choices = Array.from(wrong).sort(() => Math.random() - 0.5);
  return {
    question: `Human Check: ${a} + ${b} =`,
    answer,
    choices,
  };
}

const SCENE_STARTERS: { label: string; prompt: string }[] = [
  {
    label: 'Noir Room',
    prompt:
      'B&W noir detective interrogation room with table, desk lamp, two actors sitting face to face, and a 50mm side camera',
  },
  {
    label: 'Apartment',
    prompt:
      'Sunlit apartment living room with sectional sofa, coffee table, plant, bookshelf, woman actor, and 35mm dolly camera',
  },
  {
    label: 'Night Street',
    prompt:
      'Rainy night downtown street with sports car, streetlight, brick walls, and low-angle 24mm cool-night camera',
  },
  {
    label: 'Podcast Stage',
    prompt:
      'Podcast studio stage with dual mics, armchairs, acoustic wall panels, key light, and two seated hosts',
  },
];

export const AiAssistantModal: React.FC<AiAssistantModalProps> = ({
  settings,
  onUpdateSettings,
  onApplyPatch,
  onClose,
}) => {
  const initialStoredKey = useMemo(() => loadByokApiKey(), []);
  const [storedKey, setStoredKey] = useState<string>(initialStoredKey?.key ?? '');
  const [keyStorageMode, setKeyStorageMode] = useState<'session' | 'local'>(
    initialStoredKey?.mode ?? settings.keyStorageMode ?? 'session'
  );
  const [keyInput, setKeyInput] = useState('');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [keyExpanded, setKeyExpanded] = useState(!initialStoredKey?.key);
  const [keyNotice, setKeyNotice] = useState<string | null>(null);

  const [isOver18, setIsOver18] = useState(settings.isOver18);
  const [acceptedTerms, setAcceptedTerms] = useState(settings.acceptedTerms);
  const [showTerms, setShowTerms] = useState(false);
  const [editingSetup, setEditingSetup] = useState(
    !(settings.isOver18 && settings.acceptedTerms)
  );

  const [prompt, setPrompt] = useState('');
  const [replaceScene, setReplaceScene] = useState(true);
  const [challenge, setChallenge] = useState<HumanChallenge>(() => createHumanChallenge());
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [humanVerified, setHumanVerified] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canSaveGate = useMemo(() => {
    return isOver18 && acceptedTerms;
  }, [isOver18, acceptedTerms]);

  const handleSaveKey = () => {
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setKeyNotice('Enter a Gemini API key to save on this device.');
      return;
    }
    if (trimmed.length < 15 || trimmed.length > 200 || /\s/.test(trimmed)) {
      setKeyNotice('That key format looks invalid. Paste the key with no spaces.');
      return;
    }
    saveByokApiKey(trimmed, keyStorageMode);
    setStoredKey(trimmed);
    setKeyInput('');
    setShowKeyInput(false);
    setKeyExpanded(false);
    onUpdateSettings({
      ...settings,
      isOver18,
      acceptedTerms,
      keyStorageMode,
    });
    setKeyNotice(
      keyStorageMode === 'local'
        ? 'Saved in this browser only. Remove it anytime.'
        : 'Saved for this tab session only. Clears automatically when closed.'
    );
    setErrorMsg(null);
  };

  const handleRemoveKey = () => {
    clearByokApiKey();
    setStoredKey('');
    setKeyInput('');
    setKeyNotice('Your API key was removed from this device.');
  };

  const handleSwitchStorageMode = (mode: 'session' | 'local') => {
    setKeyStorageMode(mode);
    if (storedKey) {
      saveByokApiKey(storedKey, mode);
      setKeyNotice(
        mode === 'local'
          ? 'Moved to this browser storage (remembered).'
          : 'Moved to tab-only storage (clears when tab closes).'
      );
    }
    onUpdateSettings({
      ...settings,
      isOver18,
      acceptedTerms,
      keyStorageMode: mode,
    });
  };

  const handleSaveSetup = () => {
    if (!canSaveGate) return;
    onUpdateSettings({
      isOver18: true,
      acceptedTerms: true,
      acceptedAt: Date.now(),
      keyStorageMode,
    });
    setEditingSetup(false);
    setErrorMsg(null);
  };

  const handleChoicePick = (val: number) => {
    setSelectedChoice(val);
    if (val === challenge.answer) {
      setHumanVerified(true);
      setErrorMsg(null);
    } else {
      setHumanVerified(false);
      setErrorMsg('Answer did not match. Try the new check.');
      setChallenge(createHumanChallenge());
      setSelectedChoice(null);
    }
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!humanVerified) {
      setErrorMsg('Complete the Human Check first.');
      return;
    }

    const scopeCheck = checkPromptSceneScope(prompt);
    if (!scopeCheck.allowed) {
      setErrorMsg(scopeCheck.reason ?? 'Prompt blocked.');
      return;
    }

    setIsLoading(true);
    try {
      const effectiveKey = keyInput.trim() || storedKey || undefined;
      const patch = await generateSceneViaServer({
        prompt,
        replaceScene,
        apiKey: effectiveKey,
      });
      onApplyPatch(patch);
      setSuccessMsg(patch.summary);
      setHumanVerified(false);
      setSelectedChoice(null);
      setChallenge(createHumanChallenge());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const renderByokPanel = () => (
    <div className="st-well rounded-xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <KeyRound className="w-3.5 h-3.5 text-[#C85A17] dark:text-[#E07A2E] shrink-0" />
          <span className="text-[11px] font-semibold truncate">
            Your Gemini API Key (BYOK)
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {storedKey ? (
            <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-mono-tabular text-emerald-600 dark:text-emerald-400">
              {maskApiKey(storedKey)}
            </span>
          ) : (
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
              Optional
            </span>
          )}
          <button
            type="button"
            onClick={() => setKeyExpanded((v) => !v)}
            className="text-[10px] font-medium text-[#C85A17] dark:text-[#E07A2E] hover:underline cursor-pointer"
          >
            {keyExpanded ? 'Hide' : storedKey ? 'Manage' : 'Add Key'}
          </button>
        </div>
      </div>

      {keyExpanded && (
        <div className="space-y-2 pt-1.5 border-t border-[var(--st-border)]">
          <div className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Stored only on your own device and never saved in project files, rooms, or cookies. Sent only for the single AI request you trigger.{' '}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#C85A17] dark:text-[#E07A2E] underline"
            >
              Get a key
            </a>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <input
                type={showKeyInput ? 'text' : 'password'}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder={storedKey ? 'Paste new key to replace...' : 'AIza... (leave blank to use app server)'}
                className="w-full rounded-lg border border-[var(--st-border)] bg-white dark:bg-[#141518] px-2.5 py-1.5 pr-8 text-[11px] font-mono-tabular focus:outline-none focus:border-[#E07A2E]"
              />
              <button
                type="button"
                onClick={() => setShowKeyInput((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                aria-label={showKeyInput ? 'Hide API key' : 'Show API key'}
              >
                {showKeyInput ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <button
              type="button"
              onClick={handleSaveKey}
              className="st-pill-active rounded-lg px-3 py-1.5 text-[10px] font-semibold cursor-pointer shrink-0"
            >
              Save Key
            </button>
            {storedKey && (
              <button
                type="button"
                onClick={handleRemoveKey}
                className="st-tile rounded-lg p-1.5 text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                title="Remove saved API key from this device"
                aria-label="Remove saved API key"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSwitchStorageMode('session')}
                className={`rounded-md px-2 py-0.5 cursor-pointer ${
                  keyStorageMode === 'session' ? 'st-pill-active' : 'st-tile text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Clear on tab close
              </button>
              <button
                type="button"
                onClick={() => handleSwitchStorageMode('local')}
                className={`rounded-md px-2 py-0.5 cursor-pointer ${
                  keyStorageMode === 'local' ? 'st-pill-active' : 'st-tile text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Remember on device
              </button>
            </div>
            <span className="text-amber-600 dark:text-amber-400">
              Avoid saving on shared computers.
            </span>
          </div>
        </div>
      )}

      {keyNotice && (
        <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
          {keyNotice}
        </div>
      )}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={() => {
        if (!isLoading) onClose();
      }}
    >
      <div
        className="st-modal w-full max-w-lg rounded-2xl border overflow-hidden flex flex-col max-h-[88vh] text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--st-border)]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C85A17] dark:text-[#E07A2E]" />
            <h2 className="text-sm font-semibold">AI Scene Generator</h2>
          </div>
          <button
            onClick={onClose}
            className="st-tile rounded-lg p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
            aria-label="Close AI modal"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {renderByokPanel()}

          {editingSetup ? (
            <div className="space-y-3.5">
              <div className="st-well rounded-xl p-3 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                  <input
                    type="checkbox"
                    checked={isOver18}
                    onChange={(e) => setIsOver18(e.target.checked)}
                    className="accent-[#E07A2E]"
                  />
                  <span>I confirm I am 18 or older.</span>
                </label>

                <div className="flex items-start justify-between gap-2">
                  <label className="flex items-start gap-2 cursor-pointer text-[11px]">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 accent-[#E07A2E]"
                    />
                    <span>
                      I accept the Terms: 3D scene &amp; cast edits only (no UI edits).
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowTerms((s) => !s)}
                    className="text-[10px] font-medium text-[#C85A17] dark:text-[#E07A2E] hover:underline shrink-0 cursor-pointer"
                  >
                    {showTerms ? 'Hide' : 'Terms'}
                  </button>
                </div>

                {showTerms && (
                  <div className="pt-2 border-t border-[var(--st-border)] text-[10px] text-zinc-500 dark:text-zinc-400 space-y-1 leading-relaxed">
                    <p>1. Eligibility: You must be 18+ to use AI Scene generation.</p>
                    <p>2. Bring Your Own Key: Your personal key stays only on your device and is never stored on the server, in rooms, or in exports.</p>
                    <p>3. Scene-Only Scope: AI can place walls, props, actors, lighting, and cameras. Website UI and code changes are blocked.</p>
                    <p>4. Verification: Each generation requires passing the quick Human Check.</p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  disabled={!canSaveGate}
                  onClick={handleSaveSetup}
                  className="st-pill-active rounded-lg px-4 py-1.5 text-[11px] font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Continue
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="st-well rounded-xl px-3 py-2 flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    {storedKey ? 'Using your device key' : 'Using server key (if configured)'} · Scene-Only
                  </span>
                </div>
                <button
                  onClick={() => setEditingSetup(true)}
                  className="text-[10px] font-medium text-[#C85A17] dark:text-[#E07A2E] hover:underline cursor-pointer"
                >
                  Terms
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold">Scene Prompt</label>
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    3D sets &amp; cast only
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe room, props, actors, lighting, and camera..."
                  className="st-well w-full rounded-xl p-3 text-[11px] focus:outline-none focus:border-[#E07A2E]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {SCENE_STARTERS.map((s) => (
                    <button
                      key={s.label}
                      onClick={() => setPrompt(s.prompt)}
                      className="st-tile rounded-lg px-2.5 py-1 text-[10px] font-medium cursor-pointer"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReplaceScene(true)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
                    replaceScene ? 'st-pill-active' : 'st-tile'
                  }`}
                >
                  Replace Stage
                </button>
                <button
                  type="button"
                  onClick={() => setReplaceScene(false)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-medium cursor-pointer ${
                    !replaceScene ? 'st-pill-active' : 'st-tile'
                  }`}
                >
                  Add to Stage
                </button>
              </div>

              <div className="st-well rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {humanVerified ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <UserCheck className="w-4 h-4 text-[#C85A17] dark:text-[#E07A2E] shrink-0" />
                  )}
                  <span className="text-[11px] font-medium">
                    {humanVerified ? 'Human Check Passed' : challenge.question}
                  </span>
                </div>
                {!humanVerified && (
                  <div className="flex items-center gap-1.5">
                    {challenge.choices.map((c) => (
                      <button
                        key={c}
                        onClick={() => handleChoicePick(c)}
                        className={`w-8 h-7 rounded-lg text-[11px] font-mono-tabular font-semibold cursor-pointer ${
                          selectedChoice === c ? 'st-pill-active' : 'st-tile'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-2.5 flex items-start gap-2 text-[11px] text-red-600 dark:text-red-400">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 flex items-center gap-2 text-[11px] text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {!editingSetup && (
          <div className="px-5 py-3 border-t border-[var(--st-border)] flex items-center justify-end gap-2">
            <button
              onClick={onClose}
              className="st-tile rounded-lg px-3.5 py-1.5 text-[11px] font-medium cursor-pointer"
            >
              Close
            </button>
            <button
              disabled={isLoading || !humanVerified || !prompt.trim()}
              onClick={handleGenerate}
              className="st-pill-active flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-[11px] font-semibold disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isLoading ? 'Generating...' : 'Generate Scene'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
