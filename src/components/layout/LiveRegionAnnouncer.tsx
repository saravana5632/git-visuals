import { useGitLabStore } from '../../store/useGitLabStore';

export function LiveRegionAnnouncer() {
  const announcement = useGitLabStore((s) => s.liveAnnouncement);

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {announcement}
    </div>
  );
}
