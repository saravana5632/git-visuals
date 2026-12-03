import { hashBlob, hashCommit } from '../hash';
import {
  findLCA,
  getActiveBranchName,
  getAncestors,
  getHeadCommitId,
  getStagedChanges,
  getUnstagedFiles,
  isAncestor,
  resetWorkingToTree,
} from '../helpers';
import { cloneRepoState } from '../initialState';
import type { ParsedCommand } from '../../parser/parser';
import type { ExecuteOptions } from '../executeCommand';
import type { CommandExecutionResult, CommitNode, GitRepoState, OutputSegment } from '../types';

function copyMissingCommits(
  sourceCommits: Record<string, CommitNode>,
  targetCommits: Record<string, CommitNode>,
  tipCommitId: string,
): string[] {
  const copied: string[] = [];
  const stack = [tipCommitId];
  const visited = new Set<string>();

  while (stack.length > 0) {
    const id = stack.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = sourceCommits[id];
    if (!node) continue;
    if (!targetCommits[id]) {
      targetCommits[id] = structuredClone(node);
      copied.push(id);
    }
    for (const pid of node.parentIds) {
      if (!visited.has(pid)) stack.push(pid);
    }
  }
  return copied;
}

function parseRepoSlugFromUrl(url: string): { owner: string; repoName: string } {
  const cleaned = url.replace(/\.git$/, '').replace(/\/+$/, '');
  const parts = cleaned.split('/');
  const repoName = parts[parts.length - 1] || 'cloned-repo';
  const owner = parts[parts.length - 2] || 'github-user';
  return { owner, repoName };
}

export function handleRemote(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-remote',
    };
  }

  const sub = parsed.args[0];
  if (sub === 'add') {
    const name = parsed.args[1];
    const url = parsed.args[2];
    if (!name || !url) {
      return {
        ok: false,
        nextState: state,
        output: [
          { kind: 'stderr', text: 'usage: git remote add <name> <url>' },
          { kind: 'hint', text: 'Example: git remote add origin https://github.com/alex/portfolio.git' },
        ],
        events: [],
        recognizedCommandId: 'git-remote-add',
      };
    }

    if (state.remotes[name]) {
      return {
        ok: false,
        nextState: state,
        output: [{ kind: 'stderr', text: `error: remote ${name} already exists.` }],
        events: [],
        recognizedCommandId: 'git-remote-add',
      };
    }

    const next = cloneRepoState(state);
    const { owner } = parseRepoSlugFromUrl(url);
    next.remotes[name] = {
      name,
      url,
      owner,
      isFork: false,
      commits: {},
      branches: {},
      pullRequests: [],
    };

    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `Connected local repo to remote '${name}' (${url})` }],
      events: [{ type: 'REMOTE_ADDED', name, url }],
      recognizedCommandId: 'git-remote-add',
    };
  }

  const names = Object.keys(state.remotes).sort();
  if (names.length === 0) {
    return {
      ok: true,
      nextState: state,
      output: [{ kind: 'info', text: '(no remotes configured — try "git remote add origin <url>")' }],
      events: [],
      recognizedCommandId: 'git-remote',
    };
  }

  const verbose = Boolean(parsed.flags.v || parsed.flags.verbose);
  const output: OutputSegment[] = [];
  for (const name of names) {
    const r = state.remotes[name];
    if (verbose) {
      output.push({ kind: 'stdout', text: `${name}\t${r.url} (fetch)` });
      output.push({ kind: 'stdout', text: `${name}\t${r.url} (push)` });
    } else {
      output.push({ kind: 'stdout', text: name });
    }
  }

  return {
    ok: true,
    nextState: state,
    output,
    events: [],
    recognizedCommandId: 'git-remote',
  };
}

