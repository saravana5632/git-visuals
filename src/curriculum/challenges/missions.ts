import { getActiveBranchName, getHeadCommitId, getStagedChanges, getUnstagedFiles } from '../../engine/helpers';
import type { ChallengeMission } from '../types';

export const CHALLENGE_MISSIONS: ChallengeMission[] = [
  {
    id: 'challenge-first-save',
    title: 'Mission 1: First save point',
    difficulty: 'beginner',
    summary: 'Initialize a brand new repo, set author name, create README.md, and commit cleanly.',
    brief:
      'Start from an uninitialized workspace. Initialize Git, set your user.name config to anything non-empty, create a README.md file (via terminal or File Workbench), stage all files, and record your first commit.',
    presetId: 'empty-uninitialized',
    parCommands: 4,
    assertions: [
      {
        id: 'a1-init',
        label: 'Initialize Git repository',
        check: (s) => s.initialized,
      },
      {
        id: 'a2-readme',
        label: 'Create README.md and commit it',
        check: (s) => {
          const id = getHeadCommitId(s);
          return Boolean(id && s.commits[id]?.tree['README.md']);
        },
      },
      {
        id: 'a3-all-clean',
        label: 'Commit all files leaving a clean Working tree & Staging area',
        check: (s) =>
          Boolean(getHeadCommitId(s)) &&
          getStagedChanges(s).length === 0 &&
          getUnstagedFiles(s).length === 0,
      },
    ],
    explanationAfterPass:
      'You transformed a plain folder into a tracked repository, staged snapshots into the Index, and recorded an immutable root commit.',
  },
  {
    id: 'challenge-feature-merge',
    title: 'Mission 2: Feature branch and clean merge',
    difficulty: 'intermediate',
    summary: 'Isolate new work on feature/header, merge into main, and clean up the branch.',
    brief:
      'Create a branch named feature/header, switch onto it, add and commit header.html, switch back to main, merge feature/header into main, and delete feature/header.',
    presetId: 'basic-history',
    parCommands: 6,
    assertions: [
      {
        id: 'b1-on-main',
        label: 'Active HEAD points to main',
        check: (s) => getActiveBranchName(s) === 'main',
      },
      {
        id: 'b2-header-merged',
        label: 'header.html exists in main HEAD commit',
        check: (s) => {
          const id = getHeadCommitId(s);
          return Boolean(id && s.commits[id]?.tree['header.html']);
        },
      },
      {
        id: 'b3-deleted',
        label: 'Delete feature/header branch after merging',
        check: (s) => !s.branches['feature/header'],
      },
      {
        id: 'b4-clean',
        label: 'Working tree is clean',
        check: (s) => getStagedChanges(s).length === 0 && getUnstagedFiles(s).length === 0,
      },
    ],
    explanationAfterPass:
      'Developing features on dedicated branches keeps main deployable at all times while preserving tidy branch hygiene after merging.',
  },
  {
    id: 'challenge-conflict-rescue',
    title: 'Mission 3: Merge conflict rescue',
    difficulty: 'intermediate',
    summary: 'Merge feature/pricing into main, resolve the pricing.txt conflict, and commit.',
    brief:
      'main and feature/pricing modified pricing.txt differently. Merge feature/pricing into main, resolve the conflict in pricing.txt (keeping valid price without markers), stage pricing.txt, and complete the merge commit.',
    presetId: 'conflict-ready',
    parCommands: 3,
    assertions: [
      {
        id: 'c1-no-merge-in-progress',
        label: 'Finish merge state (no unresolved conflicts)',
        check: (s) => s.mergeState === null,
      },
      {
        id: 'c2-two-parents',
        label: 'HEAD on main is a 2-parent merge commit',
        check: (s) => {
          const id = s.branches.main;
          return Boolean(id && s.commits[id]?.parentIds.length === 2);
        },
      },
      {
        id: 'c3-no-markers',
        label: 'pricing.txt has no conflict markers left behind',
        check: (s) => {
          const id = s.branches.main;
          const content = id ? s.commits[id]?.tree['pricing.txt']?.content ?? '' : '';
          return (
            content.includes('price =') &&
            !content.includes('<<<<<<<') &&
            !content.includes('=======') &&
            !content.includes('>>>>>>>')
          );
        },
      },
    ],
    explanationAfterPass:
      'Merge conflicts simply ask a human to pick the right final text. Resolving, staging with git add, and running git commit links both branch histories cleanly.',
  },
  {
    id: 'challenge-stash-hotfix',
    title: 'Mission 4: Emergency hotfix with stash',
    difficulty: 'intermediate',
    summary: 'Shelve WIP edits in styles.css, commit hotfix.txt on main, and restore your stash.',
    brief:
      'styles.css has unfinished local edits. Save your work with git stash, create & commit a hotfix.txt file on main, and then run git stash pop so your unfinished styles.css edits return to Working directory.',
    presetId: 'stash-ready',
    parCommands: 5,
    assertions: [
      {
        id: 'd1-hotfix-committed',
        label: 'Commit hotfix.txt onto main',
        check: (s) => {
          const id = s.branches.main;
          return Boolean(id && s.commits[id]?.tree['hotfix.txt']);
        },
      },
      {
        id: 'd2-stash-popped',
        label: 'Pop stash back to empty stash stack',
        check: (s) => s.stashes.length === 0,
      },
      {
        id: 'd3-wip-restored',
        label: 'Unfinished styles.css modifications are back in Working directory',
        check: (s) =>
          Boolean(
            s.workingTree['styles.css']?.status === 'modified' &&
              s.workingTree['styles.css']?.content.includes('32px'),
          ),
      },
    ],
    explanationAfterPass:
      'Stashing lets you respond to urgent fixes with a clean workspace without committing broken or half-finished edits.',
  },
  {
    id: 'challenge-safe-undo',
    title: 'Mission 5: Safe undo on shared history',
    difficulty: 'caution',
    summary: 'Undo the latest commit safely without rewriting existing commits.',
    brief:
      'Commit #2 (styles.css) was already pushed to a shared branch. Undo its changes safely so styles.css is removed from HEAD, WITHOUT using git reset --hard or rewriting commit #2 out of history.',
    presetId: 'basic-history',
    parCommands: 1,
    forbiddenPatterns: [
      {
        pattern: /^git reset/i,
        reason: 'Avoid git reset on shared commits because rewriting pushed history breaks teammates.',
      },
    ],
    assertions: [
      {
        id: 'e1-revert-commit',
        label: 'HEAD is a revert commit preserving prior history',
        check: (s) => {
          const id = getHeadCommitId(s);
          return Boolean(id && s.commits[id]?.isRevertOf && s.commits[id].parentIds.length === 1);
        },
      },
      {
        id: 'e2-styles-removed',
        label: 'styles.css is removed from latest HEAD tree',
        check: (s) => {
          const id = getHeadCommitId(s);
          return Boolean(id && !s.commits[id]?.tree['styles.css']);
        },
      },
    ],
    explanationAfterPass:
      'git revert creates a forward-moving undo commit so shared GitHub history remains intact for every collaborator.',
  },
  {
    id: 'challenge-github-pr',
    title: 'Mission 6: Open-source Pull Request',
    difficulty: 'intermediate',
    summary: 'Complete the full Fork -> Clone -> Branch -> Commit -> Push -> PR -> Review -> Merge -> Sync workflow.',
    brief:
      'Fork open-docs/docs-site on GitHub, clone your fork, switch to branch fix/navbar-link, update navbar.html to link to "/docs", commit and push to origin, open & approve & merge a Pull Request on GitHub, and pull upstream/main locally.',
    presetId: 'github-collab-ready',
    parCommands: 9,
    assertions: [
      {
        id: 'f1-forked',
        label: 'Fork upstream repository to your origin',
        check: (s) => Boolean(s.remotes.origin?.isFork),
      },
      {
        id: 'f2-pr-merged',
        label: 'Open and merge Pull Request on upstream',
        check: (s) => Boolean(s.remotes.upstream?.pullRequests.some((p) => p.status === 'merged')),
      },
      {
        id: 'f3-upstream-has-fix',
        label: 'Upstream main includes fixed navbar.html (/docs)',
        check: (s) => {
          const upTip = s.remotes.upstream?.branches.main;
          const content = upTip ? s.remotes.upstream.commits[upTip]?.tree['navbar.html']?.content ?? '' : '';
          return content.includes('/docs');
        },
      },
      {
        id: 'f4-local-synced',
        label: 'Local main is synced with upstream/main',
        check: (s) =>
          Boolean(
            s.branches.main &&
              s.remotes.upstream?.branches.main &&
              s.branches.main === s.remotes.upstream.branches.main,
          ),
      },
    ],
    explanationAfterPass:
      'You mastered the real-world GitHub open-source collaboration cycle across local and remote repositories.',
  },
];
