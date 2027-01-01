import { useEffect, useRef, useState } from 'react';
import type { BusinessProfile, Settings } from '../../../types/model';
import { apiUrl, requestJson } from '../../../services/http/request';
import { Field } from '../../../components/ui/ui';
import './brand-fields.css';

const slots = [
  [
    'logo',
    'Primary business logo',
    'Website header and mobile navigation',
    '900 × 250',
  ],
  ['alternateLogo', 'Alternate logo', 'Website footer', '900 × 250'],
  ['icon', 'Compact brand icon', 'Website image loading', '256 × 256'],
  ['favicon', 'Website favicon', 'Browser tab', '64 × 64'],
  ['documentLogo', 'Document logo', 'New document header', '800 × 220'],
  [
    'watermark',
    'Document watermark',
    'Centered behind new documents',
    '1000 × 1000',
  ],
  [
    'socialImage',
    'Social sharing image',
    'Link previews after static regeneration',
    '1200 × 630',
  ],
] as const;
const webFiles = [
  '/brand/header-wordmark.webp',
  '/brand/footer-wordmark.webp',
  '/brand/wordmark-light.webp',
  '/brand/wordmark-dark.webp',
  '/brand/favicon.png',
];
const documentFiles = [
  '/brand/shree-capture-dark.png',
  '/brand/shree-capture-light.png',
];
type Asset = {
  _id: string;
  filename: string;
  createdAt: string;
  width: number;
  height: number;
  bytes: number;
  lifecycle: 'draft' | 'retained';
};
type Branding = NonNullable<BusinessProfile['branding']>;
type Slot = (typeof slots)[number][0];
const assetPath = (id: string) => '/api/branding/assets/' + id;

function previewSource(value: string, slot: Slot) {
  if (value.startsWith('/api/')) return apiUrl(value.slice(4));
  if (slot === 'watermark' || slot === 'documentLogo') return value;
  return (import.meta.env.VITE_PORTFOLIO_URL?.replace(/\/$/, '') ?? '') + value;
}

