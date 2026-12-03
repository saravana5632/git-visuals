import { getActiveBranchName, getHeadCommitId, getStagedChanges } from '../../engine/helpers';
import type { PracticeDrill } from '../types';

export const PRACTICE_DRILLS: PracticeDrill[] = [
  {
    id: 'drill-init',
    title: 'Initialize a new repository',
    category: 'basics',
    difficulty: 'beginner',
    prompt: 'Initialize Git tracking in this uninitialized project folder.',
    presetId: 'empty-uninitialized',
    evaluate: (state) => ({
      passed: state.initialized,
      feedback: state.initialized
        ? 'Repository initialized cleanly with .git and HEAD -> main.'
        : 'The folder is still uninitialized.',
    }),
    hints: [
      'Use the Git command that turns an ordinary folder into a repository.',
      'Try typing: git init',
    ],
    solutionCommand: 'git init',
    commonErrors: [
      {
        pattern: /^git (status|add)/i,
        hint: 'Remember to run "git init" before staging or checking status in a brand new folder.',
      },
    ],
  },
  {
    id: 'drill-stage-one',
    title: 'Stage a single specific file',
    category: 'files',
    difficulty: 'beginner',
    prompt: 'Stage ONLY index.html into the Staging area while leaving styles.css unstaged.',
    presetId: 'starter-untracked',
    evaluate: (state) => {
      const staged = getStagedChanges(state).map((s) => s.path);
      const passed = staged.length === 1 && staged[0] === 'index.html';
      if (staged.includes('styles.css')) {
        return {
          passed: false,
          feedback: 'You staged styles.css too. Unstage it or use git add index.html specifically.',
        };
      }
      return {
        passed,
        feedback: passed ? 'Nice work—index.html is staged selectively.' : undefined,
      };
    },
    hints: [
      'Pass the single filename directly to git add instead of using ".".',
      'Try typing: git add index.html',
    ],
    solutionCommand: 'git add index.html',
    commonErrors: [
      {
        pattern: /^git add (\.|-A|--all)/i,
        hint: '"git add ." stages every file. Specify just "index.html" instead.',
      },
    ],
  },
  {
    id: 'drill-commit-m',
    title: 'Stage all files and record a commit',
    category: 'commits',
    difficulty: 'beginner',
    prompt: 'Stage all files in Working directory and record your first commit with a descriptive message.',
    presetId: 'starter-untracked',
    evaluate: (state) => {
      const headId = getHeadCommitId(state);
      const passed = Boolean(
        headId &&
          state.commits[headId]?.tree['index.html'] &&
          state.commits[headId]?.tree['styles.css'],
      );
      return {
        passed,
        feedback: passed ? 'Great—both files are sealed inside your first commit.' : undefined,
      };
    },
    hints: [
      'First run "git add .", then commit using the -m flag.',
      'Run: git add .  followed by: git commit -m "Initial commit"',
    ],
    solutionCommand: 'git commit -m "Initial commit"',
    commonErrors: [
      {
        pattern: /^git commit(?!.*-m)/i,
        hint: 'Include -m "Your message" or enter a message in the commit prompt.',
      },
    ],
  },
  {
    id: 'drill-unstage',
    title: 'Unstage a file safely',
    category: 'files',
    difficulty: 'beginner',
    prompt: 'index.html was staged by mistake. Remove it from Staging area without deleting it from Working directory.',
    presetId: 'starter-untracked',
    setupCommands: ['git add index.html'],
    evaluate: (state) => {
      const staged = getStagedChanges(state);
      const wf = state.workingTree['index.html'];
      const passed = staged.length === 0 && Boolean(wf);
      return {
        passed,
        feedback: passed ? 'Cleanly unstaged index.html while keeping its Working directory file.' : undefined,
      };
    },
    hints: [
      'Use git restore with the flag that targets the Staging area.',
      'Try typing: git restore --staged index.html',
    ],
    solutionCommand: 'git restore --staged index.html',
    commonErrors: [
      {
        pattern: /^git rm/i,
        hint: 'git rm removes/deletes tracking; use "git restore --staged index.html" to simply unstage.',
      },
    ],
  },
  {
    id: 'drill-mv',
    title: 'Rename a tracked file with Git',
    category: 'files',
    difficulty: 'beginner',
    prompt: 'Rename styles.css to theme.css using Git and leave it staged.',
    presetId: 'basic-history',
    evaluate: (state) => {
      const passed = Boolean(
        state.workingTree['theme.css'] &&
          !state.workingTree['styles.css'] &&
          state.staging['theme.css'],
      );
      return {
        passed,
        feedback: passed ? 'Renamed styles.css to theme.css and staged it cleanly.' : undefined,
      };
    },
    hints: [
      'Git has a dedicated move/rename subcommand.',
      'Try typing: git mv styles.css theme.css',
    ],
    solutionCommand: 'git mv styles.css theme.css',
    commonErrors: [],
  },
  {
    id: 'drill-branch-switch',
    title: 'Create and switch to a new branch',
    category: 'branching',
    difficulty: 'intermediate',
    prompt: 'Create a new branch named feature/footer and make sure HEAD is switched onto it.',
    presetId: 'basic-history',
    evaluate: (state) => {
      const active = getActiveBranchName(state);
      const passed = active === 'feature/footer' && Boolean(state.branches['feature/footer']);
      return {
        passed,
        feedback: passed ? 'HEAD is now active on feature/footer.' : undefined,
      };
    },
    hints: [
      'Use git switch -c <branch> (or git branch <name> followed by git switch <name>).',
      'Try typing: git switch -c feature/footer',
    ],
    solutionCommand: 'git switch -c feature/footer',
    commonErrors: [
      {
        pattern: /^git branch feature\/footer$/i,
        hint: 'Good start—git branch created the pointer, now move HEAD with "git switch feature/footer".',
      },
    ],
  },
  {
    id: 'drill-merge-ff',
    title: 'Merge a finished branch into main',
    category: 'branching',
    difficulty: 'intermediate',
    prompt: 'You are on main. Merge feature/contact into main and then delete feature/contact with -d.',
    presetId: 'branch-merge-ready',
    evaluate: (state) => {
      const hasContact = Boolean(state.workingTree['contact.html']);
      const deletedBranch = !state.branches['feature/contact'];
      const passed = getActiveBranchName(state) === 'main' && hasContact && deletedBranch;
      if (hasContact && !deletedBranch) {
        return {
          passed: false,
          feedback: 'Merged contact.html! Now clean up by deleting feature/contact with "git branch -d feature/contact".',
        };
      }
      return {
        passed,
        feedback: passed ? 'Merged feature/contact cleanly into main and deleted the old branch.' : undefined,
      };
    },
    hints: [
      'First run "git merge feature/contact", then delete the merged branch with "git branch -d".',
      'Run: git merge feature/contact  then  git branch -d feature/contact',
    ],
    solutionCommand: 'git merge feature/contact',
    commonErrors: [],
  },
  {
    id: 'drill-stash',
    title: 'Shelve uncommitted edits temporarily',
    category: 'undo',
    difficulty: 'intermediate',
    prompt: 'Save the uncommitted edits in styles.css into the Stash stack so Working directory tracked files become clean.',
    presetId: 'stash-ready',
    evaluate: (state) => {
      const passed =
        state.stashes.length >= 1 && state.workingTree['styles.css']?.status === 'clean';
      return {
        passed,
        feedback: passed ? 'Edits shelved safely in stash@{0}.' : undefined,
      };
    },
    hints: [
      'Use the Git command that puts dirty tracked edits into a temporary drawer.',
      'Try typing: git stash',
    ],
    solutionCommand: 'git stash',
    commonErrors: [
      {
        pattern: /^git restore/i,
        hint: 'git restore discards edits permanently—use "git stash" to save them for later.',
      },
    ],
  },
  {
    id: 'drill-fetch',
    title: 'Fetch remote updates without merging',
    category: 'remote',
    difficulty: 'intermediate',
    prompt: 'Download new commits from origin into origin/main WITHOUT advancing local main yet.',
    presetId: 'remote-sync-ready',
    evaluate: (state) => {
      const remoteTip = state.remotes.origin?.branches.main;
      const trackingSynced = Boolean(remoteTip && state.remoteTracking['origin/main'] === remoteTip);
      const localUnchanged = state.branches.main !== remoteTip;
      if (trackingSynced && !localUnchanged) {
        return {
          passed: false,
          feedback: 'You ran git pull which merged immediately. Try Reset and use "git fetch origin" instead.',
        };
      }
      return {
        passed: trackingSynced && localUnchanged,
        feedback:
          trackingSynced && localUnchanged
            ? 'Fetched into origin/main while keeping local main untouched.'
            : undefined,
      };
    },
    hints: [
      'Use the command that downloads remote history without modifying local branches.',
      'Try typing: git fetch origin',
    ],
    solutionCommand: 'git fetch origin',
    commonErrors: [
      {
        pattern: /^git pull/i,
        hint: 'git pull merges immediately. This drill asks for "git fetch origin" to inspect updates first.',
      },
    ],
  },
  {
    id: 'drill-revert',
    title: 'Safely undo a pushed commit',
    category: 'undo',
    difficulty: 'caution',
    prompt: 'Create a new inverse commit that undoes the latest commit (HEAD) without deleting history.',
    presetId: 'basic-history',
    evaluate: (state) => {
      const headId = getHeadCommitId(state);
      const headCommit = headId ? state.commits[headId] : undefined;
      const passed = Boolean(headCommit?.isRevertOf);
      return {
        passed,
        feedback: passed
          ? `Created safe revert commit ${headId} without rewriting history.`
          : undefined,
      };
    },
    hints: [
      'Prefer history-preserving undo rather than git reset.',
      'Try typing: git revert HEAD',
    ],
    solutionCommand: 'git revert HEAD',
    commonErrors: [
      {
        pattern: /^git reset/i,
        hint: 'git reset rewrites branch history backward. Use "git revert HEAD" to add a safe undo commit.',
      },
    ],
  },
];
