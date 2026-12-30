import { useEffect, useState, type ReactNode } from 'react';
import {
  connectionArtwork,
  connectionCopy,
  openDraftNote,
  type ConnectionView,
} from './connectionPresentation';
import StudioWordmark from '../../ui/StudioWordmark';
import WorkspaceIcon from '../../ui/WorkspaceIcon';
import './connection.css';

function ConnectionIllustration() {
  return (
    <svg
      className="connection-art"
      viewBox="0 0 128 112"
      fill="none"
      aria-hidden="true"
    >
      <path className="connection-frame" d={connectionArtwork.frame} />
      <path className="connection-signal" d={connectionArtwork.signal} />
      <circle className="connection-badge" cx="102" cy="69" r="16" />
      {Object.entries(connectionArtwork.marks).map(([mark, d]) => (
        <path key={mark} className="connection-mark" data-mark={mark} d={d} />
      ))}
    </svg>
  );
}

export function ConnectionScreen({
  state,
  busy = false,
  retry,
  preserveDrafts = false,
  children,
}: {
  state: ConnectionView;
  busy?: boolean;
  retry?: () => void;
  preserveDrafts?: boolean;
  children?: ReactNode;
}) {
  const { title, description } = connectionCopy[state];
  return (
    <main
      className="connection-screen"
      data-state={state}
      data-busy={busy || undefined}
    >
      <div className="connection-content">
        <StudioWordmark />
        <ConnectionIllustration />
        <section
          aria-labelledby="connection-title"
          className="connection-message"
        >
          <div
            role={busy ? 'status' : children ? undefined : 'alert'}
            aria-atomic="true"
          >
            <h1 id="connection-title">{title}</h1>
            <p className="connection-description">{description}</p>
          </div>
          {retry && (
            <button
              className="connection-retry"
              type="button"
              onClick={retry}
              disabled={busy}
            >
              <WorkspaceIcon name="refresh" />
              {busy ? 'Checking connection…' : 'Try again'}
            </button>
          )}
          {children && <div className="connection-form">{children}</div>}
        </section>
        {preserveDrafts && <p className="connection-note">{openDraftNote}</p>}
      </div>
    </main>
  );
}

export function ConnectionRestored() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 5500);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;
  return (
    <div className="connection-restored print-hidden">
      <div role="status" className="connection-restored-copy">
        <WorkspaceIcon name="success" />
        <div>
          <strong>{connectionCopy.restored.title}</strong>
          <p>{connectionCopy.restored.description}</p>
        </div>
      </div>
      <button
        type="button"
        aria-label="Dismiss connection notification"
        onClick={() => setVisible(false)}
      >
        <WorkspaceIcon name="close" />
      </button>
    </div>
  );
}
