import type { LearningTrack } from '../types';

export const LEARNING_TRACKS: LearningTrack[] = [
  {
    id: 'track-basics',
    title: 'Your first Git repository',
    category: 'basics',
    difficulty: 'beginner',
    summary: 'Turn a plain folder into a Git repo, inspect status, stage files, and record your first save point.',
    presetId: 'empty-uninitialized',
    steps: [
      {
        title: 'Initialize the repository',
        explanation: 'Create the hidden .git tracking database so Git starts watching this project folder.',
        command: 'git init',
      },
      {
        title: 'Check current status',
        explanation: 'Inspect which files exist in Working directory before staging anything.',
        command: 'git status',
      },
      {
        title: 'Stage all starter files',
        explanation: 'Move index.html and styles.css from Working directory into the Staging area.',
        command: 'git add .',
      },
      {
        title: 'Record the first commit',
        explanation: 'Seal the staged snapshot into Local repository as your first permanent save point.',
        command: 'git commit -m "Initial portfolio commit"',
      },
    ],
  },
  {
    id: 'track-files',
    title: 'Selective staging and file recovery',
    category: 'files',
    difficulty: 'beginner',
    summary: 'Stage one file at a time, rename tracked files cleanly, and unstage mistakes safely.',
    presetId: 'basic-history',
    steps: [
      {
        title: 'Edit styles.css in Working directory',
        explanation: 'Modify an existing tracked file to see [M] Modified appear in Working directory.',
        fileEdit: {
          path: 'styles.css',
          content: 'body {\n  font-family: sans-serif;\n  padding: 32px;\n}',
        },
      },
      {
        title: 'Stage only styles.css',
        explanation: 'Move styles.css into Staging area deliberately.',
        command: 'git add styles.css',
      },
      {
        title: 'Unstage safely with restore --staged',
        explanation: 'Pull styles.css out of Staging area while keeping your edited lines intact.',
        command: 'git restore --staged styles.css',
      },
      {
        title: 'Rename tracked file with git mv',
        explanation: 'Rename styles.css to theme.css and stage the move automatically.',
        command: 'git mv styles.css theme.css',
      },
    ],
  },
  {
    id: 'track-commits',
    title: 'Inspecting diffs and commit logs',
    category: 'commits',
    difficulty: 'beginner',
    summary: 'Compare line changes before committing and inspect commit history with git log and git show.',
    presetId: 'stash-ready',
    steps: [
      {
        title: 'Compare Working directory vs Index',
        explanation: 'Inspect exact + and - lines in styles.css before staging.',
        command: 'git diff',
      },
      {
        title: 'Stage styles.css and check staged diff',
        explanation: 'Once staged, git diff --staged compares Staging area against HEAD.',
        command: 'git add styles.css',
      },
      {
        title: 'Commit the style update',
        explanation: 'Save a clear milestone commit onto main.',
        command: 'git commit -m "Increase base body padding"',
      },
      {
        title: 'Read compact history',
        explanation: 'List commits from newest to oldest using --oneline.',
        command: 'git log --oneline',
      },
    ],
  },
  {
    id: 'track-branching',
    title: 'Branching, merging, and rebase',
    category: 'branching',
    difficulty: 'intermediate',
    summary: 'Create isolated feature branches, switch timelines, merge branches, and replay commits with rebase.',
    presetId: 'basic-history',
    steps: [
      {
        title: 'Create and switch onto feature/nav',
        explanation: 'Create a new branch pointer and glide HEAD onto it in one step.',
        command: 'git switch -c feature/nav',
      },
      {
        title: 'Add navigation file and commit',
        explanation: 'Build feature work without touching main.',
        command: 'touch nav.html',
      },
      {
        title: 'Stage and commit on feature/nav',
        explanation: 'Only feature/nav advances; main stays safely behind.',
        command: 'git add nav.html',
      },
      {
        title: 'Save feature commit',
        explanation: 'Watch feature/nav diverge cleanly in the Commit DAG.',
        command: 'git commit -m "Add navigation bar"',
      },
      {
        title: 'Return to main and merge',
        explanation: 'Switch HEAD back to main and integrate feature/nav.',
        command: 'git switch main',
      },
      {
        title: 'Fast-forward main to feature/nav',
        explanation: 'Slide main forward to include the feature commit.',
        command: 'git merge feature/nav',
      },
    ],
  },
  {
    id: 'track-remotes',
    title: 'Syncing with GitHub remotes',
    category: 'remote',
    difficulty: 'intermediate',
    summary: 'See the difference between git fetch (updates origin/*) and git pull (fetch + merge) before pushing.',
    presetId: 'remote-sync-ready',
    steps: [
      {
        title: 'Inspect connected remotes',
        explanation: 'Check the GitHub URL linked under the nickname origin.',
        command: 'git remote -v',
      },
      {
        title: 'Fetch without changing local main',
        explanation: 'Download remote commits into origin/main while leaving your branch and Working directory untouched.',
        command: 'git fetch origin',
      },
      {
        title: 'Pull to integrate changes locally',
        explanation: 'Merge origin/main into local main and update Working directory files.',
        command: 'git pull origin main',
      },
    ],
  },
  {
    id: 'track-undo',
    title: 'Safe undo, reset, and stash',
    category: 'undo',
    difficulty: 'caution',
    summary: 'Shelve uncommitted edits into stash, pop them back, and compare git reset vs git revert.',
    presetId: 'stash-ready',
    steps: [
      {
        title: 'Shelve edits with git stash',
        explanation: 'Move uncommitted styles.css edits into the Stash drawer cleanly.',
        command: 'git stash push -m "WIP padding"',
      },
      {
        title: 'Restore stashed work with pop',
        explanation: 'Bring stashed edits back into Working directory.',
        command: 'git stash pop',
      },
      {
        title: 'Safely undo last commit with revert',
        explanation: 'First restore clean tracked edits or stash, then observe revert adding an inverse commit.',
        command: 'git restore styles.css',
      },
      {
        title: 'Create inverse commit with git revert',
        explanation: 'Undo HEAD safely without rewriting existing commit history.',
        command: 'git revert HEAD',
      },
    ],
  },
  {
    id: 'track-collaboration',
    title: 'Open-source Fork and Pull Request',
    category: 'collaboration',
    difficulty: 'intermediate',
    summary: 'Walk through the complete GitHub collaboration loop from Fork to merged Pull Request.',
    presetId: 'github-collab-ready',
    steps: [
      {
        title: 'Fork upstream repository on GitHub',
        explanation: 'Create your personal fork (origin) linked to open-docs/docs-site (upstream).',
        githubAction: 'fork',
      },
      {
        title: 'Clone your fork locally',
        explanation: 'Download your fork to your workspace.',
        command: 'git clone https://github.com/alex-learner/docs-site.git',
      },
      {
        title: 'Create a dedicated feature branch',
        explanation: 'Keep main clean by branching before editing.',
        command: 'git switch -c fix/navbar-link',
      },
      {
        title: 'Fix navbar.html link',
        explanation: 'Update the broken link path from /doc to /docs.',
        fileEdit: {
          path: 'navbar.html',
          content: '<nav><a href="/docs">Docs</a></nav>',
        },
      },
      {
        title: 'Stage fixed file',
        explanation: 'Stage navbar.html for commit.',
        command: 'git add navbar.html',
      },
      {
        title: 'Commit fix locally',
        explanation: 'Save a clear commit on fix/navbar-link.',
        command: 'git commit -m "Fix broken docs navbar link"',
      },
      {
        title: 'Push feature branch to your fork',
        explanation: 'Upload fix/navbar-link to GitHub origin.',
        command: 'git push -u origin fix/navbar-link',
      },
      {
        title: 'Create Pull Request on GitHub',
        explanation: 'Open PR proposing fix/navbar-link into upstream/main.',
        githubAction: 'create-pr',
      },
      {
        title: 'Approve Pull Request in review',
        explanation: 'Simulate maintainer review approval.',
        githubAction: 'review-pr',
      },
      {
        title: 'Merge Pull Request into upstream',
        explanation: 'Merge the approved branch into upstream/main.',
        githubAction: 'merge-pr',
      },
    ],
  },
];
