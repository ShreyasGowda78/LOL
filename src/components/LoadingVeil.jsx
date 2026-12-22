import { useRoseStore } from '../store/useRoseStore';

export default function LoadingVeil() {
  const ready = useRoseStore((s) => s.ready);
  const loadingMessage = useRoseStore((s) => s.loadingMessage);
  const loadingProgress = useRoseStore((s) => s.loadingProgress);

  return (
    <div
      className={`loading-veil ${ready ? 'fade-out' : ''}`}
      aria-live="polite"
      aria-hidden={ready}
    >
      <div className="loading-inner">
        <div className="loading-emblem" aria-hidden="true" />
        <h1 className="loading-title">Language of Love</h1>
        <p className="loading-status">{loadingMessage}</p>
        <div className="loading-track">
          <div className="loading-bar" style={{ width: `${loadingProgress}%` }} />
        </div>
      </div>
    </div>
  );
}
