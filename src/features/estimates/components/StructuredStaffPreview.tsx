import { useAccount } from '../../auth/account';
import { estimateSteps } from '../../../app/layouts/studioContext';
import { QuotationManagement } from '../../quotations/pages/QuotationManagement';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Action, Heading, Panel } from '../../../components/ui/ui';
import StudioWordmark from '../../../components/ui/StudioWordmark';
import { Choice } from './StructuredFields';
import { CommercialSummary } from './StructuredCommercialSummary';
import { studioBrand } from '../../../config/studioBrand';
import { type Quote } from '../../../types/model';
import { type Version, type VersionRow } from '../structuredEstimate';
import {
  Outline,
  DeliverableOutline,
  PolicyOutline,
} from './StructuredEstimateOutline';
import { CostPlan } from './StructuredCostPlan';

export function StaffPreview({
  saved,
  quote,
  history,
  editable,
  currentVersion,
}: {
  saved: Version;
  quote?: Quote;
  history: VersionRow[];
  editable: boolean;
  currentVersion?: number;
}) {
  const { session } = useAccount();
  const scoped = session.role === 'custom';
  const [params, setParams] = useSearchParams();
  const [accepted, setAccepted] = useState(false);
  const scope = saved.estimate;
  return (
    <>
      <Heading
        title={scope.title}
        eyebrow={
          (quote?.number || saved.number || 'Draft estimate') +
          ' · V' +
          saved.version
        }
        actions={
          <div className="structured-actions">
            <Action to="/estimates">All estimates</Action>
            {editable &&
              !accepted &&
              (!scoped || session.access?.estimates?.revise) && (
                <Action
                  to={
                    '/estimates/structured/' +
                    saved.quoteId +
                    '?edit=1&source=' +
                    saved.version
                  }
                  primary
                >
                  Create structured revision
                </Action>
              )}
          </div>
        }
      />
      <Panel title="Version history" tone="slate" icon="history">
        <Choice
          label="View saved version"
          value={String(saved.version)}
          choices={history.map(
            (item) =>
              [
                String(item.version),
                'V' + item.version + ' · ' + item.savedAt.slice(0, 10),
              ] as const,
          )}
          change={(version) => {
            const next = new URLSearchParams(params);
            next.set('version', version);
            setParams(next);
          }}
        />
        {scope.change && <p>{scope.change}</p>}
      </Panel>
      <Panel title="Staff quotation preview" {...estimateSteps.review}>
        <div className="stack">
          <div className="max-w-48">
            <StudioWordmark />
          </div>
          <p className="text-muted">
            Staff review · See quotation activity for issue and acceptance
            status.
          </p>
          <div>
            <strong>Prepared for {saved.client.name}</strong>
            <p>
              {[saved.client.couple, saved.client.phone, saved.client.address]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <h3>Events, crew and equipment</h3>
          <Outline scope={scope} />
          <h3>Deliverables</h3>
          <DeliverableOutline scope={scope} />
          <h3>Pricing and payment schedule</h3>
          <CommercialSummary scope={scope} totals={saved.totals} />
          {scope.tax.treatment === 'pending' && scope.tax.note && (
            <p>Tax review · {scope.tax.note}</p>
          )}
          {!scope.milestones.length && <p>Payment schedule to be agreed.</p>}
          {!!scope.clauses.length && (
            <>
              <h3>Terms and conditions</h3>
              <PolicyOutline scope={scope} />
            </>
          )}
          <p>
            {studioBrand.name} ·{' '}
            <a href={'mailto:' + studioBrand.email}>{studioBrand.email}</a>
          </p>
        </div>
      </Panel>
      <QuotationManagement
        key={saved.version}
        saved={saved}
        currentVersion={currentVersion}
        onAccepted={setAccepted}
      />
      {!scoped && (
        <CostPlan key={saved.version} version={saved} editable={editable} />
      )}
    </>
  );
}