export function handleClone(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  const url = parsed.args[0];
  if (!url) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'usage: git clone <repository-url>' },
        { kind: 'hint', text: 'Example: git clone https://github.com/alex/docs-site.git' },
      ],
      events: [],
      recognizedCommandId: 'git-clone',
    };
  }

  const next = cloneRepoState(state);
  // Check if an existing simulated remote (such as a newly forked repo) matches url
  const matchedRemote = Object.values(next.remotes).find((r) => r.url === url);

  if (matchedRemote) {
    next.initialized = true;
    next.repoName = parseRepoSlugFromUrl(url).repoName;
    next.commits = structuredClone(matchedRemote.commits);
    next.branches = { ...matchedRemote.branches };
    next.remoteTracking = {};
    for (const [b, cid] of Object.entries(matchedRemote.branches)) {
      next.remoteTracking[`${matchedRemote.name}/${b}`] = cid;
    }
    const defaultBranch = next.branches.main ? 'main' : Object.keys(next.branches)[0] ?? 'main';
    next.head = { type: 'symbolic', ref: defaultBranch };
    const tipId = next.branches[defaultBranch];
    if (tipId && next.commits[tipId]) {
      resetWorkingToTree(next, next.commits[tipId].tree);
    }

    return {
      ok: true,
      nextState: next,
      output: [
        { kind: 'stdout', text: `Cloning into '${next.repoName}'...` },
        { kind: 'info', text: `Cloned remote '${matchedRemote.name}' and checked out '${defaultBranch}'.` },
      ],
      events: [{ type: 'REPO_CLONED', remoteUrl: url, repoName: next.repoName }],
      recognizedCommandId: 'git-clone',
    };
  }

  // Otherwise build a crisp starter remote repository from URL
  const { owner, repoName } = parseRepoSlugFromUrl(url);
  const readmeContent = `# ${repoName}\nCloned from ${url}`;
  const readmeEntry = {
    path: 'README.md',
    content: readmeContent,
    hash: hashBlob('README.md', readmeContent),
  };
  const c1Id = hashCommit('Initial commit from GitHub', [], 1, ['README.md']);
  const c1: CommitNode = {
    id: c1Id,
    message: 'Initial commit from GitHub',
    author: `${owner} <${owner}@users.noreply.github.com>`,
    timestamp: 1730000000000,
    parentIds: [],
    tree: { 'README.md': readmeEntry },
  };

  next.initialized = true;
  next.repoName = repoName;
  next.commitCounter = 1;
  next.commits = { [c1Id]: c1 };
  next.branches = { main: c1Id };
  next.head = { type: 'symbolic', ref: 'main' };
  next.remoteTracking = { 'origin/main': c1Id };
  next.remotes = {
    origin: {
      name: 'origin',
      url,
      owner,
      isFork: false,
      commits: { [c1Id]: structuredClone(c1) },
      branches: { main: c1Id },
      pullRequests: [],
    },
  };
  resetWorkingToTree(next, c1.tree);

  return {
    ok: true,
    nextState: next,
    output: [
      { kind: 'stdout', text: `Cloning into '${repoName}'...` },
      { kind: 'info', text: `Created local repo connected to 'origin' (${url})` },
    ],
    events: [{ type: 'REPO_CLONED', remoteUrl: url, repoName }],
    recognizedCommandId: 'git-clone',
  };
}

export function handleFetch(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-fetch',
    };
  }

  const remoteName = parsed.args[0] ?? 'origin';
  const remote = state.remotes[remoteName];
  if (!remote) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: `fatal: '${remoteName}' does not appear to be a git repository` },
        { kind: 'hint', text: 'Configure a remote first with "git remote add origin <url>".' },
      ],
      events: [],
      recognizedCommandId: 'git-fetch',
    };
  }

  const next = cloneRepoState(state);
  const fetchedCommitIds: string[] = [];
  const updatedRefs: string[] = [];

  for (const [branch, tipId] of Object.entries(remote.branches)) {
    const newCommits = copyMissingCommits(remote.commits, next.commits, tipId);
    fetchedCommitIds.push(...newCommits);
    const trackingKey = `${remoteName}/${branch}`;
    if (next.remoteTracking[trackingKey] !== tipId) {
      next.remoteTracking[trackingKey] = tipId;
      updatedRefs.push(trackingKey);
    }
  }

  return {
    ok: true,
    nextState: next,
    output: [
      {
        kind: 'info',
        text:
          updatedRefs.length > 0
            ? `Fetched from ${remoteName}: updated ${updatedRefs.join(', ')} (local branches and Working directory unchanged)`
            : `Already up to date with ${remoteName}.`,
      },
    ],
    events: [{ type: 'COMMITS_FETCHED', remote: remoteName, commitIds: fetchedCommitIds, updatedRefs }],
    recognizedCommandId: 'git-fetch',
  };
}

