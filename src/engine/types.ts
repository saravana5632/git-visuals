export type FileStatus =
  | 'clean'
  | 'untracked'
  | 'modified'
  | 'deleted'
  | 'renamed'
  | 'conflicted';

export interface FileEntry {
  path: string;
  content: string;
  hash: string;
}

export interface ConflictDetail {
  baseContent: string;
  oursContent: string;
  theirsContent: string;
  oursLabel: string;
  theirsLabel: string;
}

export interface WorkingFile {
  path: string;
  content: string;
  status: FileStatus;
  renamedFrom?: string;
  conflict?: ConflictDetail;
}

export interface CommitNode {
  id: string;
  message: string;
  author: string;
  timestamp: number;
  parentIds: string[];
  tree: Record<string, FileEntry>;
  rebasedFromId?: string;
  isRevertOf?: string;
}

export interface StashEntry {
  index: number;
  message: string;
  branchName: string;
  baseCommitId: string;
  workingTree: Record<string, WorkingFile>;
  staging: Record<string, FileEntry | null>;
}

export interface PullRequestComment {
  id: string;
  author: string;
  body: string;
  kind: 'review' | 'system';
  timestamp: number;
}

export interface PullRequest {
  id: number;
  title: string;
  description: string;
  sourceRepo: string;
  sourceBranch: string;
  targetBranch: string;
  status: 'open' | 'approved' | 'changes_requested' | 'merged';
  headCommitId: string;
  mergeCommitId?: string;
  comments: PullRequestComment[];
}

export interface RemoteRepo {
  name: string;
  url: string;
  owner: string;
  isFork: boolean;
  forkedFrom?: string;
  commits: Record<string, CommitNode>;
  branches: Record<string, string>;
  pullRequests: PullRequest[];
}

export type HeadRef =
  | { type: 'symbolic'; ref: string }
  | { type: 'detached'; commitId: string };

export interface MergeState {
  inProgress: boolean;
  mode: 'merge' | 'rebase';
  sourceBranch: string;
  sourceCommitId: string;
  targetBranch: string;
  conflictedPaths: string[];
  rebaseRemainingIds?: string[];
  rebaseOriginalHeadId?: string;
  rebaseOntoId?: string;
}

export interface GitConfig {
  userName?: string;
  userEmail?: string;
  defaultBranch: string;
}

export interface GitRepoState {
  initialized: boolean;
  repoName: string;
  config: GitConfig;
  workingTree: Record<string, WorkingFile>;
  staging: Record<string, FileEntry | null>;
  commits: Record<string, CommitNode>;
  branches: Record<string, string>;
  head: HeadRef;
  remoteTracking: Record<string, string>;
  remotes: Record<string, RemoteRepo>;
  stashes: StashEntry[];
  mergeState: MergeState | null;
  orphanedCommitIds: string[];
  commitCounter: number;
}

export type GitDomainEvent =
  | { type: 'REPO_INITIALIZED'; defaultBranch: string }
  | { type: 'CONFIG_UPDATED'; key: string; value: string }
  | { type: 'FILES_CHANGED_IN_WORKING'; paths: string[]; action: 'created' | 'edited' | 'deleted' }
  | { type: 'FILES_STAGED'; paths: string[]; fromStatus: Record<string, FileStatus> }
  | { type: 'FILES_UNSTAGED'; paths: string[] }
  | { type: 'FILES_REMOVED'; paths: string[]; cachedOnly: boolean }
  | { type: 'FILE_MOVED'; oldPath: string; newPath: string }
  | { type: 'FILES_RESTORED'; paths: string[]; target: 'working' | 'staged' }
  | {
      type: 'COMMIT_CREATED';
      commitId: string;
      parentIds: string[];
      message: string;
      branch: string | null;
      isAmend?: boolean;
    }
  | { type: 'BRANCH_CREATED'; name: string; commitId: string }
  | { type: 'BRANCH_DELETED'; name: string; commitId: string; forced: boolean }
  | { type: 'HEAD_MOVED'; fromHead: HeadRef; toHead: HeadRef; switchedFiles: string[] }
  | { type: 'MERGE_FAST_FORWARD'; branch: string; fromId: string; toId: string }
  | {
      type: 'MERGE_COMMIT_CREATED';
      branch: string;
      mergeCommitId: string;
      parentIds: [string, string];
    }
  | { type: 'MERGE_CONFLICT_DETECTED'; sourceBranch: string; conflictedPaths: string[] }
  | { type: 'MERGE_ABORTED'; branch: string }
  | { type: 'REBASE_STARTED'; branch: string; ontoCommitId: string }
  | {
      type: 'REBASE_COMMIT_REPLAYED';
      oldCommitId: string;
      newCommitId: string;
      ontoCommitId: string;
    }
  | { type: 'REBASE_COMPLETED'; branch: string; newTipId: string; orphanedIds: string[] }
  | { type: 'REBASE_ABORTED'; branch: string }
  | { type: 'REMOTE_ADDED'; name: string; url: string }
  | { type: 'REPO_CLONED'; remoteUrl: string; repoName: string }
  | { type: 'COMMITS_FETCHED'; remote: string; commitIds: string[]; updatedRefs: string[] }
  | { type: 'COMMITS_PULLED'; remote: string; branch: string; commitIds: string[] }
  | {
      type: 'COMMITS_PUSHED';
      remote: string;
      branch: string;
      commitIds: string[];
      forced: boolean;
    }
  | {
      type: 'RESET_PERFORMED';
      mode: 'soft' | 'mixed' | 'hard';
      fromId: string;
      toId: string;
      orphanedIds: string[];
    }
  | { type: 'REVERT_COMMIT_CREATED'; revertedCommitId: string; newCommitId: string }
  | { type: 'STASH_PUSHED'; stashIndex: number; message: string; paths: string[] }
  | { type: 'STASH_POPPED'; stashIndex: number; dropped: boolean; paths: string[] }
  | { type: 'STASH_DROPPED'; stashIndex: number }
  | { type: 'REPO_FORKED'; upstreamName: string; forkUrl: string }
  | {
      type: 'PR_CREATED';
      prId: number;
      title: string;
      sourceBranch: string;
      targetBranch: string;
    }
  | { type: 'PR_REVIEWED'; prId: number; status: PullRequest['status'] }
  | { type: 'PR_MERGED'; prId: number; mergeCommitId: string; targetBranch: string };

export interface OutputSegment {
  kind: 'stdout' | 'stderr' | 'info' | 'hint' | 'warning';
  text: string;
}

export interface DangerConfirmation {
  command: string;
  title: string;
  message: string;
  consequences: string[];
}

export interface CommandExecutionResult {
  ok: boolean;
  nextState: GitRepoState;
  output: OutputSegment[];
  events: GitDomainEvent[];
  needsCommitMessage?: boolean;
  requiresConfirmation?: DangerConfirmation;
  recognizedCommandId?: string;
  clearTerminal?: boolean;
}
