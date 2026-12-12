import { create } from 'zustand';
import { COMMAND_BY_ID } from '../curriculum/commands';
import { CHALLENGE_MISSIONS } from '../curriculum/challenges/missions';
import { evaluateChallenge, type ChallengeEvaluation } from '../curriculum/challenges/evaluator';
import { LEARNING_TRACKS } from '../curriculum/lessons/tracks';
import { PRACTICE_DRILLS } from '../curriculum/practice/drills';
import { executeCommand } from '../engine/executeCommand';
import {
  createPullRequest,
  forkUpstreamRepository,
  mergePullRequest,
  reviewPullRequest,
} from '../engine/handlers/githubCollab';
import {
  getEffectiveStagingTree,
  recomputeWorkingStatuses,
} from '../engine/helpers';
import {
  cloneRepoState,
  createStarterPreset,
  type StarterPresetId,
} from '../engine/initialState';
import type {
  CommandExecutionResult,
  DangerConfirmation,
  GitRepoState,
  OutputSegment,
} from '../engine/types';
import { choreographEvents, type AnimationStep } from '../visualizer/animationChoreographer';
import { summarizeRepoState, type RepoStateSnapshotSummary } from '../visualizer/stateDiffSummary';

export type AppMode = 'learn' | 'practice' | 'challenge';
export type ThemeMode = 'dark' | 'light';
export type AnimationSpeed = 0.5 | 1 | 2 | 0; // 0 = instant

export interface TerminalEntry {
  id: string;
  kind: 'command' | OutputSegment['kind'];
  text: string;
  prompt?: string;
}

interface UndoFrame {
  repoState: GitRepoState;
  terminalLength: number;
  commandHistoryLength: number;
}

const STORAGE_KEY = 'gitvisuals-preferences-v1';

interface PersistedPrefs {
  theme: ThemeMode;
  animationSpeed: AnimationSpeed;
  requireDangerConfirm: boolean;
  completedCommands: string[];
  completedDrills: string[];
  challengeScores: Record<string, { score: number; stars: number }>;
}

function loadPrefs(): Partial<PersistedPrefs> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedPrefs>;
  } catch {
    return {};
  }
}

function savePrefs(prefs: PersistedPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors in private/restricted browsers
  }
}

function makeTerminalPrompt(state: GitRepoState): string {
  const branch = !state.initialized
    ? 'no-git'
    : state.head.type === 'symbolic'
      ? state.head.ref
      : `detached@${state.head.commitId}`;
  return `~/${state.repoName || 'project'} (${branch})$`;
}

let lineCounter = 1;
function mkLine(kind: TerminalEntry['kind'], text: string, prompt?: string): TerminalEntry {
  return { id: `term-${lineCounter++}`, kind, text, prompt };
}

export interface GitLabStoreState {
  // Mode & preferences
  mode: AppMode;
  theme: ThemeMode;
  animationSpeed: AnimationSpeed;
  requireDangerConfirm: boolean;
  showOrphanCommits: boolean;
  liveAnnouncement: string;

  // Repository & undo
  activePresetId: StarterPresetId;
  activeSetupCommands: string[];
  repoState: GitRepoState;
  undoStack: UndoFrame[];
  beforeSummary: RepoStateSnapshotSummary | null;
  afterSummary: RepoStateSnapshotSummary | null;

  // Terminal
  terminalEntries: TerminalEntry[];
  commandHistory: string[];
  awaitingCommitMessage: boolean;
  pendingConfirmation: DangerConfirmation | null;

  // Animations
  activeAnimation: AnimationStep | null;
  animationQueue: AnimationStep[];

  // Curriculum & mode state
  selectedCommandId: string;
  activeTrackId: string;
  activeTrackStepIndex: number;
  activeDrillId: string;
  practiceHintIndex: number;
  practiceFeedback: { passed: boolean; message: string } | null;
  activeChallengeId: string;
  challengeHintsUsed: number;
  challengeEvaluation: ChallengeEvaluation | null;
  completedCommands: string[];
  completedDrills: string[];
  challengeScores: Record<string, { score: number; stars: number }>;

  // Modals / active inspectors
  inspectedFilePath: string | null;
  inspectedCommitId: string | null;
  conflictModalPath: string | null;
  isGlossaryOpen: boolean;
  isGitVsGithubOpen: boolean;

  // Actions
  setMode: (mode: AppMode) => void;
  toggleTheme: () => void;
  setAnimationSpeed: (speed: AnimationSpeed) => void;
  setRequireDangerConfirm: (enabled: boolean) => void;
  setShowOrphanCommits: (show: boolean) => void;