export default function BrandFields({
  draft,
  set,
  onUploading,
}: {
  draft: Settings;
  set: (patch: Partial<Settings>) => void;
  onUploading: (busy: boolean) => void;
}) {
  const profile = draft.businessProfile ?? {};
  const branding = profile.branding ?? {};
  const pendingProfile = useRef(profile);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [task, setTask] = useState<{ slot: Slot; file: File }>();
  const [progress, setProgress] = useState<number>();
  const [message, setMessage] = useState('');
  const upload = useRef<XMLHttpRequest | null>(null);
  useEffect(() => {
    pendingProfile.current = profile;
  });
  useEffect(() => {
    const controller = new AbortController();
    void requestJson<Asset[]>('/branding', { signal: controller.signal })
      .then((v) => {
        setAssets(v);
        setLoadError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => () => upload.current?.abort(), []);

  function change(fields: Partial<Branding>) {
    const current = pendingProfile.current;
    const updated = {
      ...current,
      branding: { ...current.branding, ...fields },
    };
    pendingProfile.current = updated;
    set({ businessProfile: updated });
  }

  function choose(slot: Slot, file?: File) {
    if (!file) return;
    setMessage('');
    if (
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
      file.size > 4 * 1024 * 1024
    ) {
      setMessage('Choose a PNG, JPEG or WebP image up to 4 MiB.');
      return;
    }
    setTask({ slot, file });
  }

  async function discard(asset: Asset) {
    try {
      await requestJson('/branding/' + asset._id + '/discard', {
        method: 'POST',
      });
      setAssets((items) => items.filter((item) => item._id !== asset._id));
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Could not discard this upload.',
      );
    }
  }

  function send() {
    if (!task || upload.current) return;
    setMessage('');
    setProgress(0);
    onUploading(true);
    const xhr = new XMLHttpRequest();
    upload.current = xhr;
    xhr.open('POST', apiUrl('/branding'));
    xhr.withCredentials = true;
    xhr.responseType = 'json';
    xhr.timeout = 30_000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        setProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      const asset = xhr.response as Asset | { message?: string } | null;
      if (xhr.status === 201 && asset && '_id' in asset) {
        setAssets((list) => [asset, ...list]);
        change({ [task.slot]: assetPath(asset._id) });
        setTask(undefined);
        return;
      }
      setMessage(
        (asset && 'message' in asset && asset.message) ||
          'Upload failed. Try again.',
      );
    };
    xhr.onerror = xhr.ontimeout = () => setMessage('Upload failed. Try again.');
    xhr.onloadend = () => {
      upload.current = null;
      setProgress(undefined);
      onUploading(false);
    };
    const form = new FormData();
    form.append('image', task.file);
    xhr.send(form);
  }

  return (
    <div className="stack min-w-0">
      <p className="text-sm text-muted">
        Upload or reuse images, then save to apply them. Issued documents keep
        their saved branding.
      </p>
      {loadError && (
        <div role="alert">
          Unable to load previous images.{' '}
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="btn"
          >
            Try again
          </button>
        </div>
      )}
      {message && (
        <p role="alert" className="text-danger">
          {message}
        </p>
      )}
      {slots.map(([slot, label, usage, recommended]) => {
        const value = branding[slot];
        const stored = assets.find((item) => assetPath(item._id) === value);
        const fallback =
          slot === 'documentLogo'
            ? '/brand/shree-capture-dark.png'
            : slot === 'watermark'
              ? '/logo/Antique%20gold%20capture%20symbol-1.png'
              : slot === 'favicon'
                ? '/brand/favicon.png'
                : slot === 'icon'
                  ? '/brand/emblem.webp'
                  : slot === 'alternateLogo'
                    ? '/brand/footer-wordmark.webp'
                    : '/brand/header-wordmark.webp';
        return (
          <section
            key={slot}
            className="brand-position grid min-w-0 gap-3 border-t border-line py-4"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (!upload.current) choose(slot, event.dataTransfer.files[0]);
            }}
          >
            <h3 className="font-semibold">{label}</h3>
            <p className="text-sm text-muted">
              {usage}. Recommended {recommended} px.
            </p>
            <div className="brand-preview">
              {['Light', 'Dark'].map((theme) => (
                <div key={theme} className={theme.toLowerCase()}>
                  <img
                    src={previewSource(value ?? fallback, slot)}
                    alt={label + ' on ' + theme.toLowerCase()}
                  />
                </div>
              ))}
            </div>
            {stored && (
              <p className="break-all text-sm text-muted">
                {stored.filename} · {stored.width} × {stored.height} px ·{' '}
                {Math.ceil(stored.bytes / 1024)} KiB
              </p>
            )}
            <Field label={label}>
              <select
                className="field min-h-11 w-full"
                value={value ?? ''}
                onChange={(event) =>
                  change({ [slot]: event.target.value || undefined })
                }
              >
                <option value="">Bundled default</option>
                {(slot === 'documentLogo' || slot === 'watermark'
                  ? documentFiles
                  : webFiles
                ).map((path) => (
                  <option key={path} value={path}>
                    {path.split('/').at(-1)}
                  </option>
                ))}
                {value?.startsWith('/api/') && !stored && (
                  <option value={value}>Current saved version</option>
                )}
                <optgroup label="Uploaded and previous versions">
                  {assets.map((asset) => (
                    <option key={asset._id} value={assetPath(asset._id)}>
                      {asset.filename} ·{' '}
                      {new Date(asset.createdAt).toLocaleDateString()}
                    </option>
                  ))}
                </optgroup>
              </select>
            </Field>
            <Field label={'Choose image for ' + label}>
              <input
                className="block w-full min-w-0 text-sm"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={progress !== undefined}
                onChange={(event) => {
                  choose(slot, event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </Field>
            {task?.slot === slot && (
              <div className="stack">
                <PendingImage file={task.file} />
                {progress !== undefined && (
                  <progress
                    max={100}
                    value={progress}
                    aria-label="Upload progress"
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    className="btn"
                    type="button"
                    disabled={progress !== undefined}
                    onClick={send}
                  >
                    {message ? 'Retry upload' : 'Upload to preview'}
                  </button>
                  <button
                    className="btn"
                    type="button"
                    onClick={() => {
                      upload.current?.abort();
                      setTask(undefined);
                      setMessage('');
                    }}
                  >
                    Cancel upload
                  </button>
                </div>
              </div>
            )}
          </section>
        );
      })}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={branding.watermarkEnabled ?? true}
          onChange={(event) =>
            change({ watermarkEnabled: event.target.checked })
          }
        />
        Show watermark on new documents
      </label>
      <Field label="Watermark opacity">
        <input
          type="range"
          min={2}
          max={20}
          value={Math.round((branding.watermarkOpacity ?? 0.06) * 100)}
          onChange={(event) =>
            change({ watermarkOpacity: Number(event.target.value) / 100 })
          }
        />
      </Field>
      <Field label="Watermark size">
        <input
          type="range"
          min={20}
          max={70}
          value={branding.watermarkSize ?? 55}
          onChange={(event) =>
            change({ watermarkSize: Number(event.target.value) })
          }
        />
      </Field>
      {assets.some(
        (asset) =>
          asset.lifecycle === 'draft' &&
          !Object.values(branding).includes(assetPath(asset._id)),
      ) && (
        <section className="grid min-w-0 gap-2">
          <h3 className="font-semibold">Unused uploads</h3>
          {assets
            .filter(
              (asset) =>
                asset.lifecycle === 'draft' &&
                !Object.values(branding).includes(assetPath(asset._id)),
            )
            .map((asset) => (
              <div
                key={asset._id}
                className="flex flex-wrap items-center gap-2"
              >
                <span className="break-all text-sm">{asset.filename}</span>
                <button
                  type="button"
                  className="btn"
                  onClick={() => void discard(asset)}
                >
                  Discard unused upload
                </button>
              </div>
            ))}
        </section>
      )}
      <div className="brand-paper" aria-label="Document preview">
        {branding.watermarkEnabled !== false && (
          <img
            className="brand-paper-watermark"
            alt=""
            src={previewSource(
              branding.watermark ??
                '/logo/Antique%20gold%20capture%20symbol-1.png',
              'watermark',
            )}
            style={{
              width: (branding.watermarkSize ?? 55) + '%',
              opacity: branding.watermarkOpacity ?? 0.06,
            }}
          />
        )}
        <img
          className="brand-paper-logo"
          alt={draft.name}
          src={previewSource(
            branding.documentLogo ?? '/brand/shree-capture-dark.png',
            'documentLogo',
          )}
        />
        <strong>Estimate</strong>
        <p>{draft.name}</p>
      </div>
    </div>
  );
}

function PendingImage({ file }: { file: File }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(file);
    const frame = requestAnimationFrame(() => setUrl(next));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(next);
    };
  }, [file]);
  return (
    <div className="min-w-0">
      <p className="break-all text-sm">{file.name}</p>
      {url && (
        <img
          className="max-h-24 max-w-full object-contain"
          src={url}
          alt="Selected image preview"
        />
      )}
    </div>
  );
}
