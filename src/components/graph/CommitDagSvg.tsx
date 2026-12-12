import { memo, useMemo, useState } from 'react';
import { m } from 'framer-motion';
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

export const CommitDagSvg = memo(function CommitDagSvg() {
  const repoState = useGitLabStore((s) => s.repoState);
  const showOrphanCommits = useGitLabStore((s) => s.showOrphanCommits);
  const setShowOrphanCommits = useGitLabStore((s) => s.setShowOrphanCommits);
  const setInspectedCommit = useGitLabStore((s) => s.setInspectedCommit);
  const inspectedCommitId = useGitLabStore((s) => s.inspectedCommitId);
  const activeCommitId = useGitLabStore((s) => s.activeAnimation?.commitId ?? null);

  const [zoom, setZoom] = useState(1);

  const layout = useMemo(
    () => computeDagLayout(repoState, { showOrphans: showOrphanCommits }),
    [repoState, showOrphanCommits],
  );

  const hasOrphans = repoState.orphanedCommitIds.length > 0;
  const showZoomControls = layout.nodes.length >= 3 || zoom !== 1;
  const showControls = hasOrphans || showZoomControls;

  const { effectiveWidth, effectiveHeight } = useMemo(() => {
    if (layout.nodes.length === 0) {
      return { effectiveWidth: layout.width, effectiveHeight: layout.height };
    }
    const maxLabelX = Math.max(
      ...layout.nodes.map((node) => Math.max(node.x + 16, layout.laneCount * 26 + 24)),
    );
    return {
      effectiveWidth: Math.max(layout.width, maxLabelX + 184),
      effectiveHeight: layout.height + (showControls ? 28 : 8),
    };
  }, [layout, showControls]);

  if (layout.nodes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-hairline)] px-4 py-6 text-center">
        <p className="text-xs text-[var(--text-muted)]">No commits yet</p>
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="max-h-96 flex-1 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-page)]">
        <svg
          width={Math.round(effectiveWidth * zoom)}
          height={Math.round(effectiveHeight * zoom)}
          viewBox={`0 0 ${effectiveWidth} ${effectiveHeight}`}
          role="group"
          aria-label="Local repository commit history graph"
          className="block min-w-full"
        >
          {/* Edges */}
          {layout.edges.map((edge) => (
            <m.path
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
            const isHighlighted = activeCommitId === node.commit.id;
            const labelX = Math.max(node.x + 16, layout.laneCount * 26 + 24);
            const pillWidth = Math.max(168, effectiveWidth - labelX - 8);

            return (
              <m.g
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
                <foreignObject x={labelX} y={node.y - 25} width={pillWidth} height={52}>
                  <div
                    className={`flex h-full flex-col justify-center gap-1 rounded-xl border px-3 py-1.5 transition-[border-color] duration-150 ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--bg-raised)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 overflow-hidden">
                      <span className="shrink-0 font-mono text-[11px] font-medium text-[var(--text-primary)]">
                        {node.commit.id}
                      </span>
                      {node.isHead && (
                        <span className="shrink-0 rounded-md bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[10px] leading-none font-medium text-[var(--accent-ink)]">
                          HEAD
                        </span>
                      )}
                      {node.branchLabels.map((b) => (
                        <span
                          key={b}
                          className="shrink-0 rounded-md border border-[var(--zone-local-border)] bg-[var(--zone-local-bg)] px-1.5 py-0.5 font-mono text-[10px] leading-none font-medium text-[var(--zone-local)]"
                        >
                          {b}
                        </span>
                      ))}
                      {node.remoteLabels.map((r) => (
                        <span
                          key={r}
                          className="shrink-0 rounded-md border border-[var(--zone-remote-border)] bg-[var(--zone-remote-bg)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--zone-remote)]"
                        >
                          {r}
                        </span>
                      ))}
                      {node.commit.rebasedFromId && (
                        <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                          replayed
                        </span>
                      )}
                    </div>
                    <p
                      className="truncate text-xs leading-tight text-[var(--text-secondary)]"
                      title={node.commit.message}
                    >
                      {node.commit.message}
                    </p>
                  </div>
                </foreignObject>
              </m.g>
            );
          })}
        </svg>
      </div>

      {showControls && (
        <div className="absolute right-2 bottom-2 z-10 flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)]/95 p-0.5 backdrop-blur-xs">
          {hasOrphans && (
            <button
              type="button"
              onClick={() => setShowOrphanCommits(!showOrphanCommits)}
              title="Toggle faded orphaned or rebased commits"
              className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              {showOrphanCommits ? (
                <Eye size={16} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <EyeOff size={16} strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>Ghosts</span>
            </button>
          )}
          {showZoomControls && (
            <>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                aria-label="Zoom out commit graph"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <ZoomOut size={16} strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                aria-label="Reset commit graph zoom"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <Maximize2 size={16} strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
                aria-label="Zoom in commit graph"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <ZoomIn size={16} strokeWidth={1.5} />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
});
