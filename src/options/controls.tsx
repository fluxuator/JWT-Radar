import { ComponentChildren, Ref } from 'preact'

/** Compact on/off switch. The label is announced to assistive technology. */
export function Toggle({
  label,
  checked,
  onChange,
  inputRef,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  inputRef?: Ref<HTMLInputElement>
}) {
  return (
    <label className="switch">
      <input
        ref={inputRef}
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <span className="switch-track" />
    </label>
  )
}

/** One preference row: title and hint on the left, the control on the right. */
export function PrefItem({
  title,
  hint,
  control,
}: {
  title: ComponentChildren
  hint: string
  control: ComponentChildren
}) {
  return (
    <div className="pref-item">
      <div>
        <div className="pref-title">{title}</div>
        <p className="pref-hint">{hint}</p>
      </div>
      {control}
    </div>
  )
}

export interface SelectOption<T extends string | number | null> {
  value: T
  label: string
}

/** Rounded select with the chevron from theme CSS. The value is matched as text, since option values are strings. */
export function SelectField<T extends string | number | null>({
  label,
  options,
  value,
  disabled = false,
  wide = false,
  onChange,
}: {
  label: string
  options: SelectOption<T>[]
  value: T
  disabled?: boolean
  wide?: boolean
  onChange: (value: T) => void
}) {
  return (
    <span className="select-wrap">
      <select
        className={wide ? 'appearance-select select-wide' : 'appearance-select'}
        aria-label={label}
        value={String(value)}
        disabled={disabled}
        onChange={(event) => {
          const picked = options.find((option) => String(option.value) === event.currentTarget.value)

          if (picked) {
            onChange(picked.value)
          }
        }}
      >
        {options.map((option) => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  )
}