export function handlePull(state: GitRepoState, parsed: ParsedCommand): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-pull',
    };
  }

  const activeBranch = getActiveBranchName(state);
  if (!activeBranch) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'You are not currently on a branch (detached HEAD).' }],
      events: [],
      recognizedCommandId: 'git-pull',
    };
  }

  const remoteName = parsed.args[0] ?? 'origin';
  const targetRemoteBranch = parsed.args[1] ?? activeBranch;
  const remote = state.remotes[remoteName];

  if (!remote) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: '${remoteName}' does not appear to be a git repository` }],
      events: [],
      recognizedCommandId: 'git-pull',
    };
  }

  if (getStagedChanges(state).length > 0 || getUnstagedFiles(state).length > 0) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: 'error: Your local changes would be overwritten by pull.' },
        { kind: 'hint', text: 'Commit or run "git stash" before pulling.' },
      ],
      events: [],
      recognizedCommandId: 'git-pull',
    };
  }

  const remoteTip = remote.branches[targetRemoteBranch];
  if (!remoteTip) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `fatal: couldn't find remote ref ${targetRemoteBranch}` }],
      events: [],
      recognizedCommandId: 'git-pull',
    };
  }

  const next = cloneRepoState(state);
  const fetchedIds = copyMissingCommits(remote.commits, next.commits, remoteTip);
  next.remoteTracking[`${remoteName}/${targetRemoteBranch}`] = remoteTip;

  const localTip = next.branches[activeBranch];
  if (!localTip) {
    next.branches[activeBranch] = remoteTip;
    resetWorkingToTree(next, next.commits[remoteTip].tree);
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'info', text: `Pulled and initialized '${activeBranch}' from ${remoteName}/${targetRemoteBranch}` }],
      events: [
        {
          type: 'COMMITS_FETCHED',
          remote: remoteName,
          commitIds: fetchedIds,
          updatedRefs: [`${remoteName}/${targetRemoteBranch}`],
        },
        { type: 'COMMITS_PULLED', remote: remoteName, branch: activeBranch, commitIds: fetchedIds },
      ],
      recognizedCommandId: 'git-pull',
    };
  }

  const lca = findLCA(next.commits, localTip, remoteTip);
  if (lca === remoteTip) {
    return {
      ok: true,
      nextState: next,
      output: [{ kind: 'stdout', text: 'Already up to date.' }],
      events: [],
      recognizedCommandId: 'git-pull',
    };
  }

  if (lca === localTip) {
    next.branches[activeBranch] = remoteTip;
    resetWorkingToTree(next, next.commits[remoteTip].tree);
    return {
      ok: true,
      nextState: next,
      output: [
        { kind: 'stdout', text: `Updating ${localTip}..${remoteTip}` },
        { kind: 'info', text: 'Fast-forward pull completed.' },
      ],
      events: [
        {
          type: 'COMMITS_FETCHED',
          remote: remoteName,
          commitIds: fetchedIds,
          updatedRefs: [`${remoteName}/${targetRemoteBranch}`],
        },
        { type: 'MERGE_FAST_FORWARD', branch: activeBranch, fromId: localTip, toId: remoteTip },
        { type: 'COMMITS_PULLED', remote: remoteName, branch: activeBranch, commitIds: fetchedIds },
      ],
      recognizedCommandId: 'git-pull',
    };
  }

  // Diverged: synthesize merge commit cleanly if possible
  next.commitCounter += 1;
  const mergeMsg = `Merge branch '${targetRemoteBranch}' of ${remoteName} into ${activeBranch}`;
  const mergedTree = { ...next.commits[localTip].tree, ...next.commits[remoteTip].tree };
  const mergeId = hashCommit(
    mergeMsg,
    [localTip, remoteTip],
    next.commitCounter,
    Object.keys(mergedTree).sort(),
  );
  next.commits[mergeId] = {
    id: mergeId,
    message: mergeMsg,
    author: `${next.config.userName ?? 'Alex Learner'} <${next.config.userEmail ?? 'alex@example.com'}>`,
    timestamp: 1730000000000 + next.commitCounter * 3600000,
    parentIds: [localTip, remoteTip],
    tree: mergedTree,
  };
  next.branches[activeBranch] = mergeId;
  resetWorkingToTree(next, mergedTree);

  return {
    ok: true,
    nextState: next,
    output: [{ kind: 'info', text: `Fetched and merged ${remoteName}/${targetRemoteBranch} into ${activeBranch}` }],
    events: [
      {
        type: 'COMMITS_FETCHED',
        remote: remoteName,
        commitIds: fetchedIds,
        updatedRefs: [`${remoteName}/${targetRemoteBranch}`],
      },
      {
        type: 'MERGE_COMMIT_CREATED',
        branch: activeBranch,
        mergeCommitId: mergeId,
        parentIds: [localTip, remoteTip],
      },
      { type: 'COMMITS_PULLED', remote: remoteName, branch: activeBranch, commitIds: fetchedIds },
    ],
    recognizedCommandId: 'git-pull',
  };
}

