export type OperationField = [string, string, (string | string[])?, boolean?];

export function Form({
  initial,
  fields,
  label,
  submit,
}: {
  initial?: Record<string, string>;
  fields: OperationField[];
  label: string;
  submit: (values: Record<string, string>) => Promise<boolean>;
}) {
  return (
    <form
      className="op-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        if (
          await submit(
            Object.fromEntries(new FormData(f)) as Record<string, string>,
          )
        )
          f.reset();
      }}
    >
      {fields.map(([name, title, kind, optional]) => (
        <label key={name}>
          {title}
          {Array.isArray(kind) ? (
            <select name={name} required>
              {kind.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ) : (
            <input
              defaultValue={initial?.[name]}
              type={kind || 'text'}
              name={name}
              min={kind === 'number' ? 0 : undefined}
              step={kind === 'number' ? '.01' : undefined}
              required={!optional}
              maxLength={280}
            />
          )}
        </label>
      ))}
      <button className="btn">{label}</button>
    </form>
  );
}

export function OutputAction({
  type,
  item,
  fields,
  label,
  run,
}: {
  type: string;
  item: string;
  fields: OperationField[];
  label: string;
  run: (action: object) => Promise<boolean>;
}) {
  return (
    <Form
      fields={fields}
      label={label}
      submit={(values) => run({ type, item, ...values })}
    />
  );
}
