import {
  LoadingCards,
  LoadingRows,
} from '../../../components/ui/loading/LoadingSkeleton';
import { Panel } from '../../../components/ui/ui';

export function DashboardSkeleton({ finances }: { finances: boolean }) {
  return (
    <>
      <LoadingCards label="Loading dashboard metrics…" />
      {finances && (
        <Panel title="Studio finances · all dates">
          <LoadingCards label="Loading financial overview…" count={5} />
        </Panel>
      )}
      <div className="crm-work">
        <Panel title="Follow-ups">
          <LoadingRows
            label="Loading follow-ups…"
            columns={['2fr', '1fr']}
            rows={2}
          />
        </Panel>
        <Panel title="Upcoming shoots">
          <LoadingRows
            label="Loading upcoming shoots…"
            columns={['2fr', '1fr']}
            rows={2}
          />
        </Panel>
      </div>
      {finances && (
        <Panel title="Recent business activity">
          <LoadingRows
            label="Loading activity…"
            columns={['1fr', '2fr', '1fr', '1fr']}
            rows={3}
          />
        </Panel>
      )}
    </>
  );
}
