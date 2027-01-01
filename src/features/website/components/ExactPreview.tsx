import { useEffect, useRef, useState } from 'react';
import type { Body, Draft, Kind, MediaChoice } from '../model';
import { exactPath } from '../localSite';
import './exact-preview.css';

const formats = {
  Desktop: [1280, 850],
  Tablet: [768, 900],
  Mobile: [390, 844],
  Landscape: [844, 390],
} as const;
type Format = keyof typeof formats;

export default function ExactPreview({
  origin,
  snapshot,
  body,
  media,
}: {
  origin: string;
  snapshot: Draft;
  body: Body;
  media: MediaChoice[];
}) {
  const kind: Kind = snapshot.head.kind;
  const path = exactPath(kind, snapshot.head.slug);
  const frame = useRef<HTMLIFrameElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const [size, resize] = useState<Format>('Desktop');
  const [width, measure] = useState(0);
  const [fit, fitToScreen] = useState(true);
  const [count, refresh] = useState(0);
  const [ready, setReady] = useState(-1);
  const [compare, setCompare] = useState(false);
  const current =
    compare && snapshot.published ? snapshot.published.body : body;
  const [frameWidth, frameHeight] = formats[size];
  const scale = fit && width ? Math.min(1, width / frameWidth) : 1;
  useEffect(() => {
    const element = wrapper.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      measure(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const onReady = (event: MessageEvent) => {
      if (
        event.origin === origin &&
        event.source === frame.current?.contentWindow &&
        event.data?.kind === 'shree-preview-ready'
      )
        setReady(count);
    };
    window.addEventListener('message', onReady);
    return () => window.removeEventListener('message', onReady);
  }, [count, origin]);
  useEffect(() => {
    if (ready !== count || !path) return;
    frame.current?.contentWindow?.postMessage(
      {
        kind: 'shree-preview-content',
        path,
        content: {
          entries: {
            [kind]: {
              kind,
              body: current,
              assets: media,
              id: snapshot.head._id,
              slug: snapshot.head.slug,
              path,
            },
          },
        },
      },
      origin,
    );
  }, [
    origin,
    ready,
    count,
    kind,
    path,
    current,
    media,
    snapshot.head._id,
    snapshot.head.slug,
  ]);
  return (
    <aside
      ref={panel}
      className="cms-exact-preview"
      aria-label="Exact website preview"
    >
      <h2 className="cms-subhead">Website preview</h2>
      <div className="cms-row" role="group" aria-label="Preview controls">
        {(Object.keys(formats) as Format[]).map((choice) => (
          <button
            type="button"
            key={choice}
            aria-pressed={size === choice}
            className="btn"
            onClick={() => resize(choice)}
          >
            {choice}
          </button>
        ))}
        <button
          type="button"
          className="btn"
          aria-pressed={fit}
          onClick={() => fitToScreen(!fit)}
        >
          Fit to screen
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => refresh(count + 1)}
        >
          Refresh preview
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void panel.current?.requestFullscreen().catch(() => {});
          }}
        >
          Full screen
        </button>
        {snapshot.published && (
          <button
            type="button"
            className="btn"
            aria-pressed={compare}
            onClick={() => setCompare(!compare)}
          >
            Compare current
          </button>
        )}
      </div>
      <div className="cms-exact-viewport" ref={wrapper}>
        <div style={{ width: frameWidth * scale, height: frameHeight * scale }}>
          <iframe
            key={count}
            ref={frame}
            title="Shree Capture website preview"
            src={origin + '/__website-preview/' + snapshot.head._id}
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin"
            style={{
              width: frameWidth,
              height: frameHeight,
              transform: 'scale(' + scale + ')',
            }}
          />
        </div>
      </div>
    </aside>
  );
}
