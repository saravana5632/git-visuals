import type { CategoryMeta, GlossaryTerm } from './types';

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    id: 'basics',
    title: 'Git basics',
    description: 'Set up Git, inspect repository status, and configure your author name.',
    difficulty: 'beginner',
  },
  {
    id: 'files',
    title: 'File management',
    description: 'Select files for your next save point, rename, remove, or restore them.',
    difficulty: 'beginner',
  },
  {
    id: 'commits',
    title: 'Commit management',
    description: 'Record permanent project snapshots, read history logs, and inspect diffs.',
    difficulty: 'beginner',
  },
  {
    id: 'branching',
    title: 'Branching',
    description: 'Develop features safely on separate timelines and merge or rebase them.',
    difficulty: 'intermediate',
  },
  {
    id: 'remote',
    title: 'Remote repository',
    description: 'Connect your local repository to GitHub to upload and download commits.',
    difficulty: 'intermediate',
  },
  {
    id: 'undo',
    title: 'Undo and recovery',
    description: 'Safely reverse mistakes, move branch pointers, or shelve unfinished work.',
    difficulty: 'caution',
  },
  {
    id: 'collaboration',
    title: 'Collaboration and GitHub',
    description: 'Practice the open-source Fork, Pull Request, Code Review, and Merge workflow.',
    difficulty: 'intermediate',
  },
];

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    term: 'Repository (Repo)',
    plainEnglish: 'A project folder tracked by Git, storing both your files and their complete change history.',
    analogy: 'A smart project binder that remembers every saved draft you ever created.',
    relatedCommand: 'git-init',
  },
  {
    term: 'Working directory',
    plainEnglish: 'The live folder on your computer where you create, edit, and delete files.',
    analogy: 'Your workbench desk where projects are actively spread out and edited.',
    relatedCommand: 'git-status',
  },
  {
    term: 'Staging area (Index)',
    plainEnglish: 'A preparation zone holding the exact file changes you want included in your next commit.',
    analogy: 'A shipping box where you pack finished items before sealing it shut.',
    relatedCommand: 'git-add',
  },
  {
    term: 'Commit',
    plainEnglish: 'A permanent, timestamped snapshot of your staged files identified by a short hash like a1b2c3d.',
    analogy: 'A save point in a video game that you can inspect or return to anytime.',
    relatedCommand: 'git-commit-m',
  },
  {
    term: 'Branch',
    plainEnglish: 'A lightweight movable label pointing to a commit, letting you build features in isolation.',
    analogy: 'An alternate timeline lane where you test new ideas without breaking the main project.',
    relatedCommand: 'git-branch',
  },
  {
    term: 'HEAD',
    plainEnglish: 'A pointer indicating which branch (or specific commit) you are currently viewing and working on.',
    analogy: 'A "You are here" pin on your repository map.',
    relatedCommand: 'git-switch',
  },
  {
    term: 'Remote repository',
    plainEnglish: 'A hosted copy of your repository stored on a server such as GitHub for backup and teamwork.',
    analogy: 'A shared cloud library where teammates upload and download project updates.',
    relatedCommand: 'git-remote-add',
  },
  {
    term: 'Merge conflict',
    plainEnglish: 'A pause during merge or rebase when two branches edited the exact same lines differently.',
    analogy: 'Two co-authors editing the same sentence on separate copies and asking you which wording to keep.',
    relatedCommand: 'git-merge',
  },
  {
    term: 'Stash',
    plainEnglish: 'A temporary shelf that stores uncommitted modifications so you can switch to a clean state.',
    analogy: 'Sliding messy desk papers into a labeled drawer so you can handle an urgent call.',
    relatedCommand: 'git-stash',
  },
  {
    term: 'Pull Request (PR)',
    plainEnglish: 'A GitHub proposal asking maintainers to review and merge your pushed branch into the target branch.',
    analogy: 'Submitting a reviewed draft folder for team feedback before publishing to the main manual.',
    relatedCommand: 'github-pr-create',
  },
];

export const GIT_VS_GITHUB_COMPARISON = [
  {
    aspect: 'What it is',
    git: 'Version control software running locally on your computer',
    github: 'Cloud hosting and team collaboration website built around Git',
  },
  {
    aspect: 'Where it runs',
    git: 'Inside your Working directory, Staging area, and Local repository (.git)',
    github: 'On remote GitHub servers (origin / upstream)',
  },
  {
    aspect: 'Internet needed?',
    git: 'No — init, add, commit, branch, merge, log, and stash all work offline',
    github: 'Yes — push, pull, fetch, clone, fork, and Pull Requests talk over the network',
  },
  {
    aspect: 'Key commands & actions',
    git: 'git init, git add, git commit, git branch, git merge, git rebase, git stash',
    github: 'git push, git pull, git fetch, git clone, Fork, Pull Request, Code Review',
  },
];
