import { Dialog } from '../../../components/ui/ui';
import { A4Document } from '../../documents/pages/Documents';
import DocumentViewport from '../../documents/components/DocumentViewport';
import { useStudio } from '../../../store/store';
import {
  type DocumentRecord,
  type Client,
  type QuoteVersion,
} from '../../../types/model';
import { toPaise } from '../../../utils/currency';
import { quoteTotal } from '../../finance/workspaceMoney';
import { previewSchedule } from './EstimatePaymentTerms';

export function DraftEstimatePreview({
  client,
  version,
  standard,
  close,
}: {
  client: Client;
  standard?: DocumentRecord['standard'];
  version: QuoteVersion;
  close: () => void;
}) {
  const { data } = useStudio();
  const document: DocumentRecord = {
    id: 'draft',
    number: 'Draft',
    kind: 'Estimate / Quotation',
    templateVersion: 2,
    crewLayout: 1,
    client,
    studio: data.settings,
    brand: {
      logo: data.settings.businessProfile?.branding?.documentLogo,
      watermark: data.settings.businessProfile?.branding?.watermark,
      watermarkEnabled:
        data.settings.businessProfile?.branding?.watermarkEnabled,
      watermarkOpacity:
        data.settings.businessProfile?.branding?.watermarkOpacity,
      watermarkSize: data.settings.businessProfile?.branding?.watermarkSize,
    },
    date: version.date,
    events: version.events,
    deliverables: version.deliverables,
    total: quoteTotal(version),
    received: 0,
    note: 'Draft preview',
    terms: version.terms,
    standard: standard && {
      ...standard,
      startOnNewPage: true,
      formattedTerms: true,
      quotationLayout: 1,
    },
    paymentSchedule: previewSchedule(version),
    rows: [
      { label: 'Package', value: version.price },
      ...(version.chargeableExtras ?? []),
      {
        label: 'Extras',
        value:
          (toPaise(version.extras) -
            (version.chargeableExtras ?? []).reduce(
              (sum, row) => sum + toPaise(row.value),
              0,
            )) /
          100,
      },
      ...(version.discount > 0
        ? [{ label: 'Discount', value: -version.discount }]
        : []),
    ],
  };
  return (
    <Dialog
      size="wide"
      title="Draft Estimate Preview"
      subtitle="For staff review · This estimate has not been issued."
      onClose={close}
    >
      <DocumentViewport>
        <A4Document document={document} />
      </DocumentViewport>
    </Dialog>
  );
}
