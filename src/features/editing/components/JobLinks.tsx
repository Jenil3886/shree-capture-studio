import { Link } from 'react-router-dom';
import { useQuery } from '../../../hooks/useQuery';
import { Panel, StatusBadge } from '../../../components/ui/ui';
import { type Row, type List } from '../editingModel';
import { Loading } from './EditingFeedback';

export function JobLinks({
  linked,
  bookingId,
  clientId,
}: {
  linked?: {
    total: number;
    items: Pick<Row, 'id' | 'ref' | 'name' | 'scope' | 'stage'>[];
  };
  bookingId?: string;
  clientId?: string;
}) {
  const base = bookingId ? 'bookingId=' + bookingId : 'clientId=' + clientId;
  const {
    data: fetched,
    error,
    reload,
  } = useQuery<List>(linked ? '' : 'editing?' + base + '&sort=Newest');
  const data = linked ?? fetched;
  return (
    <Panel
      title={bookingId ? 'Editing & Delivery' : 'Editing jobs'}
      action={
        clientId && (
          <Link
            className="btn"
            to={'/delivery?clientId=' + clientId + '&new=1'}
          >
            New editing job
          </Link>
        )
      }
    >
      {!data ? (
        <Loading error={error} reload={reload} />
      ) : data.items.length ? (
        data.items.map((j) => (
          <Link
            className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2"
            key={j.id}
            to={'/delivery/' + j.id}
          >
            <div>
              <strong className="text-accent">
                {j.ref} · {j.name} ↗
              </strong>
              <p className="text-sm text-muted">
                {j.scope.join(' · ') || 'Add deliverables'}
              </p>
            </div>
            <StatusBadge>{j.stage}</StatusBadge>
          </Link>
        ))
      ) : (
        <p>No editing jobs yet.</p>
      )}
      {clientId && (
        <Link className="text-accent" to={'/delivery?clientId=' + clientId}>
          All client jobs ({data?.total || 0}) →
        </Link>
      )}
    </Panel>
  );
}
