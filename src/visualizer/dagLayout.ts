import { getHeadCommitId, getReachableCommitSet } from '../engine/helpers';
import type { CommitNode, GitRepoState } from '../engine/types';

export interface DagNodeLayout {
  commit: CommitNode;
  x: number;
  y: number;
  lane: number;
  row: number;
  isReachable: boolean;
  isOrphaned: boolean;
  isHead: boolean;
  branchLabels: string[];
  remoteLabels: string[];
}

export interface DagEdgeLayout {
  id: string;
  fromId: string;
  toId: string;
  path: string;
  lane: number;
  isMergeEdge: boolean;
  isGhost: boolean;
}

export interface DagGraphLayout {
  nodes: DagNodeLayout[];
  edges: DagEdgeLayout[];
  width: number;
  height: number;
  laneCount: number;
}

const PADDING_X = 20;
const PADDING_Y = 26;
const LANE_SPACING = 26;
const ROW_SPACING = 64;

/**
 * Computes a deterministic top-to-bottom commit DAG layout with stable branch lanes
 * and smooth cubic Bezier curves for fork and merge edges.
 */
export function computeDagLayout(
  state: GitRepoState,
  options: { showOrphans?: boolean } = {},
): DagGraphLayout {
  const showOrphans = options.showOrphans ?? true;
  const reachable = getReachableCommitSet(state);

  const visibleCommits = Object.values(state.commits).filter((c) => {
    if (reachable.has(c.id)) return true;
    return showOrphans && state.orphanedCommitIds.includes(c.id);
  });

  if (visibleCommits.length === 0) {
    return {
      nodes: [],
      edges: [],
      width: 240,
      height: 120,
      laneCount: 0,
    };
  }

  // Sort oldest-to-newest (topological by parent depth then timestamp)
  const depthCache = new Map<string, number>();
  const getDepth = (id: string, seen = new Set<string>()): number => {
    if (depthCache.has(id)) return depthCache.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const node = state.commits[id];
    if (!node || node.parentIds.length === 0) {
      depthCache.set(id, 0);
      return 0;
    }
    const maxParent = Math.max(...node.parentIds.map((p) => getDepth(p, seen)));
    const d = maxParent + 1;
    depthCache.set(id, d);
    return d;
  };

  const sorted = [...visibleCommits].sort((a, b) => {
    const da = getDepth(a.id);
    const db = getDepth(b.id);
    if (da !== db) return da - db;
    return a.timestamp - b.timestamp;
  });

  // Assign lane 0 to default branch lineage first, then other branches
  const commitLane = new Map<string, number>();
  const defaultBranch = state.config.defaultBranch || 'main';
  const branchOrder = Object.keys(state.branches).sort((a, b) => {
    if (a === defaultBranch) return -1;
    if (b === defaultBranch) return 1;
    return a.localeCompare(b);
  });

  let nextLane = 0;
  for (const bName of branchOrder) {
    const tip = state.branches[bName];
    let cur: string | undefined = tip;
    const branchLane = bName === defaultBranch ? 0 : ++nextLane;
    if (bName === defaultBranch && nextLane === 0) {
      nextLane = 0;
    }

    const visited = new Set<string>();
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      if (!commitLane.has(cur)) {
        commitLane.set(cur, branchLane);
      } else {
        break;
      }
      cur = state.commits[cur]?.parentIds[0];
    }
  }

  // Assign remaining commits (remoteTracking, detached HEAD, orphaned)
  for (const c of sorted) {
    if (!commitLane.has(c.id)) {
      const parentLane = c.parentIds[0] !== undefined ? commitLane.get(c.parentIds[0]) : undefined;
      if (parentLane !== undefined && !reachable.has(c.id)) {
        commitLane.set(c.id, Math.max(1, nextLane + 1));
      } else {
        commitLane.set(c.id, parentLane ?? ++nextLane);
      }
    }
  }

  // Compact lane numbers to 0..K-1 cleanly
  const usedLanes = Array.from(new Set(commitLane.values())).sort((a, b) => a - b);
  const laneRemap = new Map<number, number>();
  usedLanes.forEach((rawLane, idx) => laneRemap.set(rawLane, idx));

  const headCommitId = getHeadCommitId(state);
  const nodes: DagNodeLayout[] = [];
  const posById = new Map<string, DagNodeLayout>();

  sorted.forEach((commit, row) => {
    const lane = laneRemap.get(commitLane.get(commit.id) ?? 0) ?? 0;
    const x = PADDING_X + lane * LANE_SPACING;
    const y = PADDING_Y + row * ROW_SPACING;

    const branchLabels = Object.entries(state.branches)
      .filter(([, tip]) => tip === commit.id)
      .map(([name]) => name)
      .sort();

    const remoteLabels = Object.entries(state.remoteTracking)
      .filter(([, tip]) => tip === commit.id)
      .map(([name]) => name)
      .sort();

    const layout: DagNodeLayout = {
      commit,
      x,
      y,
      lane,
      row,
      isReachable: reachable.has(commit.id),
      isOrphaned: !reachable.has(commit.id) && state.orphanedCommitIds.includes(commit.id),
      isHead: headCommitId === commit.id,
      branchLabels,
      remoteLabels,
    };

    nodes.push(layout);
    posById.set(commit.id, layout);
  });

  const edges: DagEdgeLayout[] = [];
  for (const child of nodes) {
    child.commit.parentIds.forEach((parentId, pIdx) => {
      const parent = posById.get(parentId);
      if (!parent) return;

      const dy = child.y - parent.y;
      const path =
        parent.x === child.x
          ? `M ${parent.x} ${parent.y} L ${child.x} ${child.y}`
          : `M ${parent.x} ${parent.y} C ${parent.x} ${parent.y + dy * 0.55}, ${child.x} ${child.y - dy * 0.55}, ${child.x} ${child.y}`;

      edges.push({
        id: `${parent.commit.id}->${child.commit.id}`,
        fromId: parent.commit.id,
        toId: child.commit.id,
        path,
        lane: pIdx === 1 ? child.lane : Math.max(parent.lane, child.lane),
        isMergeEdge: pIdx > 0,
        isGhost: child.isOrphaned || parent.isOrphaned,
      });
    });
  }

  const maxLane = Math.max(0, ...nodes.map((n) => n.lane));
  const width = Math.max(205, PADDING_X * 2 + maxLane * LANE_SPACING + 145);
  const height = Math.max(150, PADDING_Y * 2 + (nodes.length - 1) * ROW_SPACING + 24);

  return {
    nodes,
    edges,
    width,
    height,
    laneCount: usedLanes.length,
  };
}
