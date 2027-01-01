import { useRef, useState } from 'react';
import { imageUrl, mediaCommand, type Version, type Composition } from './api';

const ratios = [
  ['Original', 0],
  ['Free', -1],
  ['1:1', 1],
  ['4:5', 0.8],
  ['3:2', 1.5],
  ['4:3', 4 / 3],
  ['16:9', 16 / 9],
  ['9:16', 9 / 16],
  ['1.91:1', 1.91],
] as const;
const slots = [
  ['original', 'General'],
  ['desktop-hero', 'Desktop hero'],
  ['tablet-hero', 'Tablet hero'],
  ['mobile-hero', 'Mobile hero'],
  ['portfolio', 'Portfolio grid'],
  ['story', 'Story cover'],
  ['service', 'Service cover'],
  ['founder', 'Founder portrait'],
  ['social', 'Social sharing'],
] as const;
const slotRatio: Record<string, number> = {
  'desktop-hero': 16 / 9,
  'tablet-hero': 4 / 3,
  'mobile-hero': 0.8,
  portfolio: 1,
  story: 1.5,
  service: 1.5,
  founder: 0.8,
  social: 1.91,
};
const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const full = (slot = 'original'): Composition => ({
  x: 0,
  y: 0,
  width: 1,
  height: 1,
  focusX: 0.5,
  focusY: 0.5,
  rotation: 0,
  slot,
});
export default function CropEditor({
  media,
  revision,
  version,
  onSaved,
}: {
  media: string;
  revision: number;
  version: Version;
  onSaved: (id: string) => void;
}) {
  const [crop, setCrop] = useState(version.composition);
  const [ratio, setRatio] = useState(0);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [focal, setFocal] = useState(false);
  const drag = useRef<{
    x: number;
    y: number;
    start: Composition;
    pointer: number;
  } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const rotated = crop.rotation === 90 || crop.rotation === 270;
  const width = rotated ? version.height : version.width;
  const height = rotated ? version.width : version.height;
  const aspect = width / height;
  function dimensions(
    value: number,
    zoom: number,
    base: Composition = crop,
    imageAspect = aspect,
  ) {
    const target = value > 0 ? value : imageAspect;
    const w = Math.max(0.05, Math.min(1, target / imageAspect) / zoom);
    const h = Math.max(0.05, Math.min(1, imageAspect / target) / zoom);
    const centerX = base.x + base.width / 2,
      centerY = base.y + base.height / 2;
    setCrop({
      ...base,
      width: w,
      height: h,
      x: clamp(centerX - w / 2, 0, 1 - w),
      y: clamp(centerY - h / 2, 0, 1 - h),
    });
  }
  function size(key: 'width' | 'height', value: number) {
    const max = key === 'width' ? 1 - crop.x : 1 - crop.y;
    setCrop({ ...crop, [key]: clamp(value, 0.05, max) });
  }
  const position = (x: number, y: number) =>
    setCrop((c) => ({
      ...c,
      x: clamp(x, 0, 1 - c.width),
      y: clamp(y, 0, 1 - c.height),
    }));
  const direct = (event: { clientX: number; clientY: number }) => {
    const r = frame.current!.getBoundingClientRect();
    return {
      x: clamp((event.clientX - r.left) / r.width),
      y: clamp((event.clientY - r.top) / r.height),
    };
  };
  const style = {
    left: crop.x * 100 + '%',
    top: crop.y * 100 + '%',
    width: crop.width * 100 + '%',
    height: crop.height * 100 + '%',
  };
  const imageStyle = {
    width: (rotated ? height / width : 1) * 100 + '%',
    height: (rotated ? width / height : 1) * 100 + '%',
    transform: 'translate(-50%,-50%) rotate(' + crop.rotation + 'deg)',
  };
  return (
    <section className="cms-stack">
      <h2 className="cms-subhead">Crop photograph</h2>
      <div className="cms-row">
        <label className="cms-field">
          <span>Placement</span>
          <select
            className="field"
            value={crop.slot}
            onChange={(e) => {
              const slot = e.target.value;
              const pick = slotRatio[slot] ?? 0;
              setRatio(pick);
              dimensions(pick, 1, { ...crop, slot });
            }}
          >
            {slots.map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="cms-field">
          <span>Aspect ratio</span>
          <select
            className="field"
            value={ratio}
            onChange={(e) => {
              const value = Number(e.target.value);
              setRatio(value);
              if (value >= 0) dimensions(value, 1);
            }}
          >
            {ratios.map(([label, value]) => (
              <option value={value} key={label}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn"
          onClick={() => {
            const rotation = ((crop.rotation + 90) %
              360) as Composition['rotation'];
            dimensions(ratio, 1, { ...full(crop.slot), rotation }, 1 / aspect);
          }}
        >
          Rotate 90°
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setCrop(full());
            setRatio(0);
          }}
        >
          Reset
        </button>
      </div>
      <div className="editorial-crop-grid">
        <div className="cms-stack">
          <div
            ref={frame}
            role="group"
            aria-label="Crop canvas"
            tabIndex={0}
            className="editorial-canvas"
            style={{
              aspectRatio: aspect,
              maxWidth: Math.min(760, 530 * aspect),
            }}
            onPointerDown={(event) => {
              const point = direct(event);
              if (focal) {
                setCrop({ ...crop, focusX: point.x, focusY: point.y });
                return;
              }
              drag.current = {
                ...point,
                start: crop,
                pointer: event.pointerId,
              };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const start = drag.current;
              if (!start || start.pointer !== event.pointerId) return;
              const point = direct(event);
              position(
                start.start.x + point.x - start.x,
                start.start.y + point.y - start.y,
              );
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
            onKeyDown={(event) => {
              const directions: Record<string, [number, number]> = {
                ArrowLeft: [-0.01, 0],
                ArrowRight: [0.01, 0],
                ArrowUp: [0, -0.01],
                ArrowDown: [0, 0.01],
              };
              const step = directions[event.key];
              if (!step) return;
              event.preventDefault();
              if (focal)
                setCrop({
                  ...crop,
                  focusX: clamp(crop.focusX + step[0]),
                  focusY: clamp(crop.focusY + step[1]),
                });
              else position(crop.x + step[0], crop.y + step[1]);
            }}
          >
            <img
              src={imageUrl(version.preview)}
              alt=""
              draggable={false}
              style={imageStyle}
            />
            <div className="editorial-crop-rect" style={style} />
            <span
              className="editorial-focal"
              style={{
                left: crop.focusX * 100 + '%',
                top: crop.focusY * 100 + '%',
              }}
            />
          </div>
          <div className="cms-row">
            <button
              type="button"
              className="btn"
              aria-pressed={focal}
              onClick={() => setFocal(!focal)}
            >
              {focal ? 'Move crop instead' : 'Set focal point'}
            </button>
            <label className="cms-field">
              Zoom
              <input
                type="range"
                aria-label="Crop zoom"
                min="1"
                max="4"
                step=".05"
                value={Math.min(
                  4,
                  Math.min(1, (ratio > 0 ? ratio : aspect) / aspect) /
                    crop.width,
                )}
                onChange={(event) =>
                  dimensions(ratio, Number(event.target.value))
                }
              />
            </label>
          </div>
          {ratio === -1 && (
            <div className="cms-row">
              {(['width', 'height'] as const).map((key) => (
                <label className="cms-field" key={key}>
                  Crop {key}
                  <input
                    type="range"
                    min=".05"
                    max="1"
                    step=".01"
                    value={crop[key]}
                    onChange={(event) => size(key, Number(event.target.value))}
                  />
                </label>
              ))}
            </div>
          )}
          <p className="text-sm text-muted">
            Drag or use the arrow keys to position the crop. Switch to focal
            point to position the subject.
          </p>
        </div>
        <div className="cms-stack">
          <strong>Composition preview</strong>
          <div
            className="editorial-canvas editorial-output"
            style={{ aspectRatio: (aspect * crop.width) / crop.height }}
          >
            <div
              style={{
                position: 'absolute',
                width: 100 / crop.width + '%',
                height: 100 / crop.height + '%',
                left: (-crop.x * 100) / crop.width + '%',
                top: (-crop.y * 100) / crop.height + '%',
              }}
            >
              <img
                src={imageUrl(version.preview)}
                alt="Resulting composition"
                draggable={false}
                style={imageStyle}
              />
            </div>
          </div>
        </div>
      </div>
      {error && (
        <p role="alert" className="cms-alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className="btn primary cms-self"
        disabled={working}
        onClick={async () => {
          setWorking(true);
          setError('');
          try {
            const result = await mediaCommand<{ version: string }>(
              '/photos/' + media + '/crop',
              { revision, version: version.id, crop },
            );
            onSaved(result.version);
          } catch (error) {
            setError(
              error instanceof Error
                ? error.message
                : 'Could not save the crop.',
            );
          } finally {
            setWorking(false);
          }
        }}
      >
        {working ? 'Processing crop…' : 'Save crop version'}
      </button>
    </section>
  );
}
