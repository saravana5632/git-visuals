import { hashBlob, hashCommit } from './hash';
import type { CommitNode, FileEntry, GitRepoState, WorkingFile } from './types';

function makeFileEntry(path: string, content: string): FileEntry {
  return {
    path,
    content,
    hash: hashBlob(path, content),
  };
}

function makeWorkingClean(path: string, content: string): WorkingFile {
  return {
    path,
    content,
    status: 'clean',
  };
}

export function cloneRepoState(state: GitRepoState): GitRepoState {
  return structuredClone(state);
}

export type StarterPresetId =
  | 'empty-uninitialized'
  | 'starter-untracked'
  | 'basic-history'
  | 'branch-merge-ready'
  | 'conflict-ready'
  | 'stash-ready'
  | 'remote-sync-ready'
  | 'github-collab-ready';

export function createEmptyRepoState(repoName = 'portfolio-site', initialized = false): GitRepoState {
  return {
    initialized,
    repoName,
    config: {
      userName: 'Alex Learner',
      userEmail: 'alex@example.com',
      defaultBranch: 'main',
    },
    workingTree: {},
    staging: {},
    commits: {},
    branches: {},
    head: { type: 'symbolic', ref: 'main' },
    remoteTracking: {},
    remotes: {},
    stashes: [],
    mergeState: null,
    orphanedCommitIds: [],
    commitCounter: 0,
  };
}

