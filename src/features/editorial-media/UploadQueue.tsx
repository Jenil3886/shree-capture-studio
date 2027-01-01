import { useEffect, useRef, useState } from 'react';
import { base, imageUrl } from './api';
type Job = {
  id: string;
  file: File;
  state:
    'queued' | 'uploading' | 'processing' | 'ready' | 'cancelled' | 'failed';
  progress: number;
  message?: string;
};
const label: Record<Job['state'], string> = {
  queued: 'Queued',
  uploading: 'Uploading',
  processing: 'Processing',
  ready: 'Ready',
  cancelled: 'Cancelled',
  failed: 'Failed',
};
const maxJobs = 20;
export function UploadQueue({
  onUploaded,
  replace,
}: {
  onUploaded: (id: string, version: string) => void;
  replace?: { id: string; revision: number };
}) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [notice, setNotice] = useState('');
  const [drag, setDrag] = useState(false);
  const active = useRef<{ id: string; xhr: XMLHttpRequest } | undefined>(
    undefined,
  );
  const status = useRef(onUploaded);
  useEffect(() => {
    status.current = onUploaded;
  }, [onUploaded]);
  useEffect(
    () => () => {
      const pending = active.current;
      if (pending) {
        pending.xhr.onloadend = null;
        pending.xhr.abort();
      }
    },
    [],
  );
  const update = (id: string, patch: Partial<Job>) =>
    setJobs((all) =>
      all.map((job) => (job.id === id ? { ...job, ...patch } : job)),
    );
  useEffect(() => {
    const queued = jobs.find(({ state }) => state === 'queued');
    if (!queued || active.current) return;
    const xhr = new XMLHttpRequest();
    active.current = { id: queued.id, xhr };
    xhr.open(
      'POST',
      imageUrl(
        base +
          '/uploads' +
          (replace
            ? '?replace=' + replace.id + '&revision=' + replace.revision
            : ''),
      ),
    );
    xhr.withCredentials = true;
    xhr.responseType = 'json';
    xhr.timeout = 180_000;
    update(queued.id, { state: 'uploading', progress: 0, message: undefined });
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        update(queued.id, {
          progress: Math.min(
            100,
            Math.round((event.loaded / event.total) * 100),
          ),
        });
    };
    xhr.upload.onload = () =>
      update(queued.id, { state: 'processing', progress: 100 });
    xhr.onload = () => {
      const result = xhr.response as {
        id?: string;
        version?: string;
        message?: string;
      } | null;
      if (xhr.status === 201 && result?.id && result.version) {
        update(queued.id, { state: 'ready', progress: 100 });
        status.current(result.id, result.version);
      } else
        update(queued.id, {
          state: 'failed',
          message: result?.message ?? 'The upload failed. Try again.',
        });
    };
    xhr.onerror = xhr.ontimeout = () =>
      update(queued.id, {
        state: 'failed',
        message: 'The connection ended. Retry this photograph.',
      });
    xhr.onabort = () => update(queued.id, { state: 'cancelled' });
    xhr.onloadend = () => {
      active.current = undefined;
      setJobs((all) => [...all]);
    };
    const form = new FormData();
    form.append('image', queued.file);
    xhr.send(form);
  }, [jobs, replace]);
  function add(added: File[]) {
    setNotice('');
    const files = replace ? added.slice(0, 1) : added;
    const valid = files.filter(
      (file) =>
        ['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(
          file.type,
        ) ||
        (!file.type && /\.(jpe?g|png|webp|avif)$/i.test(file.name)),
    );
    const invalid = files.length !== valid.length;
    if (invalid || jobs.length + valid.length > maxJobs)
      setNotice(
        invalid
          ? 'Choose JPEG, PNG, WebP or AVIF images.'
          : 'The queue holds 20 files. Clear completed uploads to add more.',
      );
    setJobs((previous) => [
      ...previous,
      ...valid
        .slice(0, Math.max(0, maxJobs - previous.length))
        .map((file): Job => ({
          id: crypto.randomUUID(),
          file,
          state: 'queued',
          progress: 0,
        })),
    ]);
  }
  const percent = jobs.length
    ? Math.round(
        jobs.reduce(
          (sum, job) => sum + (job.state === 'ready' ? 100 : job.progress),
          0,
        ) / jobs.length,
      )
    : 0;
  return (
    <div className="cms-stack">
      <label
        className={'editorial-drop' + (drag ? ' editorial-drag' : '')}
        onDragOver={(event) => {
          event.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDrag(false);
          add([...event.dataTransfer.files]);
        }}
      >
        <strong>
          {replace
            ? 'Choose replacement photograph'
            : 'Drop photographs here or choose files'}
        </strong>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,.avif"
          multiple={!replace}
          onChange={(event) => {
            add(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
      </label>
      {notice && <p role="alert">{notice}</p>}
      {jobs.length > 0 && (
        <>
          <label className="cms-stack">
            <span>Overall upload progress · {percent}%</span>
            <progress value={percent} max={100} />
          </label>
          <ul className="cms-simple-list">
            {jobs.map((job) => (
              <li key={job.id}>
                <div>
                  <strong>{job.file.name}</strong>
                  <p role="status">
                    {label[job.state]}
                    {job.state === 'uploading'
                      ? ' · ' + job.progress + '%'
                      : ''}
                    {job.message ? ' · ' + job.message : ''}
                  </p>
                </div>
                {['queued', 'uploading', 'processing'].includes(job.state) && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      active.current?.id === job.id
                        ? active.current.xhr.abort()
                        : update(job.id, { state: 'cancelled' })
                    }
                  >
                    Cancel
                  </button>
                )}
                {['failed', 'cancelled'].includes(job.state) && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      update(job.id, {
                        state: 'queued',
                        progress: 0,
                        message: undefined,
                      })
                    }
                  >
                    Retry
                  </button>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn cms-self"
            onClick={() =>
              setJobs((all) =>
                all.filter(
                  ({ state }) => state !== 'ready' && state !== 'cancelled',
                ),
              )
            }
          >
            Clear completed uploads
          </button>
        </>
      )}
    </div>
  );
}