  selectCommand: (commandId: string) => void;
  playCommandDemo: (commandId: string) => void;
  selectTrack: (trackId: string) => void;
  stepTrackForward: () => void;
  resetTrack: () => void;

  selectDrill: (drillId: string) => void;
  revealNextPracticeHint: () => void;

  selectChallenge: (challengeId: string) => void;
  evaluateActiveChallenge: () => void;
  useChallengeHint: () => void;

  runCommand: (rawInput: string, opts?: { bypassConfirmation?: boolean }) => void;
  submitCommitPromptMessage: (message: string) => void;
  cancelCommitPrompt: () => void;
  confirmPendingDangerCommand: () => void;
  cancelPendingDangerCommand: () => void;

  upsertWorkingFile: (path: string, content: string) => void;
  deleteWorkingFile: (path: string) => void;
  saveConflictResolution: (path: string, resolvedContent: string) => void;

  performGitHubFork: () => void;
  performCreatePullRequest: (title: string, sourceBranch: string, targetBranch?: string, desc?: string) => void;
  performReviewPullRequest: (prId: number, verdict: 'approved' | 'changes_requested', comment?: string) => void;
  performMergePullRequest: (prId: number, strategy?: 'merge' | 'squash') => void;

  undoLastStep: () => void;
  resetRepository: () => void;
  loadPreset: (presetId: StarterPresetId, setupCommands?: string[], banner?: string) => void;

  advanceAnimation: () => void;
  flushAnimations: () => void;

  setInspectedFile: (path: string | null) => void;
  setInspectedCommit: (commitId: string | null) => void;
  setConflictModalPath: (path: string | null) => void;
  setGlossaryOpen: (open: boolean) => void;
  setGitVsGithubOpen: (open: boolean) => void;
}

const initialPrefs = loadPrefs();
const initialRepo = createStarterPreset('starter-untracked');

function persistCurrentPrefs(state: GitLabStoreState) {
  savePrefs({
    theme: state.theme,
    animationSpeed: state.animationSpeed,
    requireDangerConfirm: state.requireDangerConfirm,
    completedCommands: state.completedCommands,
    completedDrills: state.completedDrills,
    challengeScores: state.challengeScores,
  });
}

