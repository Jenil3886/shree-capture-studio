import { ContextIcon } from '../../../components/ui/ContextIcon';
import {
  iconForLabel,
  type WorkspaceIconName,
} from '../../../components/ui/WorkspaceIcon';
import { type ContextTone } from '../../../app/layouts/studioContext';
import { useState } from 'react';
import {
  Button,
  Input,
  Textarea,
} from '../../../components/ui/controls/Fields';
import { Field } from '../../../components/ui/ui';
import { money } from '../../../utils/currency';

export function Text({
  label,
  value,
  change,
  required,
  multiline = false,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  required?: boolean;
  multiline?: boolean;
}) {
  return (
    <Field label={label}>
      {multiline ? (
        <Textarea
          value={value}
          required={required}
          onChange={(e) => change(e.target.value)}
        />
      ) : (
        <Input
          value={value}
          required={required}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </Field>
  );
}

export function Choice<T extends string>({
  label,
  value,
  change,
  choices,
}: {
  label: string;
  value: T;
  change: (value: T) => void;
  choices: readonly T[] | readonly (readonly [T, string])[];
}) {
  return (
    <Field label={label}>
      <select
        className="input"
        value={value}
        onChange={(e) => change(e.target.value as T)}
      >
        {choices.map((item) => {
          const [key, text] = typeof item === 'string' ? [item, item] : item;
          return (
            <option key={key} value={key}>
              {text}
            </option>
          );
        })}
      </select>
    </Field>
  );
}

export function Num({
  label,
  value,
  change,
  scale = 1,
  min = 0,
  max,
  optional = false,
}: {
  label: string;
  value: number | undefined;
  change: (value: number | undefined) => void;
  scale?: number;
  min?: number;
  max?: number;
  optional?: boolean;
}) {
  const [draft, setDraft] = useState<{ text: string; value?: number }>();
  const text =
    draft && draft.value === value
      ? draft.text
      : value === undefined
        ? ''
        : String(value / scale);
  return (
    <Field label={label}>
      <Input
        type="number"
        min={min}
        max={max}
        step={1 / scale}
        value={text}
        required={!optional}
        onChange={(event) => {
          const { value: input, validity, valueAsNumber } = event.currentTarget;
          if (!validity.valid) {
            setDraft({ text: input, value });
            return;
          }
          const amount =
            input === '' ? undefined : Math.round(valueAsNumber * scale);
          setDraft({ text: input, value: amount });
          change(amount);
        }}
      />
    </Field>
  );
}

export function Paise({
  label,
  value,
  change,
  optional = false,
}: {
  label: string;
  value: number;
  change: (value: number) => void;
  optional?: boolean;
}) {
  return (
    <Num
      label={label + ' (₹)'}
      value={optional && value === 0 ? undefined : value}
      optional={optional}
      change={(n) => change(n ?? 0)}
      scale={100}
      max={100_000_000}
    />
  );
}

export function DateField({
  label,
  value,
  change,
  time = false,
  required = false,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  time?: boolean;
  required?: boolean;
}) {
  return (
    <Field label={label}>
      <Input
        type={time ? 'time' : 'date'}
        required={required}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </Field>
  );
}

export function SmallButton({
  children,
  action,
}: {
  children: string;
  action: () => void;
}) {
  return (
    <Button type="button" className="btn" onClick={action}>
      {children}
    </Button>
  );
}

export function MoneyText({ paise }: { paise: number }) {
  return <>{money(paise / 100)}</>;
}

export function Section({
  title,
  children,
  expanded = false,
  tone,
  icon,
}: {
  title: string;
  tone?: ContextTone;
  icon?: WorkspaceIconName;
  children: React.ReactNode;
  expanded?: boolean;
}) {
  const headingIcon = icon ?? iconForLabel(title);
  return (
    <details
      className="structured-section"
      data-tone={tone}
      open={expanded || undefined}
    >
      <summary>
        <span className="studio-icon-heading">
          {headingIcon && <ContextIcon icon={headingIcon} />}
          {title}
        </span>
      </summary>
      <div className="stack">{children}</div>
    </details>
  );
}