export function createStarterPreset(presetId: StarterPresetId): GitRepoState {
  if (presetId === 'empty-uninitialized') {
    const base = createEmptyRepoState('portfolio-site', false);
    base.workingTree = {
      'index.html': {
        path: 'index.html',
        content: '<!doctype html>\n<html>\n  <body><h1>Hello Git</h1></body>\n</html>',
        status: 'untracked',
      },
      'styles.css': {
        path: 'styles.css',
        content: 'body {\n  font-family: sans-serif;\n  margin: 0;\n}',
        status: 'untracked',
      },
    };
    return base;
  }

  if (presetId === 'starter-untracked') {
    const base = createEmptyRepoState('portfolio-site', true);
    base.workingTree = {
      'index.html': {
        path: 'index.html',
        content: '<!doctype html>\n<html>\n  <body><h1>Portfolio</h1></body>\n</html>',
        status: 'untracked',
      },
      'styles.css': {
        path: 'styles.css',
        content: 'body {\n  color: #171717;\n  background: #fafafa;\n}',
        status: 'untracked',
      },
    };
    return base;
  }

  // Build standard 2-commit base repository
  const base = createEmptyRepoState('portfolio-site', true);
  const index1 = makeFileEntry(
    'index.html',
    '<!doctype html>\n<html>\n  <body><h1>Portfolio</h1></body>\n</html>',
  );
  const readme1 = makeFileEntry('README.md', '# Portfolio Site\nPersonal web starter.');
  const c1Id = hashCommit('Initial setup', [], 1, ['README.md', 'index.html']);
  const c1: CommitNode = {
    id: c1Id,
    message: 'Initial setup',
    author: 'Alex Learner <alex@example.com>',
    timestamp: 1730000000000,
    parentIds: [],
    tree: {
      'index.html': index1,
      'README.md': readme1,
    },
  };

  const styles2 = makeFileEntry('styles.css', 'body {\n  font-family: sans-serif;\n  padding: 24px;\n}');
  const index2 = makeFileEntry(
    'index.html',
    '<!doctype html>\n<html>\n  <body>\n    <header>Alex</header>\n    <h1>Portfolio</h1>\n  </body>\n</html>',
  );
  const c2Id = hashCommit('Add navbar and base styles', [c1Id], 2, ['README.md', 'index.html', 'styles.css']);
  const c2: CommitNode = {
    id: c2Id,
    message: 'Add navbar and base styles',
    author: 'Alex Learner <alex@example.com>',
    timestamp: 1730003600000,
    parentIds: [c1Id],
    tree: {
      'README.md': readme1,
      'index.html': index2,
      'styles.css': styles2,
    },
  };

  base.commits = { [c1Id]: c1, [c2Id]: c2 };
  base.branches = { main: c2Id };
  base.head = { type: 'symbolic', ref: 'main' };
  base.commitCounter = 2;
  base.workingTree = {
    'README.md': makeWorkingClean('README.md', readme1.content),
    'index.html': makeWorkingClean('index.html', index2.content),
    'styles.css': makeWorkingClean('styles.css', styles2.content),
  };

  if (presetId === 'basic-history') {
    return base;
  }

  if (presetId === 'stash-ready') {
    base.workingTree['styles.css'] = {
      path: 'styles.css',
      content: 'body {\n  font-family: sans-serif;\n  padding: 32px;\n  color: #111;\n}',
      status: 'modified',
    };
    base.workingTree['notes.txt'] = {
      path: 'notes.txt',
      content: 'TODO: polish footer layout',
      status: 'untracked',
    };
    return base;
  }

  if (presetId === 'branch-merge-ready') {
    const featFile = makeFileEntry('contact.html', '<section><h2>Contact</h2></section>');
    const c3Id = hashCommit('Add contact page', [c2Id], 3, [
      'README.md',
      'contact.html',
      'index.html',
      'styles.css',
    ]);
    base.commits[c3Id] = {
      id: c3Id,
      message: 'Add contact page',
      author: 'Alex Learner <alex@example.com>',
      timestamp: 1730007200000,
      parentIds: [c2Id],
      tree: {
        ...c2.tree,
        'contact.html': featFile,
      },
    };
    base.branches['feature/contact'] = c3Id;
    base.commitCounter = 3;
    return base;
  }

  if (presetId === 'conflict-ready') {
    const basePricing = makeFileEntry(
      'pricing.txt',
      '[plan]\ntier = "pro"\ncurrency = "USD"\nprice = "$19/mo"\nbilling = "monthly"',
    );
    const cBaseId = hashCommit('Add pricing config', [c2Id], 3, [
      'README.md',
      'index.html',
      'pricing.txt',
      'styles.css',
    ]);
    base.commits[cBaseId] = {
      id: cBaseId,
      message: 'Add pricing config',
      author: 'Alex Learner <alex@example.com>',
      timestamp: 1730007200000,
      parentIds: [c2Id],
      tree: { ...c2.tree, 'pricing.txt': basePricing },
    };

    const mainPricing = makeFileEntry(
      'pricing.txt',
      '[plan]\ntier = "pro"\ncurrency = "USD"\nprice = "$29/mo"\nbilling = "monthly"',
    );
    const cMainId = hashCommit('Update pro price to $29', [cBaseId], 4, [
      'README.md',
      'index.html',
      'pricing.txt',
      'styles.css',
    ]);
    base.commits[cMainId] = {
      id: cMainId,
      message: 'Update pro price to $29',
      author: 'Alex Learner <alex@example.com>',
      timestamp: 1730010800000,
      parentIds: [cBaseId],
      tree: { ...c2.tree, 'pricing.txt': mainPricing },
    };

    const branchPricing = makeFileEntry(
      'pricing.txt',
      '[plan]\ntier = "pro"\ncurrency = "USD"\nprice = "$39/mo"\nbilling = "monthly"',
    );
    const cFeatId = hashCommit('Set launch price to $39', [cBaseId], 5, [
      'README.md',
      'index.html',
      'pricing.txt',
      'styles.css',
    ]);
    base.commits[cFeatId] = {
      id: cFeatId,
      message: 'Set launch price to $39',
      author: 'Alex Learner <alex@example.com>',
      timestamp: 1730014400000,
      parentIds: [cBaseId],
      tree: { ...c2.tree, 'pricing.txt': branchPricing },
    };

    base.branches = {
      main: cMainId,
      'feature/pricing': cFeatId,
    };
    base.commitCounter = 5;
    base.workingTree['pricing.txt'] = makeWorkingClean('pricing.txt', mainPricing.content);
    return base;
  }

  if (presetId === 'remote-sync-ready') {
    const remoteChangelog = makeFileEntry('CHANGELOG.md', '## v1.0.0\n- Initial release');
    const c3RemoteId = hashCommit('Add changelog on GitHub', [c2Id], 3, [
      'CHANGELOG.md',
      'README.md',
      'index.html',
      'styles.css',
    ]);
    const c3Remote: CommitNode = {
      id: c3RemoteId,
      message: 'Add changelog on GitHub',
      author: 'Teammate <team@example.com>',
      timestamp: 1730008000000,
      parentIds: [c2Id],
      tree: {
        ...c2.tree,
        'CHANGELOG.md': remoteChangelog,
      },
    };

    base.remoteTracking = { 'origin/main': c2Id };
    base.remotes = {
      origin: {
        name: 'origin',
        url: 'https://github.com/alex-learner/portfolio-site.git',
        owner: 'alex-learner',
        isFork: false,
        commits: {
          [c1Id]: structuredClone(c1),
          [c2Id]: structuredClone(c2),
          [c3RemoteId]: c3Remote,
        },
        branches: { main: c3RemoteId },
        pullRequests: [],
      },
    };
    base.commitCounter = 3;
    return base;
  }

  // github-collab-ready: clean upstream open-source project ready to fork & clone
  const upstreamState = createEmptyRepoState('docs-site', false);
  const docsFile = makeFileEntry('navbar.html', '<nav><a href="/doc">Docs</a></nav>');
  const docsReadme = makeFileEntry('README.md', '# Docs Site\nOpen-source documentation.');
  const u1Id = hashCommit('Initial docs repository', [], 1, ['README.md', 'navbar.html']);
  const u1: CommitNode = {
    id: u1Id,
    message: 'Initial docs repository',
    author: 'Maintainer <maintainer@oss.org>',
    timestamp: 1730000000000,
    parentIds: [],
    tree: {
      'README.md': docsReadme,
      'navbar.html': docsFile,
    },
  };
  upstreamState.remotes = {
    upstream: {
      name: 'upstream',
      url: 'https://github.com/open-docs/docs-site.git',
      owner: 'open-docs',
      isFork: false,
      commits: { [u1Id]: u1 },
      branches: { main: u1Id },
      pullRequests: [],
    },
  };
  upstreamState.commitCounter = 1;
  return upstreamState;
}
