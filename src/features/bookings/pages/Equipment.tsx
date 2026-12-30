import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { studioRequest } from '../../../services/http/api';
import { uid } from '../../../types/model';
import { Panel } from '../../../components/ui/ui';
import { type Asset, type Gear, url, err, when } from '../bookingOperationsModel';
import { Form } from '../components/BookingOperationForm';

export function Equipment() {
  const [data, set] = useState<{
      assets: Asset[];
      reservations: Gear[];
      more: boolean;
    }>(),
    [page, turn] = useState(1),
    [rev, reload] = useState(0),
    [error, report] = useState(''),
    [range, windowRange] = useState(''),
    [asset, edit] = useState<Asset>();
  useEffect(() => {
    const abort = new AbortController();
    void studioRequest<NonNullable<typeof data>>(
      url + '/equipment' + range + (range ? '&' : '?') + 'page=' + page,
      undefined,
      abort.signal,
    )
      .then((x) => {
        if (!abort.signal.aborted) {
          set(x);
          report('');
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) report(err(e));
      });
    return () => abort.abort();
  }, [rev, range, page]);
  return (
    <Panel title="Equipment inventory">
      <div className="op-panel">
        {error && <p role="alert">{error}</p>}
        <p>
          Match accepted equipment by name and variant. Leave the serial blank
          for pooled stock. Timings use India Standard Time.
        </p>
        <form
          className="op-form"
          key={asset?._id || rev}
          onSubmit={async (e) => {
            e.preventDefault();
            const x = Object.fromEntries(
              new FormData(e.currentTarget),
            ) as Record<string, string>;
            try {
              await studioRequest(url + '/equipment', {
                _id: asset?._id || uid(),
                name: x.name,
                variant: x.variant,
                serial: x.serial,
                condition: x.condition,
                capacity: +x.capacity,
                prep: +x.prep,
                transport: +x.transport,
                downtime: [
                  ...(asset?.downtime || []).filter((_, i) => !x['remove' + i]),
                  ...(x.start || x.end ? [{ start: x.start, end: x.end }] : []),
                ],
              });
              report('');
              edit(undefined);
              reload((n) => n + 1);
            } catch (e) {
              report(err(e));
            }
          }}
        >
          {(
            [
              'name',
              'variant',
              'serial',
              'capacity',
              'prep',
              'transport',
            ] as const
          ).map((k) => (
            <label key={k}>
              {k === 'prep'
                ? 'Preparation (min)'
                : k === 'transport'
                  ? 'Transport (min)'
                  : k}
              <input
                name={k}
                required={!['serial', 'variant'].includes(k)}
                type={
                  ['name', 'variant', 'serial'].includes(k) ? 'text' : 'number'
                }
                min={0}
                defaultValue={
                  asset?.[k] ??
                  (k === 'capacity'
                    ? 1
                    : ['prep', 'transport'].includes(k)
                      ? 0
                      : '')
                }
              />
            </label>
          ))}
          <label>
            Condition
            <select name="condition" defaultValue={asset?.condition}>
              {['Ready', 'Unavailable', 'Maintenance'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Unavailable from
            <input type="datetime-local" name="start" />
          </label>
          <label>
            Until
            <input type="datetime-local" name="end" />
          </label>
          <button className="btn">
            {asset ? 'Save asset' : 'Add inventory'}
          </button>
          {asset?.downtime.map((d, i) => (
            <label key={d.start + i}>
              <input type="checkbox" name={'remove' + i} />
              Remove {d.start} to {d.end}
            </label>
          ))}
          {asset && (
            <button
              type="button"
              className="btn"
              onClick={() => edit(undefined)}
            >
              Cancel edit
            </button>
          )}
        </form>
        <h3>Check availability including buffers</h3>
        <Form
          label="Check capacity"
          fields={[
            ['start', 'From', 'datetime-local'],
            ['end', 'Until', 'datetime-local'],
          ]}
          submit={async (x) => {
            turn(1);
            windowRange('?' + new URLSearchParams(x));
            reload((n) => n + 1);
            return false;
          }}
        />
        {data?.assets.map((a) => (
          <div className="op-row" key={a._id}>
            <b>
              {a.name} · {a.variant} · {a.serial || 'Pooled'} · {a.capacity}{' '}
              units
            </b>
            <p>
              {a.free !== undefined && <strong>{a.free} available · </strong>}
              {a.condition} · {a.prep} min prep · {a.transport} min transport ·{' '}
              {a.reservations} reservations
            </p>
            {a.downtime.map((d, i) => (
              <p key={i}>
                {d.start} to {d.end}
              </p>
            ))}
            <button className="btn" onClick={() => edit(a)}>
              Edit inventory
            </button>
          </div>
        ))}
        <h3>Booking reservations and rental requirements</h3>
        {data?.reservations
          .sort((a, b) => a.start - b.start)
          .map((r, i) => (
            <div className="op-row" key={i}>
              <Link className="text-accent" to={'/bookings/' + r.bookingId}>
                {r.name} · {r.variant} × {r.quantity} · {r.state}
              </Link>
              <p>
                {r.source} · {when(r.start)} to {when(r.end)}
              </p>
            </div>
          ))}
        {(page > 1 || data?.more) && (
          <div className="actions">
            <button
              className="btn"
              disabled={page === 1}
              onClick={() => turn(page - 1)}
            >
              Previous
            </button>
            <button
              className="btn"
              disabled={!data?.more}
              onClick={() => turn(page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </Panel>
  );
}
