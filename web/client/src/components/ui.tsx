import { useId, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';

type ButtonVariant = 'primary' | 'ink' | 'soft' | 'danger';

export function Button({
  variant = 'primary',
  small = false,
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; small?: boolean }) {
  return (
    <button
      type={type}
      className={`button button--${variant}${small ? ' button--small' : ''} ${className}`.trim()}
      {...props}
    />
  );
}

interface FieldProps {
  label: string;
  hint?: ReactNode;
  hintTone?: 'ok';
  className?: string;
  children: (id: string) => ReactNode;
}

export function Field({ label, hint, hintTone, className = '', children }: FieldProps) {
  const id = useId();
  return (
    <div className={`field ${className}`.trim()}>
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      {children(id)}
      {hint ? <span className={`field__hint${hintTone === 'ok' ? ' field__hint--ok' : ''}`}>{hint}</span> : null}
    </div>
  );
}

export function TextInput({
  value,
  onChange,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  value: string;
  onChange: (value: string) => void;
}) {
  return <input className="input" value={value} onChange={(event) => onChange(event.target.value)} {...props} />;
}

export function Select<T extends string>({
  value,
  onChange,
  options,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> & {
  value: T;
  onChange: (value: T) => void;
  options: readonly T[];
}) {
  return (
    <select className="select" value={value} onChange={(event) => onChange(event.target.value as T)} {...props}>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="checkbox">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

export function SearchInput({
  value,
  onChange,
  label,
  className = 'toolbar__search',
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <input
        className="input"
        type="search"
        placeholder={label}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function LabelledSelect<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly T[];
}) {
  const id = useId();
  return (
    <div className="labelled-select">
      <label className="eyebrow" htmlFor={id} style={{ fontSize: 10 }}>
        {label}
      </label>
      <Select id={id} value={value} onChange={onChange} options={options} />
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  copy,
  children,
}: {
  eyebrow: string;
  title: string;
  copy: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <div className="eyebrow page-header__eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      {children ? <div className="page-header__side">{children}</div> : null}
    </header>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <div className="loading">{label}</div>;
}

export function ErrorState({ error }: { error: Error }) {
  return <div className="error-state">{error.message}</div>;
}
