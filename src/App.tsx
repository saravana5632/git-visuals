import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { BookOpen, Layers, Terminal } from 'lucide-react';
import { ConflictResolverModal } from './components/editors/ConflictResolverModal';
import { FileInspectorModal } from './components/editors/FileInspectorModal';
import { CommandExplainerPanel } from './components/explainer/CommandExplainerPanel';
import { DangerConfirmModal } from './components/layout/DangerConfirmModal';
import { GitVsGithubModal } from './components/layout/GitVsGithubModal';
import { HeaderBar } from './components/layout/HeaderBar';
import { LiveRegionAnnouncer } from './components/layout/LiveRegionAnnouncer';
import { ChallengePanel } from './components/modes/ChallengePanel';
import { PracticePanel } from './components/modes/PracticePanel';
import { CommandLibrarySidebar } from './components/sidebar/CommandLibrarySidebar';
import { InteractiveTerminal } from './components/terminal/InteractiveTerminal';
import { PipelineCanvas } from './components/visualizer/PipelineCanvas';
import { useGitLabStore } from './store/useGitLabStore';

export function App() {
  const mode = useGitLabStore((s) => s.mode);
  const theme = useGitLabStore((s) => s.theme);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'visualizer' | 'terminal' | 'guide'>('visualizer');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const rightPanel =
    mode === 'learn' ? (
      <CommandExplainerPanel />
    ) : mode === 'practice' ? (
      <PracticePanel />
    ) : (
      <ChallengePanel />
    );

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg-page)] text-[var(--text-primary)]">
        <LiveRegionAnnouncer />
        <HeaderBar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((o) => !o)}
        />

        {/* Mobile View Switcher (< lg) */}
        <div className="flex border-b border-[var(--border-hairline)] bg-[var(--bg-sidebar)] px-3 py-1.5 lg:hidden">
          <div className="grid w-full grid-cols-3 gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] p-0.5">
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
                className={`flex h-7 items-center justify-center gap-1.5 rounded-md text-xs font-medium ${
                  mobilePane === id
                    ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon size={13} strokeWidth={1.5} />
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
              <div className="relative z-50 h-full">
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
                mobilePane === 'terminal' ? 'flex flex-1 flex-col' : 'hidden lg:block'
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
            } h-full w-full shrink-0 border-l border-[var(--border-hairline)] bg-[var(--bg-sidebar)] lg:static lg:block lg:w-80`}
          >
            {rightPanel}
          </aside>
        </div>

        {/* Modals */}
        <FileInspectorModal />
        <ConflictResolverModal />
        <DangerConfirmModal />
        <GitVsGithubModal />
      </div>
    </MotionConfig>
  );
}

export default App;
