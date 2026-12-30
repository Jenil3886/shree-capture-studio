import { useState } from 'react';
import { Field } from '../../../components/ui/ui';
import { Input, Textarea } from '../../../components/ui/controls/Fields';
import { NumberInput } from '../../../components/ui/controls/NumberInput';
import { Select, Option, DatePicker } from '../../../components/ui/controls';
import { type Output, services } from '../editingModel';

export function Scope({
  o,
  prefix,
  advanced = false,
  repeat = false,
}: {
  o?: Output;
  prefix: string;
  advanced?: boolean;
  repeat?: boolean;
}) {
  const [service, choose] = useState(o?.service || services[0]);
  const album = /album/i.test(service),
    photo = /photo/i.test(service) && !album,
    film = !album && !photo && service !== 'Custom';
  const key = (k: string) => prefix + k;
  return (
    <div className="grid gap-3">
      <div className="ed-fields">
        <Field label="Editing service">
          <Select name={key('service')} value={service} onValueChange={choose}>
            {[...new Set([...services, service])].map((s) => (
              <Option key={s}>{s}</Option>
            ))}
          </Select>
        </Field>
        <Field label="Work quantity">
          <NumberInput
            name={key('quantity')}
            required
            min={1}
            max={1000000}
            defaultValue={o ? o.quantity || '' : 1}
          />
        </Field>
      </div>
      {service === 'Custom' && (
        <Field label="Custom service">
          <Input name={key('custom')} defaultValue={o?.name} required />
        </Field>
      )}
      <details open={advanced}>
        <summary className="cursor-pointer text-sm font-medium text-accent">
          Output details &amp; files
        </summary>
        <div className="ed-fields mt-3">
          {service !== 'Custom' && (
            <Field label="Deliverable name">
              <Input
                name={key('name')}
                defaultValue={o?.name}
                placeholder={service}
              />
            </Field>
          )}
          <Field label="Unit">
            <Input
              key={service}
              name={key('unit')}
              defaultValue={
                o && o.service === service
                  ? o.unit
                  : photo
                    ? 'photos'
                    : album
                      ? 'albums'
                      : film
                        ? 'videos'
                        : 'items'
              }
            />
          </Field>
          {film && (
            <Field label="Duration">
              <Input
                name={key('duration')}
                defaultValue={o?.duration || ''}
                placeholder="3–5 minutes"
              />
            </Field>
          )}
          {album && (
            <>
              <Field label="Album pages">
                <NumberInput
                  name={key('pages')}
                  min={1}
                  defaultValue={o?.pages || ''}
                />
              </Field>
              <Field label="Album size">
                <Input name={key('size')} defaultValue={o?.size || ''} />
              </Field>
            </>
          )}
          <Field label="Start date">
            <DatePicker
              name={key('start')}
              defaultValue={repeat ? '' : o?.start}
            />
          </Field>
          <Field label="Output deadline">
            <DatePicker name={key('due')} defaultValue={repeat ? '' : o?.due} />
          </Field>
          {(!o || repeat) && (
            <>
              <Field label="Source files">
                <Input type="url" placeholder="https://" name={key('source')} />
              </Field>
              <Field label="Reference link">
                <Input
                  type="url"
                  placeholder="https://"
                  name={key('reference')}
                />
              </Field>
            </>
          )}
          <div className="sm:col-span-2">
            <Field label="Editing instructions">
              <Textarea
                rows={2}
                name={key('instructions')}
                defaultValue={repeat ? '' : o?.instructions}
              />
            </Field>
          </div>
        </div>
      </details>
    </div>
  );
}