export function handlePush(
  state: GitRepoState,
  parsed: ParsedCommand,
  options: ExecuteOptions = {},
): CommandExecutionResult {
  if (!state.initialized) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: not a git repository' }],
      events: [],
      recognizedCommandId: 'git-push',
    };
  }

  const activeBranch = getActiveBranchName(state);
  if (!activeBranch && !parsed.args[1]) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: 'fatal: You are not currently on a branch (detached HEAD).' }],
      events: [],
      recognizedCommandId: 'git-push',
    };
  }

  const remoteName = parsed.args[0] ?? 'origin';
  const branchName = parsed.args[1] ?? activeBranch!;
  const remote = state.remotes[remoteName];

  if (!remote) {
    return {
      ok: false,
      nextState: state,
      output: [
        { kind: 'stderr', text: `fatal: '${remoteName}' does not appear to be a git repository` },
        { kind: 'hint', text: 'Connect GitHub first using "git remote add origin <url>".' },
      ],
      events: [],
      recognizedCommandId: 'git-push',
    };
  }

  const localTip = state.branches[branchName] ?? getHeadCommitId(state);
  if (!localTip) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'stderr', text: `error: src refspec ${branchName} does not match any commits` }],
      events: [],
      recognizedCommandId: 'git-push',
    };
  }

  const remoteTip = remote.branches[branchName];
  const forced = Boolean(parsed.flags.force || parsed.flags.f);

  if (remoteTip && remoteTip === localTip) {
    return {
      ok: true,
      nextState: state,
      output: [{ kind: 'stdout', text: 'Everything up-to-date' }],
      events: [],
      recognizedCommandId: 'git-push',
    };
  }

  // Check if push is fast-forwardable
  if (remoteTip && !isAncestor(state.commits, remoteTip, localTip) && !forced) {
    return {
      ok: false,
      nextState: state,
      output: [
        {
          kind: 'stderr',
          text: `! [rejected]        ${branchName} -> ${branchName} (fetch first)`,
        },
        {
          kind: 'stderr',
          text: 'error: Updates were rejected because the remote contains work that you do not have locally.',
        },
        {
          kind: 'hint',
          text: 'Run "git pull" first to integrate remote commits before pushing.',
        },
      ],
      events: [],
      recognizedCommandId: 'git-push',
    };
  }

  if (forced && remoteTip && !isAncestor(state.commits, remoteTip, localTip) && !options.bypassConfirmation) {
    return {
      ok: false,
      nextState: state,
      output: [{ kind: 'warning', text: 'Confirmation needed for force push (--force).' }],
      events: [],
      requiresConfirmation: {
        command: parsed.raw,
        title: `Force push to ${remoteName}/${branchName}?`,
        message: 'Force pushing overwrites remote history and can erase commits that collaborators already pulled.',
        consequences: [
          `Remote branch '${remoteName}/${branchName}' will be overwritten to ${localTip}.`,
          'Shared commits not in your local history will disappear from the remote branch.',
        ],
      },
      recognizedCommandId: 'git-push',
    };
  }

  const next = cloneRepoState(state);
  const nextRemote = next.remotes[remoteName];
  const pushedCommitIds = copyMissingCommits(next.commits, nextRemote.commits, localTip);
  const localAncestors = Array.from(getAncestors(next.commits, localTip).keys());
  nextRemote.branches[branchName] = localTip;
  next.remoteTracking[`${remoteName}/${branchName}`] = localTip;

  const isNewBranch = !remoteTip;
  return {
    ok: true,
    nextState: next,
    output: [
      { kind: 'stdout', text: `To ${nextRemote.url}` },
      {
        kind: 'info',
        text: isNewBranch
          ? ` * [new branch]      ${branchName} -> ${branchName}`
          : `   ${remoteTip}..${localTip}  ${branchName} -> ${branchName}`,
      },
    ],
    events: [
      {
        type: 'COMMITS_PUSHED',
        remote: remoteName,
        branch: branchName,
        commitIds: pushedCommitIds.length > 0 ? pushedCommitIds : [localAncestors[0] ?? localTip],
        forced,
      },
    ],
    recognizedCommandId: 'git-push',
  };
}