function applyResultToStore(
  set: (partial: Partial<GitLabStoreState> | ((s: GitLabStoreState) => Partial<GitLabStoreState>)) => void,
  get: () => GitLabStoreState,
  result: CommandExecutionResult,
  displayCommand?: string,
) {
  const prev = get();
  const prompt = makeTerminalPrompt(prev.repoState);
  const newLines: TerminalEntry[] = [];
  if (displayCommand) {
    newLines.push(mkLine('command', displayCommand, prompt));
  }
  for (const seg of result.output) {
    newLines.push(mkLine(seg.kind, seg.text));
  }

  const nextCommandHistory = displayCommand
    ? [...prev.commandHistory, displayCommand]
    : prev.commandHistory;

  if (result.clearTerminal) {
    set({ terminalEntries: [] });
    return;
  }

  if (result.requiresConfirmation) {
    set({
      terminalEntries: [...prev.terminalEntries, ...newLines].slice(-500),
      pendingConfirmation: result.requiresConfirmation,
      liveAnnouncement: result.requiresConfirmation.title,
    });
    return;
  }

  if (result.needsCommitMessage) {
    set({
      terminalEntries: [...prev.terminalEntries, ...newLines].slice(-500),
      awaitingCommitMessage: true,
      liveAnnouncement: 'Enter a commit message in the terminal prompt.',
    });
    return;
  }

  const stateChanged = result.nextState !== prev.repoState;
  const steps = choreographEvents(result.events);
  const beforeSummary = stateChanged ? summarizeRepoState(prev.repoState) : prev.beforeSummary;
  const afterSummary = stateChanged ? summarizeRepoState(result.nextState) : prev.afterSummary;

  const nextUndoStack = stateChanged
    ? [
        ...prev.undoStack.slice(-49),
        {
          repoState: prev.repoState,
          terminalLength: prev.terminalEntries.length,
          commandHistoryLength: prev.commandHistory.length,
        },
      ]
    : prev.undoStack;

  let nextCompletedCommands = prev.completedCommands;
  if (result.ok && result.recognizedCommandId && !nextCompletedCommands.includes(result.recognizedCommandId)) {
    nextCompletedCommands = [...nextCompletedCommands, result.recognizedCommandId];
  }

  // Evaluate Practice Mode automatically if active
  let nextPracticeFeedback = prev.practiceFeedback;
  let nextCompletedDrills = prev.completedDrills;
  if (prev.mode === 'practice' && displayCommand) {
    const drill = PRACTICE_DRILLS.find((d) => d.id === prev.activeDrillId);
    if (drill) {
      const check = drill.evaluate(result.nextState, displayCommand, nextCommandHistory);
      if (check.passed) {
        nextPracticeFeedback = {
          passed: true,
          message: check.feedback ?? 'Drill completed cleanly.',
        };
        if (!nextCompletedDrills.includes(drill.id)) {
          nextCompletedDrills = [...nextCompletedDrills, drill.id];
        }
      } else {
        const matchedError = drill.commonErrors.find((ce) => ce.pattern.test(displayCommand));
        const msg =
          matchedError?.hint ??
          check.feedback ??
          (!result.ok ? result.output.find((o) => o.kind === 'hint')?.text : undefined) ??
          'Keep going—inspect the repository zones and adjust your next command.';
        nextPracticeFeedback = { passed: false, message: msg };
      }
    }
  }

  // Auto-open conflict modal only if conflict just emerged and user isn't already in one
  const conflictEvent = result.events.find((e) => e.type === 'MERGE_CONFLICT_DETECTED');
  const nextConflictModalPath =
    conflictEvent && conflictEvent.type === 'MERGE_CONFLICT_DETECTED'
      ? conflictEvent.conflictedPaths[0] ?? null
      : prev.conflictModalPath;

  const speed = prev.animationSpeed;
  const firstStep = speed === 0 ? null : steps[0] ?? null;
  const remainingSteps = speed === 0 ? [] : steps.slice(1);

  const announcement =
    steps[0]?.description ??
    result.output[0]?.text ??
    (result.ok ? 'Command completed.' : 'Command returned an error.');

  set((s) => {
    const updated: Partial<GitLabStoreState> = {
      repoState: result.nextState,
      undoStack: nextUndoStack,
      beforeSummary,
      afterSummary,
      terminalEntries: [...s.terminalEntries, ...newLines].slice(-500),
      commandHistory: nextCommandHistory,
      awaitingCommitMessage: false,
      pendingConfirmation: null,
      activeAnimation: firstStep,
      animationQueue: remainingSteps,
      completedCommands: nextCompletedCommands,
      completedDrills: nextCompletedDrills,
      practiceFeedback: nextPracticeFeedback,
      conflictModalPath: nextConflictModalPath,
      liveAnnouncement: announcement,
      selectedCommandId:
        result.recognizedCommandId && COMMAND_BY_ID[result.recognizedCommandId]
          ? result.recognizedCommandId
          : s.selectedCommandId,
    };
    if (
      nextCompletedCommands !== s.completedCommands ||
      nextCompletedDrills !== s.completedDrills
    ) {
      persistCurrentPrefs({ ...s, ...updated });
    }
    return updated;
  });
}

