import { lazy, Suspense, useEffect, useState } from 'react';
import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion';
import { BookOpen, Layers, Terminal } from 'lucide-react';
import { ConflictResolverModal } from './components/editors/ConflictResolverModal';
import { CommandExplainerPanel } from './components/explainer/CommandExplainerPanel';
import { HeaderBar } from './components/layout/HeaderBar';
import { LiveRegionAnnouncer } from './components/layout/LiveRegionAnnouncer';
import { ChallengePanel } from './components/modes/ChallengePanel';
import { PracticePanel } from './components/modes/PracticePanel';
import { CommandLibrarySidebar } from './components/sidebar/CommandLibrarySidebar';
import { InteractiveTerminal } from './components/terminal/InteractiveTerminal';
import { PipelineCanvas } from './components/visualizer/PipelineCanvas';
import { useGitLabStore } from './store/useGitLabStore';

const FileInspectorModal = lazy(() =>
  import('./components/editors/FileInspectorModal').then((m) => ({
    default: m.FileInspectorModal,
  })),
);
const DangerConfirmModal = lazy(() =>
  import('./components/layout/DangerConfirmModal').then((m) => ({
    default: m.DangerConfirmModal,
  })),
);
const GitVsGithubModal = lazy(() =>
  import('./components/layout/GitVsGithubModal').then((m) => ({
    default: m.GitVsGithubModal,
  })),
);

export function App() {
  const mode = useGitLabStore((s) => s.mode);
  const theme = useGitLabStore((s) => s.theme);
  const hasInspectedItem = useGitLabStore(
    (s) => s.inspectedFilePath !== null || s.inspectedCommitId !== null,
  );
  const hasPendingConfirmation = useGitLabStore((s) => s.pendingConfirmation !== null);
  const hasReferenceModal = useGitLabStore((s) => s.isGitVsGithubOpen || s.isGlossaryOpen);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'visualizer' | 'terminal' | 'guide'>('visualizer');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!isSidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSidebarOpen]);

  const rightPanel =
    mode === 'learn' ? (
      <CommandExplainerPanel />
    ) : mode === 'practice' ? (
      <PracticePanel />
    ) : (
      <ChallengePanel />
    );

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg-page)] text-[var(--text-primary)]">
        <LiveRegionAnnouncer />
        <HeaderBar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((o) => !o)}
        />

        {/* Mobile View Switcher (< lg) */}
        <div className="flex border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] px-3 py-2 lg:hidden">
          <div
            role="group"
            aria-label="Mobile workspace view"
            className="grid w-full grid-cols-3 gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-1"
          >
            {(
              [
                { id: 'visualizer', label: 'Visualizer', Icon: Layers },
                { id: 'terminal', label: 'Terminal', Icon: Terminal },
                { id: 'guide', label: mode === 'learn' ? 'Explainer' : mode === 'practice' ? 'Drill' : 'Challenge', Icon: BookOpen },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMobilePane(id)}
                aria-pressed={mobilePane === id}
                className={`flex h-7 items-center justify-center gap-1 rounded-md text-xs font-medium transition-colors duration-150 ease-craft ${
                  mobilePane === id
                    ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] shadow-[var(--top-highlight)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Desktop Left Sidebar */}
          <div className="hidden h-full lg:block">
            <CommandLibrarySidebar />
          </div>

          {/* Mobile/Tablet Slide-Over Sidebar Drawer */}
          {isSidebarOpen && (
            <div className="fixed inset-0 z-40 flex lg:hidden">
              <div
                className="fixed inset-0 bg-black/50"
                onClick={() => setIsSidebarOpen(false)}
                aria-hidden="true"
              />
              <div className="relative z-50 h-full shadow-[var(--shadow-floating)]">
                <CommandLibrarySidebar onCloseMobile={() => setIsSidebarOpen(false)} />
              </div>
            </div>
          )}

          {/* Main Stage + Bottom Terminal */}
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div
              className={`min-h-0 flex-1 flex-col overflow-hidden ${
                mobilePane === 'visualizer' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              <PipelineCanvas />
            </div>

            <div
              className={`${
                mobilePane === 'terminal' ? 'flex min-h-0 flex-1 flex-col' : 'hidden lg:block'
              }`}
            >
              <InteractiveTerminal />
            </div>
          </main>

          {/* Responsive Right Explainer / Mode Panel (single DOM tree for desktop & mobile) */}
          <aside
            aria-label="Command guidance and learning mode"
            className={`${
              mobilePane === 'guide'
                ? 'absolute inset-0 z-30 block'
                : 'hidden'
            } h-full w-full shrink-0 overflow-hidden border-l border-[var(--border-hairline)] bg-[var(--bg-sidebar)] lg:static lg:block lg:w-72 xl:w-80`}
          >
            {rightPanel}
          </aside>
        </div>

        {/* Modals */}
        <ConflictResolverModal />
        <Suspense fallback={null}>
          {hasInspectedItem && <FileInspectorModal />}
          {hasPendingConfirmation && <DangerConfirmModal />}
          {hasReferenceModal && <GitVsGithubModal />}
        </Suspense>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}

export default App;
