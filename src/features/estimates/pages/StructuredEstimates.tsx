import { type Defaults } from '../components/EstimateStandard';
import type { EstimateRecovery } from '../estimateDraft';
import './structured-estimate.css';
import { useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/ui/controls/Fields';
import { Action, Panel } from '../../../components/ui/ui';
import { useStudio } from '../../../store/store';
import { type CatalogEntry, type Estimate, type Version, type VersionRow } from '../structuredEstimate';
import { useRead } from '../hooks/useStructuredEstimate';
import { EstimateForm } from '../components/StructuredEstimateForm';
import { StaffPreview } from '../components/StructuredStaffPreview';

export function StructuredEstimates() {
  const { id } = useParams();
  const { data, draftOwner } = useStudio();
  const [params] = useSearchParams();
  const [attempt, retry] = useState(0);
  const [reset, resetDraft] = useState(0);
  const { pathname } = useLocation();
  const edit = !id || params.get('edit') === '1' || pathname.endsWith('/edit');
  const selected = (edit ? params.get('source') : params.get('version')) ?? '';
  const leadId = data.leads.find((lead) => lead.id === params.get('lead'))?.id;
  const clientId = data.clients.find(
    (client) => client.id === params.get('client'),
  )?.id;
  const packageId = !id ? params.get('package') : null;
  const packageVersion = Number(params.get('packageVersion'));
  const sample = useRead<{ estimate: Estimate }>(
    packageId
      ? '/' + encodeURIComponent(packageId) + '/' + packageVersion + '/source'
      : undefined,
    attempt,
    true,
  );
  const draftKey = id
    ? 'quote:' + id
    : 'new:' +
      (leadId ?? '_') +
      ':' +
      (clientId ?? '_') +
      (packageId ? ':' + packageId + '.' + packageVersion : '');
  const catalogQuery = new URLSearchParams({
    authoring: '1',
    ...(draftOwner && { draftOwner, draftScope: draftKey }),
  });
  const catalogue = useRead<{
    items: CatalogEntry[];
    defaults: Defaults;
    enabled: boolean;
    recovery?: EstimateRecovery;
  }>(edit ? 'catalog?' + catalogQuery : undefined, attempt);
  const log = useRead<{
    items: VersionRow[];
    record: Version;
    enabled: boolean;
  }>(
    id
      ? 'versions/' +
          id +
          '?include=version&' +
          new URLSearchParams({ selected })
      : undefined,
    attempt,
  );
  const history = log?.data?.items ?? [];
  const current = history[0]?.version;
  const saved = log?.data?.record;
  const quote = data.quotes.find((item) => item.id === id);
  const problem = catalogue?.error || log?.error || sample?.error;
  if (problem)
    return (
      <Panel title="Structured estimate">
        <p role="alert">{problem}</p>
        <Button className="btn" onClick={() => retry((n) => n + 1)}>
          Retry loading
        </Button>
        <Action to="/estimates">All estimates</Action>
      </Panel>
    );
  if (edit && catalogue?.data && !catalogue.data.enabled)
    return (
      <Panel title="Structured authoring unavailable">
        <Action to="/estimates">All estimates</Action>
      </Panel>
    );
  if (edit && catalogue?.data && (!id || saved) && (!packageId || sample?.data))
    return (
      <EstimateForm
        key={draftKey + ':' + reset}
        draftKey={draftKey}
        resetDraft={(reload) => {
          if (reload) retry((n) => n + 1);
          resetDraft((n) => n + 1);
        }}
        defaults={catalogue.data.defaults}
        recovery={catalogue.data.recovery}
        saved={saved}
        sample={
          packageId && sample?.data
            ? {
                ...sample.data,
                source: { id: packageId, version: packageVersion },
              }
            : undefined
        }
        expectedRevision={current}
        catalog={catalogue.data.items}
      />
    );
  if (!edit && saved)
    return (
      <div className="stack">
        {saved.sourcePackage && (
          <p className="text-muted">
            Source package{' '}
            <Link
              to={
                '/estimates/packages?id=' +
                saved.sourcePackage.id +
                '&version=' +
                saved.sourcePackage.version
              }
            >
              version {saved.sourcePackage.version}
            </Link>
          </p>
        )}
        <StaffPreview
          saved={saved}
          quote={quote}
          history={history}
          currentVersion={current}
          editable={!!log?.data?.enabled}
        />
      </div>
    );
  return <p role="status">Loading structured estimate…</p>;
}

export { useStructuredEnabled, useWriteKey } from '../hooks/useStructuredEstimate';
