import { Button } from '../../../components/ui/controls/Fields';
import { type ReactNode } from 'react';
import { type QuoteVersion } from '../../../types/model';
import { money } from '../../../utils/currency';
import { quoteTotal } from '../../finance/workspaceMoney';

export function EstimateReviewSection({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <section className="estimate-review-section">
      <div className="builder-event-card">
        <h3>{title}</h3>
        <Button type="button" aria-label={'Edit ' + title} onClick={onEdit}>
          Edit
        </Button>
      </div>
      {children}
    </section>
  );
}

export function EstimatePriceSummary({ version }: { version: QuoteVersion }) {
  return (
    <div className="estimate-price-summary">
      <dl>
        <div>
          <dt>Package price</dt>
          <dd>{money(version.price)}</dd>
        </div>
        <div>
          <dt>Additional services</dt>
          <dd>{money(version.extras)}</dd>
        </div>
        {version.discount > 0 && (
          <div>
            <dt>Discount</dt>
            <dd>−{money(version.discount)}</dd>
          </div>
        )}
        <div>
          <dt>Total payable</dt>
          <dd>{money(quoteTotal(version))}</dd>
        </div>
      </dl>
      <p>GST is not charged on the quoted package amount.</p>
    </div>
  );
}
