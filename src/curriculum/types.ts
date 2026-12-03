import type { GitRepoState } from '../engine/types';
import type { StarterPresetId } from '../engine/initialState';

export type CategoryId =
  | 'basics'
  | 'files'
  | 'commits'
  | 'branching'
  | 'remote'
  | 'undo'
  | 'collaboration';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'caution';

export interface CommandMistake {
  mistake: string;
  explanation: string;
}

export interface CommandDemoConfig {
  presetId: StarterPresetId;
  setupCommands?: string[];
  runCommand: string;
  /** Optional GitHub UI action for Category 7 visual steps */
  githubAction?: 'fork' | 'create-pr' | 'review-pr' | 'merge-pr';
  /** Auto-approve confirmation for destructive demos when demonstrating safely */
  bypassConfirmation?: boolean;
}

export interface CommandGuide {
  id: string;
  command: string;
  label: string;
  category: CategoryId;
  difficulty: DifficultyLevel;
  syntax: string;
  analogy: string;
  plainEnglish: string;
  purpose: string;
  whenToUse: string;
  beforeState: string;
  afterState: string;
  exampleScenario: string;
  expectedOutput: string;
  commonMistakes: CommandMistake[];
  relatedCommands: string[];
  dangerWarning?: string;
  demo: CommandDemoConfig;
}

export interface CategoryMeta {
  id: CategoryId;
  title: string;
  description: string;
  difficulty: DifficultyLevel;
}

export interface LessonStep {
  title: string;
  explanation: string;
  command?: string;
  githubAction?: 'fork' | 'create-pr' | 'review-pr' | 'merge-pr';
  fileEdit?: { path: string; content: string };
}

export interface LearningTrack {
  id: string;
  title: string;
  category: CategoryId;
  difficulty: DifficultyLevel;
  summary: string;
  presetId: StarterPresetId;
  steps: LessonStep[];
}

export interface PracticeDrill {
  id: string;
  title: string;
  category: CategoryId;
  difficulty: DifficultyLevel;
  prompt: string;
  presetId: StarterPresetId;
  setupCommands?: string[];
  /** Returns null if satisfied, or helpful coaching message / null when waiting for next command */
  evaluate: (state: GitRepoState, lastRawCommand: string, commandHistory: string[]) => {
    passed: boolean;
    feedback?: string;
  };
  hints: [string, string];
  solutionCommand: string;
  commonErrors: Array<{ pattern: RegExp; hint: string }>;
}

export interface ChallengeAssertion {
  id: string;
  label: string;
  check: (state: GitRepoState) => boolean;
}

export interface ChallengeMission {
  id: string;
  title: string;
  difficulty: DifficultyLevel;
  summary: string;
  brief: string;
  presetId: StarterPresetId;
  setupCommands?: string[];
  parCommands: number;
  forbiddenPatterns?: Array<{ pattern: RegExp; reason: string }>;
  assertions: ChallengeAssertion[];
  explanationAfterPass: string;
}

export interface GlossaryTerm {
  term: string;
  plainEnglish: string;
  analogy: string;
  relatedCommand?: string;
}
