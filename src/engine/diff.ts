export interface DiffHunkLine {
  type: 'context' | 'added' | 'removed';
  text: string;
}

/**
 * Computes a clean line-by-line unified diff between two text contents using LCS.
 */
export function computeLineDiff(oldText: string, newText: string): DiffHunkLine[] {
  const oldLines = oldText === '' ? [] : oldText.split('\n');
  const newLines = newText === '' ? [] : newText.split('\n');
  const m = oldLines.length;
  const n = newLines.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffHunkLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      lines.push({ type: 'context', text: oldLines[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ type: 'removed', text: oldLines[i] });
      i++;
    } else {
      lines.push({ type: 'added', text: newLines[j] });
      j++;
    }
  }

  while (i < m) {
    lines.push({ type: 'removed', text: oldLines[i++] });
  }
  while (j < n) {
    lines.push({ type: 'added', text: newLines[j++] });
  }

  return lines;
}

export function formatUnifiedDiff(path: string, oldText: string | null, newText: string | null): string {
  const oldLabel = oldText === null ? '/dev/null' : `a/${path}`;
  const newLabel = newText === null ? '/dev/null' : `b/${path}`;
  const lines = computeLineDiff(oldText ?? '', newText ?? '');
  const header = [`diff --git a/${path} b/${path}`, `--- ${oldLabel}`, `+++ ${newLabel}`];
  const body = lines.map((line) => {
    if (line.type === 'added') return `+${line.text}`;
    if (line.type === 'removed') return `-${line.text}`;
    return ` ${line.text}`;
  });
  return [...header, ...body].join('\n');
}

export interface ThreeWayMergeResult {
  hasConflict: boolean;
  mergedContent: string;
}

/**
 * Performs a line-level 3-way merge across base, ours, and theirs.
 * Emits authentic Git conflict markers when overlapping edits disagree.
 */
export function threeWayMergeText(
  baseText: string,
  oursText: string,
  theirsText: string,
  oursLabel: string,
  theirsLabel: string,
): ThreeWayMergeResult {
  if (oursText === theirsText) {
    return { hasConflict: false, mergedContent: oursText };
  }
  if (oursText === baseText) {
    return { hasConflict: false, mergedContent: theirsText };
  }
  if (theirsText === baseText) {
    return { hasConflict: false, mergedContent: oursText };
  }

  const base = baseText === '' ? [] : baseText.split('\n');
  const ours = oursText === '' ? [] : oursText.split('\n');
  const theirs = theirsText === '' ? [] : theirsText.split('\n');

  const maxLen = Math.max(base.length, ours.length, theirs.length);
  const out: string[] = [];
  let hasConflict = false;
  let i = 0;

  while (i < maxLen) {
    const bLine = base[i];
    const oLine = ours[i];
    const tLine = theirs[i];

    if (oLine === tLine) {
      if (oLine !== undefined) out.push(oLine);
      i++;
      continue;
    }
    if (oLine === bLine) {
      if (tLine !== undefined) out.push(tLine);
      i++;
      continue;
    }
    if (tLine === bLine) {
      if (oLine !== undefined) out.push(oLine);
      i++;
      continue;
    }

    // Collect contiguous conflicting hunk until lines reconverge
    hasConflict = true;
    const conflictOurs: string[] = [];
    const conflictTheirs: string[] = [];
    while (i < maxLen) {
      const cb = base[i];
      const co = ours[i];
      const ct = theirs[i];
      if (co === ct || co === cb || ct === cb) {
        break;
      }
      if (co !== undefined) conflictOurs.push(co);
      if (ct !== undefined) conflictTheirs.push(ct);
      i++;
    }

    out.push(`<<<<<<< ${oursLabel}`);
    out.push(...conflictOurs);
    out.push('=======');
    out.push(...conflictTheirs);
    out.push(`>>>>>>> ${theirsLabel}`);
  }

  return {
    hasConflict,
    mergedContent: out.join('\n'),
  };
}
