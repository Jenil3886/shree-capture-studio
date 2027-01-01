import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { postJson, requestJson } from '../../../services/http/request';
import { readWebsite, problem } from '../api';
import { showDate } from '../model';

const stages = {
  queued: 'Queued',
  building: 'Building website',
  validating: 'Checking pages and files',
  ready: 'Ready to activate',
  activating: 'Activating locally',
  verified: 'Verified locally',
  failed: 'Publication failed',
  cancelled: 'Cancelled',
  reconcile: 'Confirming serving status',
};
type Stage = keyof typeof stages;
type Item = {
  release: string;
  stage: Stage;
  attempt: number;
  reason?: string;
  createdAt: string;
  updatedAt: string;
  checksum: string;
  artifact?: string;
  routes?: number;
  locked: boolean;
  source: { revision: string; tree: string };
  events: { stage: Stage; at: string }[];
};
type Result = {
  health?: {
    at?: string;
    online: boolean;
    storage: boolean | null;
    queued: number;
    oldest?: string;
    verified?: string;
    failed?: string;
    reconcile: number;
  };
  items: Item[];
  active: string | null;
};
export function Publication({
  selected,
  prepared,
  open,
  refresh,
}: {
  selected: string | null;
  prepared: boolean;
  open: (release: string) => void;
  refresh: () => void;
}) {
  const [data, set] = useState<Result>();
  const [error, message] = useState('');
  const [busy, lock] = useState(false);
  const [retry, poll] = useState(0);
  const previous = useRef<string | null | undefined>(undefined);
  const update = useEffectEvent(refresh);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function read() {
      try {
        const value = await readWebsite<Result>(
          '/publishing',
          controller.signal,
        );
        if (controller.signal.aborted) return;
        set(value);
        if (previous.current !== undefined && previous.current !== value.active)
          update();
        previous.current = value.active;
        timer = window.setTimeout(
          read,
          value.items.some((job) => job.locked) ? 950 : 7000,
        );
      } catch {
        if (!controller.signal.aborted)
          message(
            'Unable to check the queue. Refresh status before submitting again.',
          );
      }
    }
    void read();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [retry]);
  async function submit(release: string, action: string) {
    if (busy) return;
    lock(true);
    message('');
    try {
      await requestJson(
        '/workspace/website/publishing',
        postJson({ release, action, key: crypto.randomUUID() }),
        { checkSession: true, includeErrorDetails: true },
      );
      poll((v) => v + 1);
    } catch (e) {
      message(
        problem(e)?.message ??
          'Refresh status to check whether the request was received.',
      );
    } finally {
      lock(false);
    }
  }
  const current = data?.items.find((i) => i.locked);
  const item =
    data?.items.find((i) => i.release === selected) ??
    current ??
    data?.items[0];
  const canQueue =
    data &&
    prepared &&
    selected &&
    !data.items.some((i) => i.release === selected);
  return (
    <section
      className="cms-panel cms-stack"
      style={{ overflowWrap: 'anywhere' }}
    >
      <h2 className="cms-subhead">Local publication</h2>
      <p role="status">
        {current
          ? stages[current.stage] + ' · You can leave this page.'
          : data?.active
            ? 'Serving locally · ' + data.active.slice(0, 8)
            : data
              ? 'No local website active.'
              : 'Checking status…'}
      </p>
      {data?.health && (
        <details>
          <summary>
            Worker {data.health.online ? 'responding' : 'unconfirmed'} ·{' '}
            {data.health.queued} queued · {data.health.reconcile} to reconcile
          </summary>
          <p>
            Last heartbeat{' '}
            {data.health.at ? showDate(data.health.at) : 'unknown'} · Local
            archive access{' '}
            {data.health.storage === null
              ? 'unknown'
              : data.health.storage
                ? 'available'
                : 'unavailable'}
          </p>
          <p>
            Oldest queued{' '}
            {data.health.oldest ? showDate(data.health.oldest) : 'none'} · Last
            verified{' '}
            {data.health.verified ? showDate(data.health.verified) : 'none'} ·
            Last failure{' '}
            {data.health.failed ? showDate(data.health.failed) : 'none'}
          </p>
          <p>
            Backup unverified here. Check System Health for recovery details.
          </p>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="cms-row">
        {canQueue && (
          <button
            className="btn primary"
            disabled={busy || !!current}
            onClick={() => void submit(selected, 'queue')}
          >
            Queue local publication
          </button>
        )}
        {current &&
          ['queued', 'building', 'validating', 'ready'].includes(
            current.stage,
          ) && (
            <button
              className="btn"
              disabled={busy}
              onClick={() => void submit(current.release, 'cancel')}
            >
              Cancel publication
            </button>
          )}
        {item?.stage === 'failed' && item.attempt < 5 && (
          <button
            className="btn"
            disabled={busy || !!current}
            onClick={() => void submit(item.release, 'retry')}
          >
            Retry publication
          </button>
        )}
        <button
          className="btn"
          onClick={() => {
            message('');
            poll((v) => v + 1);
          }}
        >
          Refresh status
        </button>
      </div>
      {item && (
        <div className="cms-stack">
          <strong>
            {stages[item.stage]} · {item.release.slice(0, 8)}
          </strong>
          {item.reason && <p>{item.reason}</p>}
          <details>
            <summary>Publication details</summary>
            <p>
              Source {item.source.revision.slice(0, 10)} · snapshot{' '}
              {item.source.tree.slice(0, 10)} · attempt {item.attempt}
            </p>
            <p>
              Content {item.checksum.slice(0, 12)}{' '}
              {item.artifact &&
                ' · Artifact ' +
                  item.artifact.slice(0, 12) +
                  ' · ' +
                  item.routes +
                  ' pages'}
            </p>
            <ol>
              {item.events.map((e, i) => (
                <li key={i}>
                  {stages[e.stage]} · {showDate(e.at)}
                </li>
              ))}
            </ol>
          </details>
        </div>
      )}
      <details>
        <summary>Recent publications</summary>
        <ul className="cms-simple-list">
          {data?.items.map((i) => (
            <li key={i.release}>
              <span>
                {showDate(i.createdAt)} · {stages[i.stage]} ·{' '}
                {i.release.slice(0, 8)}{' '}
                {i.stage === 'verified' && i.release !== data.active
                  ? ' · Restore requires fresh checks'
                  : ''}
              </span>
              <button className="btn" onClick={() => open(i.release)}>
                Review release
              </button>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
