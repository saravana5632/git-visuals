import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { useGitLabStore } from '../../store/useGitLabStore';
import { computeDagLayout } from '../../visualizer/dagLayout';

const CRAFT_EASE = [0.22, 1, 0.36, 1] as const;

const LANE_COLORS = [
  'var(--zone-local)',
  'var(--zone-remote)',
  'var(--zone-staging)',
  'var(--accent)',
  'var(--zone-working)',
];

export function CommitDagSvg() {
  const repoState = useGitLabStore((s) => s.repoState);
  const showOrphanCommits = useGitLabStore((s) => s.showOrphanCommits);
  const setShowOrphanCommits = useGitLabStore((s) => s.setShowOrphanCommits);
  const setInspectedCommit = useGitLabStore((s) => s.setInspectedCommit);
  const inspectedCommitId = useGitLabStore((s) => s.inspectedCommitId);
  const activeAnimation = useGitLabStore((s) => s.activeAnimation);

  const [zoom, setZoom] = useState(1);

  const layout = useMemo(
    () => computeDagLayout(repoState, { showOrphans: showOrphanCommits }),
    [repoState, showOrphanCommits],
  );

  const hasOrphans = repoState.orphanedCommitIds.length > 0;

  if (layout.nodes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-hairline)] px-4 py-6 text-center">
        <p className="text-xs text-[var(--text-muted)]">No commits yet</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-end gap-1">
          {hasOrphans && (
            <button
              type="button"
              onClick={() => setShowOrphanCommits(!showOrphanCommits)}
              title="Toggle faded orphaned/rebased commits"
              className="inline-flex h-6 items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] px-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {showOrphanCommits ? <Eye size={12} strokeWidth={1.5} /> : <EyeOff size={12} strokeWidth={1.5} />}
              <span>Ghosts</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out commit graph"
            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ZoomOut size={12} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Reset commit graph zoom"
            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Maximize2 size={12} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in commit graph"
            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ZoomIn size={12} strokeWidth={1.5} />
          </button>
      </div>

      <div className="max-h-96 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
        <svg
          width={Math.round(layout.width * zoom)}
          height={Math.round(layout.height * zoom)}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="group"
          aria-label="Local repository commit history graph"
          className="block min-w-full"
        >
          {/* Edges */}
          {layout.edges.map((edge) => (
            <motion.path
              key={edge.id}
              d={edge.path}
              fill="none"
              stroke={LANE_COLORS[edge.lane % LANE_COLORS.length]}
              strokeWidth={edge.isMergeEdge ? 2 : 1.75}
              strokeDasharray={edge.isGhost ? '4 4' : undefined}
              opacity={edge.isGhost ? 0.35 : 0.78}
              initial={{ pathLength: 0.4, opacity: 0 }}
              animate={{ pathLength: 1, opacity: edge.isGhost ? 0.35 : 0.78 }}
              transition={{ duration: 0.32, ease: CRAFT_EASE }}
            />
          ))}

          {/* Commit Nodes & Inline Metadata */}
          {layout.nodes.map((node) => {
            const laneColor = LANE_COLORS[node.lane % LANE_COLORS.length];
            const isSelected = inspectedCommitId === node.commit.id;
            const isHighlighted = activeAnimation?.commitId === node.commit.id;
            const labelX = Math.max(node.x + 16, layout.laneCount * 26 + 26);

            return (
              <motion.g
                key={node.commit.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: node.isOrphaned ? 0.48 : 1, y: 0 }}
                transition={{ duration: 0.28, ease: CRAFT_EASE }}
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-label={`Commit ${node.commit.id}: ${node.commit.message}${node.isHead ? ', current HEAD' : ''}`}
                onClick={() => setInspectedCommit(node.commit.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setInspectedCommit(node.commit.id);
                  }
                }}
              >
                {/* Node Circle */}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isHighlighted ? 8.5 : 7}
                  fill={node.isHead ? laneColor : 'var(--bg-card)'}
                  stroke={isSelected || isHighlighted ? 'var(--accent)' : laneColor}
                  strokeWidth={isSelected || isHighlighted ? 2.5 : 2}
                  strokeDasharray={node.isOrphaned ? '2 2' : undefined}
                />

                {/* Commit Row Card */}
                <foreignObject x={labelX} y={node.y - 22} width={Math.max(145, layout.width - labelX - 6)} height={46}>
                  <div
                    className={`flex flex-col justify-center rounded-lg border px-2 py-1 transition-colors duration-150 ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--bg-raised)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="font-mono text-[11px] font-medium text-[var(--text-primary)]">
                        {node.commit.id}
                      </span>
                      {node.isHead && (
                        <span className="rounded bg-[var(--accent)] px-1 py-0.2 font-mono text-[10px] font-medium text-[var(--accent-ink)]">
                          HEAD
                        </span>
                      )}
                      {node.branchLabels.map((b) => (
                        <span
                          key={b}
                          className="rounded border border-[var(--zone-local-border)] bg-[var(--zone-local-bg)] px-1 font-mono text-[10px] text-[var(--zone-local)]"
                        >
                          {b}
                        </span>
                      ))}
                      {node.remoteLabels.map((r) => (
                        <span
                          key={r}
                          className="rounded border border-[var(--zone-remote-border)] bg-[var(--zone-remote-bg)] px-1 font-mono text-[10px] text-[var(--zone-remote)]"
                        >
                          {r}
                        </span>
                      ))}
                      {node.commit.rebasedFromId && (
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          replayed
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-[var(--text-secondary)]" title={node.commit.message}>
                      {node.commit.message}
                    </p>
                  </div>
                </foreignObject>
              </motion.g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
