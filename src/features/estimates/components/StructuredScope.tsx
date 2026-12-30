import {
  replacePaymentConfirmation,
  useConfirmation,
  type Confirmation,
} from '../../../app/providers/confirmation';
import type { DefaultPaymentTerm } from '../../../types/model';
import { estimateSteps } from '../../../app/layouts/studioContext';
import { ProposalFields } from './ProposalFields';
import { uid } from '../../../types/model';
import {
  emptyProposal,
  defaultMilestones,
  type CatalogEntry,
  type Scope,
} from '../structuredEstimate';
import { EventsFields } from './StructuredEventFields';
import { DeliverableFields } from './StructuredDeliverableFields';
import { PriceFields } from './StructuredPriceFields';
import { Section, SmallButton } from './StructuredFields';
import { CatalogPicker } from './StructuredCatalogPicker';
import { reference } from '../scopeRows';
import { MilestoneFields, ClauseFields } from './StructuredPolicyFields';

export function ScopeFields({
  scope,
  set,
  catalog,
  owner,
  approvedPaymentTerms,
  sample,
  inheritTax,
  customPayment,
  authoring = false,
  expandPricing = false,
}: {
  scope: Scope;
  set: (patch: Partial<Scope>) => void;
  catalog: CatalogEntry[];
  owner: boolean;
  sample?: boolean;
  inheritTax?: boolean;
  customPayment?: boolean;
  authoring?: boolean;
  expandPricing?: boolean;
  approvedPaymentTerms?: DefaultPaymentTerm[];
}) {
  const confirm = useConfirmation();
  function apply(
    hasEdits: boolean,
    options: Confirmation,
    replace: () => void,
  ) {
    if (hasEdits) confirm({ ...options, onConfirm: replace });
    else replace();
  }

  return (
    <>
      {!sample && (
        <>
          <div id={authoring ? 'structured-coverage' : undefined}>
            <EventsFields summarize={authoring} {...{ scope, set, catalog }} />
          </div>
          <div id={authoring ? 'structured-outputs' : undefined}>
            <DeliverableFields
              compact={authoring}
              {...{ scope, set, catalog }}
            />
          </div>
        </>
      )}
      <div id={authoring ? 'structured-pricing' : undefined}>
        <PriceFields
          expanded={expandPricing}
          {...{ scope, set, catalog, owner, sample, inheritTax }}
        />
      </div>
      <Section title="Additional proposal content" {...estimateSteps.review}>
        <CatalogPicker
          label="Apply proposal preset"
          kind="proposal"
          catalog={catalog.filter(
            (e) =>
              e.value.kind === 'proposal' &&
              e.value.preset !== 'Studio default',
          )}
          choose={({ value }) => {
            if (value.kind !== 'proposal') return;
            apply(
              Boolean(scope.proposal),
              {
                title: 'Replace proposal content?',
                description:
                  'The selected preset will replace the additional text and portfolio selection in this draft.',
                confirmLabel: 'Apply preset',
                icon: 'estimate',
              },
              () => set({ proposal: structuredClone(value.proposal) }),
            );
          }}
        />
        <ProposalFields
          value={scope.proposal ?? emptyProposal()}
          owner={owner}
          change={(proposal) => set({ proposal })}
        />
      </Section>
      {(!sample || customPayment) && (
        <Section
          title={sample ? 'Custom payment schedule' : 'Payment schedule'}
          {...estimateSteps.pricing}
        >
          {!!approvedPaymentTerms?.length && (
            <SmallButton
              action={() =>
                apply(
                  Boolean(scope.milestones.length),
                  replacePaymentConfirmation,
                  () =>
                    set({
                      paymentTemplate: undefined,
                      milestones: defaultMilestones(approvedPaymentTerms),
                    }),
                )
              }
            >
              Use approved studio schedule
            </SmallButton>
          )}
          <CatalogPicker
            label="Apply payment template"
            catalog={catalog}
            kind="payment"
            choose={(entry) => {
              const { value } = entry;
              if (value.kind !== 'payment') return;
              apply(
                Boolean(scope.milestones.length),
                replacePaymentConfirmation,
                () =>
                  set({
                    paymentTemplate: reference(entry),
                    milestones: value.milestones.map((row) => ({
                      ...row,
                      id: uid(),
                    })),
                  }),
              );
            }}
          />
          <MilestoneFields
            items={scope.milestones}
            events={scope.events}
            outputs={scope.deliverables}
            change={(milestones) => set({ milestones })}
          />
        </Section>
      )}
      <Section title="Event-specific terms" {...estimateSteps.review}>
        <p className="text-sm text-muted">
          {sample
            ? 'Studio terms are added automatically. Use this section for package-specific terms.'
            : 'Standard terms are appended automatically. Add any extra conditions for this estimate here.'}
        </p>
        <CatalogPicker
          label="Apply terms template"
          catalog={catalog}
          kind="terms"
          choose={(entry) => {
            const { value } = entry;
            if (value.kind !== 'terms') return;
            apply(
              Boolean(scope.clauses.length),
              {
                title: 'Replace policy clauses?',
                description:
                  'The selected template will replace the current policy clauses in this draft.',
                confirmLabel: 'Apply terms',
                icon: 'estimate',
              },
              () =>
                set({
                  termsTemplate: reference(entry),
                  clauses: value.clauses.map((row) => ({ ...row, id: uid() })),
                }),
            );
          }}
        />
        <ClauseFields
          items={scope.clauses}
          change={(clauses) => set({ clauses })}
        />
      </Section>
    </>
  );
}
