import { uid } from '../../../types/model';
import {
  topics,
  type Clause,
  type Delivery,
  type Event,
  type Milestone,
} from '../structuredEstimate';
import { changeRow, dropRow } from '../scopeRows';
import { Text, Choice, Paise, Num, SmallButton } from './StructuredFields';
import { DueFields } from './StructuredTimingFields';

export function MilestoneFields({
  items,
  change,
  events = [],
  outputs = [],
}: {
  items: Milestone[];
  change: (items: Milestone[]) => void;
  events?: Event[];
  outputs?: Delivery[];
}) {
  return (
    <>
      {items.map((item, index) => {
        const set = (patch: Partial<Milestone>) =>
          change(changeRow(items, item.id, patch));
        return (
          <fieldset className="structured-row" key={item.id}>
            <legend>Milestone {index + 1}</legend>
            <div className="structured-grid">
              <Text
                label="Milestone name"
                value={item.name}
                required
                change={(name) => set({ name })}
              />
              <Choice
                label="Calculation basis"
                value={item.mode}
                choices={[
                  ['fixed', 'Fixed amount'],
                  ['percentage', 'Percentage of final payable total'],
                  ['remaining', 'Remaining balance'],
                ]}
                change={(mode) => set({ mode, value: 0 })}
              />
              {item.mode === 'fixed' && (
                <Paise
                  label="Milestone amount"
                  value={item.value}
                  change={(value) => set({ value })}
                />
              )}
              {item.mode === 'percentage' && (
                <Num
                  label="Milestone (%)"
                  value={item.value}
                  scale={100}
                  max={100}
                  change={(value) => set({ value: value ?? 0 })}
                />
              )}
            </div>
            <DueFields
              due={item.due}
              events={events}
              outputs={outputs}
              change={(due) => due && set({ due })}
            />
            <SmallButton action={() => change(dropRow(items, item.id))}>
              Remove milestone
            </SmallButton>
          </fieldset>
        );
      })}
      <SmallButton
        action={() =>
          change([
            ...items,
            {
              id: uid(),
              name: '',
              mode: 'remaining',
              value: 0,
              due: { anchor: 'booking' },
            },
          ])
        }
      >
        Add payment milestone
      </SmallButton>
    </>
  );
}

export function ClauseFields({
  items,
  change,
}: {
  items: Clause[];
  change: (items: Clause[]) => void;
}) {
  function move(index: number, by: number) {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    change(next);
  }
  return (
    <>
      {items.map((item, index) => (
        <fieldset className="structured-row" key={item.id}>
          <legend>Clause {index + 1}</legend>
          <Choice
            label="Policy topic"
            value={item.topic}
            choices={topics}
            change={(topic) => change(changeRow(items, item.id, { topic }))}
          />
          <Text
            label="Clause wording"
            value={item.text}
            required
            multiline
            change={(text) => change(changeRow(items, item.id, { text }))}
          />
          <div className="structured-actions">
            {index > 0 && (
              <SmallButton action={() => move(index, -1)}>
                Move clause up
              </SmallButton>
            )}
            {index < items.length - 1 && (
              <SmallButton action={() => move(index, 1)}>
                Move clause down
              </SmallButton>
            )}
            <SmallButton action={() => change(dropRow(items, item.id))}>
              Remove clause
            </SmallButton>
          </div>
        </fieldset>
      ))}
      <SmallButton
        action={() =>
          change([
            ...items,
            { id: uid(), topic: 'Booking and payment', text: '' },
          ])
        }
      >
        Add policy clause
      </SmallButton>
    </>
  );
}