export const useGitLabStore = create<GitLabStoreState>((set, get) => ({
  mode: 'learn',
  theme: initialPrefs.theme ?? 'dark',
  animationSpeed: initialPrefs.animationSpeed ?? 1,
  requireDangerConfirm: initialPrefs.requireDangerConfirm ?? true,
  showOrphanCommits: true,
  liveAnnouncement: 'GitVisuals laboratory ready.',

  activePresetId: 'starter-untracked',
  activeSetupCommands: [],
  repoState: initialRepo,
  undoStack: [],
  beforeSummary: null,
  afterSummary: summarizeRepoState(initialRepo),

  terminalEntries: [],
  commandHistory: [],
  awaitingCommitMessage: false,
  pendingConfirmation: null,

  activeAnimation: null,
  animationQueue: [],

  selectedCommandId: 'git-add',
  activeTrackId: LEARNING_TRACKS[0].id,
  activeTrackStepIndex: 0,
  activeDrillId: PRACTICE_DRILLS[0].id,
  practiceHintIndex: 0,
  practiceFeedback: null,
  activeChallengeId: CHALLENGE_MISSIONS[0].id,
  challengeHintsUsed: 0,
  challengeEvaluation: null,
  completedCommands: initialPrefs.completedCommands ?? [],
  completedDrills: initialPrefs.completedDrills ?? [],
  challengeScores: initialPrefs.challengeScores ?? {},

  inspectedFilePath: null,
  inspectedCommitId: null,
  conflictModalPath: null,
  isGlossaryOpen: false,
  isGitVsGithubOpen: false,

  setMode: (mode) => {
    set({ mode });
    if (mode === 'practice') {
      get().selectDrill(get().activeDrillId);
    } else if (mode === 'challenge') {
      get().selectChallenge(get().activeChallengeId);
    }
  },

  toggleTheme: () =>
    set((s) => {
      const nextTheme: ThemeMode = s.theme === 'dark' ? 'light' : 'dark';
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', nextTheme);
      }
      const nextState = { ...s, theme: nextTheme };
      persistCurrentPrefs(nextState);
      return { theme: nextTheme };
    }),

  setAnimationSpeed: (animationSpeed) =>
    set((s) => {
      persistCurrentPrefs({ ...s, animationSpeed });
      return { animationSpeed };
    }),

  setRequireDangerConfirm: (requireDangerConfirm) =>
    set((s) => {
      persistCurrentPrefs({ ...s, requireDangerConfirm });
      return { requireDangerConfirm };
    }),

  setShowOrphanCommits: (showOrphanCommits) => set({ showOrphanCommits }),

  selectCommand: (commandId) => {
    if (COMMAND_BY_ID[commandId]) {
      set({ selectedCommandId: commandId });
    }
  },

  playCommandDemo: (commandId) => {
    const guide = COMMAND_BY_ID[commandId];
    if (!guide) return;

    get().loadPreset(
      guide.demo.presetId,
      guide.demo.setupCommands,
      `Loaded visual demo for ${guide.label}`,
    );
    set({ selectedCommandId: commandId });

    if (guide.demo.githubAction === 'fork') {
      get().performGitHubFork();
    } else if (guide.demo.githubAction === 'create-pr') {
      get().performCreatePullRequest('Fix broken docs header link', 'fix/navbar-link', 'main');
    } else if (guide.demo.githubAction === 'review-pr') {
      get().performCreatePullRequest('Fix broken docs header link', 'fix/navbar-link', 'main');
      get().performReviewPullRequest(1, 'approved', 'Clean fix—approved for merge.');
    } else if (guide.demo.githubAction === 'merge-pr') {
      get().performCreatePullRequest('Fix broken docs header link', 'fix/navbar-link', 'main');
      get().performReviewPullRequest(1, 'approved');
      get().performMergePullRequest(1, 'merge');
    } else {
      get().runCommand(guide.demo.runCommand, { bypassConfirmation: true });
    }
  },

  selectTrack: (trackId) => {
    const track = LEARNING_TRACKS.find((t) => t.id === trackId);
    if (!track) return;
    get().loadPreset(track.presetId, [], `Started guided track: ${track.title}`);
    set({
      mode: 'learn',
      activeTrackId: track.id,
      activeTrackStepIndex: 0,
    });
  },

  stepTrackForward: () => {
    const { activeTrackId, activeTrackStepIndex } = get();
    const track = LEARNING_TRACKS.find((t) => t.id === activeTrackId);
    if (!track) return;
    const step = track.steps[activeTrackStepIndex];
    if (!step) return;

    if (step.fileEdit) {
      get().upsertWorkingFile(step.fileEdit.path, step.fileEdit.content);
    } else if (step.command) {
      get().runCommand(step.command, { bypassConfirmation: true });
    } else if (step.githubAction === 'fork') {
      get().performGitHubFork();
    } else if (step.githubAction === 'create-pr') {
      get().performCreatePullRequest('Fix broken docs header link', 'fix/navbar-link', 'main');
    } else if (step.githubAction === 'review-pr') {
      get().performReviewPullRequest(1, 'approved');
    } else if (step.githubAction === 'merge-pr') {
      get().performMergePullRequest(1, 'merge');
    }

    if (activeTrackStepIndex < track.steps.length) {
      set({ activeTrackStepIndex: activeTrackStepIndex + 1 });
    }
  },

  resetTrack: () => {
    get().selectTrack(get().activeTrackId);
  },

  selectDrill: (drillId) => {
    const drill = PRACTICE_DRILLS.find((d) => d.id === drillId);
    if (!drill) return;
    get().loadPreset(drill.presetId, drill.setupCommands, `Practice drill loaded: ${drill.title}`);
    set({
      mode: 'practice',
      activeDrillId: drill.id,
      practiceHintIndex: 0,
      practiceFeedback: null,
    });
  },

  revealNextPracticeHint: () =>
    set((s) => ({
      practiceHintIndex: Math.min(2, s.practiceHintIndex + 1),
    })),

  selectChallenge: (challengeId) => {
    const mission = CHALLENGE_MISSIONS.find((m) => m.id === challengeId);
    if (!mission) return;
    get().loadPreset(mission.presetId, mission.setupCommands, `Challenge started: ${mission.title}`);
    set({
      mode: 'challenge',
      activeChallengeId: mission.id,
      challengeHintsUsed: 0,
      challengeEvaluation: null,
    });
  },

  evaluateActiveChallenge: () => {
    const { activeChallengeId, repoState, commandHistory, challengeHintsUsed } = get();
    const mission = CHALLENGE_MISSIONS.find((m) => m.id === activeChallengeId);
    if (!mission) return;

    const evaluation = evaluateChallenge(mission, repoState, commandHistory, challengeHintsUsed);
    set((s) => {
      const nextScores = { ...s.challengeScores };
      if (evaluation.passedAll) {
        const prevBest = nextScores[mission.id]?.score ?? 0;
        if (evaluation.score >= prevBest) {
          nextScores[mission.id] = { score: evaluation.score, stars: evaluation.stars };
        }
      }
      persistCurrentPrefs({ ...s, challengeScores: nextScores });
      return {
        challengeEvaluation: evaluation,
        challengeScores: nextScores,
        liveAnnouncement: evaluation.passedAll
          ? `Challenge passed with score ${evaluation.score} out of 100.`
          : `Challenge needs more steps: ${evaluation.score} out of 100.`,
      };
    });
  },

  useChallengeHint: () =>
    set((s) => ({ challengeHintsUsed: s.challengeHintsUsed + 1 })),

  runCommand: (rawInput, opts = {}) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;
    const state = get();
    const result = executeCommand(state.repoState, trimmed, {
      bypassConfirmation: !state.requireDangerConfirm || Boolean(opts.bypassConfirmation),
    });
    applyResultToStore(set, get, result, trimmed);
  },

  submitCommitPromptMessage: (message) => {
    const cleaned = message.trim();
    if (!cleaned) return;
    set({ awaitingCommitMessage: false });
    get().runCommand(`git commit -m "${cleaned.replace(/"/g, '\\"')}"`);
  },

  cancelCommitPrompt: () =>
    set((s) => ({
      awaitingCommitMessage: false,
      terminalEntries: [
        ...s.terminalEntries,
        mkLine('warning', 'Aborting commit due to empty commit message.'),
      ],
    })),

  confirmPendingDangerCommand: () => {
    const pending = get().pendingConfirmation;
    if (!pending) return;
    set({ pendingConfirmation: null });
    get().runCommand(pending.command, { bypassConfirmation: true });
  },

  cancelPendingDangerCommand: () =>
    set((s) => ({
      pendingConfirmation: null,
      terminalEntries: [
        ...s.terminalEntries,
        mkLine('info', 'Cancelled destructive command safely.'),
      ],
    })),

  upsertWorkingFile: (path, content) => {
    const cleanPath = path.trim();
    if (!cleanPath) return;
    const prev = get();
    const next = cloneRepoState(prev.repoState);
    const existed = Boolean(next.workingTree[cleanPath] && next.workingTree[cleanPath].status !== 'deleted');
    next.workingTree[cleanPath] = {
      path: cleanPath,
      content,
      status: existed ? 'modified' : 'untracked',
    };
    recomputeWorkingStatuses(next);

    const syntheticResult: CommandExecutionResult = {
      ok: true,
      nextState: next,
      output: [
        {
          kind: 'info',
          text: `${existed ? 'Updated' : 'Created'} ${cleanPath} in Working directory`,
        },
      ],
      events: [
        {
          type: 'FILES_CHANGED_IN_WORKING',
          paths: [cleanPath],
          action: existed ? 'edited' : 'created',
        },
      ],
    };
    applyResultToStore(set, get, syntheticResult);
  },

  deleteWorkingFile: (path) => {
    const prev = get();
    const next = cloneRepoState(prev.repoState);
    const indexTree = getEffectiveStagingTree(next);
    if (indexTree[path]) {
      next.workingTree[path] = {
        path,
        content: indexTree[path].content,
        status: 'deleted',
      };
    } else {
      delete next.workingTree[path];
    }
    recomputeWorkingStatuses(next);
    applyResultToStore(set, get, {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `Deleted ${path} from Working directory` }],
      events: [{ type: 'FILES_CHANGED_IN_WORKING', paths: [path], action: 'deleted' }],
    });
  },

  saveConflictResolution: (path, resolvedContent) => {
    const prev = get();
    const next = cloneRepoState(prev.repoState);
    const wf = next.workingTree[path];
    if (!wf) return;
    wf.content = resolvedContent;
    const stillHasMarkers =
      resolvedContent.includes('<<<<<<<') ||
      resolvedContent.includes('=======') ||
      resolvedContent.includes('>>>>>>>');

    applyResultToStore(set, get, {
      ok: true,
      nextState: next,
      output: [
        {
          kind: stillHasMarkers ? 'warning' : 'info',
          text: stillHasMarkers
            ? `Saved edits to ${path}, but conflict markers still remain.`
            : `Resolved markers in ${path}. Next run: git add ${path}`,
        },
      ],
      events: [{ type: 'FILES_CHANGED_IN_WORKING', paths: [path], action: 'edited' }],
    });
    set({ conflictModalPath: null });
  },

  performGitHubFork: () => {
    const res = forkUpstreamRepository(get().repoState, 'alex-learner');
    applyResultToStore(set, get, res);
  },

  performCreatePullRequest: (title, sourceBranch, targetBranch = 'main', description) => {
    const res = createPullRequest(get().repoState, {
      title,
      sourceBranch,
      targetBranch,
      description,
    });
    applyResultToStore(set, get, res);
  },

  performReviewPullRequest: (prId, verdict, comment) => {
    const res = reviewPullRequest(get().repoState, prId, verdict, comment);
    applyResultToStore(set, get, res);
  },

  performMergePullRequest: (prId, strategy = 'merge') => {
    const res = mergePullRequest(get().repoState, prId, strategy);
    applyResultToStore(set, get, res);
  },

  undoLastStep: () => {
    const prev = get();
    if (prev.undoStack.length === 0) return;
    const frame = prev.undoStack[prev.undoStack.length - 1];
    set({
      repoState: frame.repoState,
      undoStack: prev.undoStack.slice(0, -1),
      terminalEntries: [
        ...prev.terminalEntries.slice(0, frame.terminalLength),
        mkLine('info', 'Undid last simulator step.'),
      ],
      commandHistory: prev.commandHistory.slice(0, frame.commandHistoryLength),
      beforeSummary: null,
      afterSummary: summarizeRepoState(frame.repoState),
      activeAnimation: null,
      animationQueue: [],
      awaitingCommitMessage: false,
      pendingConfirmation: null,
      conflictModalPath: null,
      liveAnnouncement: 'Undid last repository change.',
    });
  },

  resetRepository: () => {
    const { activePresetId, activeSetupCommands } = get();
    get().loadPreset(activePresetId, activeSetupCommands, 'Repository reset to clean scenario start.');
  },

  loadPreset: (presetId, setupCommands = [], banner) => {
    let seeded = createStarterPreset(presetId);
    for (const cmd of setupCommands) {
      seeded = executeCommand(seeded, cmd, { bypassConfirmation: true }).nextState;
    }
    set({
      activePresetId: presetId,
      activeSetupCommands: setupCommands,
      repoState: seeded,
      undoStack: [],
      beforeSummary: null,
      afterSummary: summarizeRepoState(seeded),
      terminalEntries: banner ? [mkLine('info', banner)] : [],
      commandHistory: [],
      awaitingCommitMessage: false,
      pendingConfirmation: null,
      activeAnimation: null,
      animationQueue: [],
      inspectedFilePath: null,
      inspectedCommitId: null,
      conflictModalPath: null,
      challengeEvaluation: null,
      practiceFeedback: null,
      liveAnnouncement: banner ?? 'Loaded scenario preset.',
    });
  },

  advanceAnimation: () =>
    set((s) => {
      if (s.animationQueue.length === 0) {
        return { activeAnimation: null };
      }
      return {
        activeAnimation: s.animationQueue[0],
        animationQueue: s.animationQueue.slice(1),
      };
    }),

  flushAnimations: () => set({ activeAnimation: null, animationQueue: [] }),

  setInspectedFile: (inspectedFilePath) => set({ inspectedFilePath }),
  setInspectedCommit: (inspectedCommitId) => set({ inspectedCommitId }),
  setConflictModalPath: (conflictModalPath) => set({ conflictModalPath }),
  setGlossaryOpen: (isGlossaryOpen) => set({ isGlossaryOpen }),
  setGitVsGithubOpen: (isGitVsGithubOpen) => set({ isGitVsGithubOpen }),
}));
