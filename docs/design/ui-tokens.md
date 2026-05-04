# UI Tokens and Component Baseline

## Tokens

- **Spacing:** `4, 8, 10, 12, 14, 16, 20, 24, 34, 56`
- **Radius:** `8, 10, 12, 999px`
- **Typography:** `12, 14, 16, 20, 24, clamp(32..52)`
- **Color roles:**
  - `--bg`: page background
  - `--surface`: card/form surface
  - `--text`: primary text
  - `--muted`: secondary text
  - `--accent`: primary action
  - `--accent-dark`: secondary action text
  - `--line`: borders/dividers
  - `--focus-ring`: keyboard focus ring
  - `--danger`: destructive action
  - `--danger-text`: error text

## Interaction states baseline

Applies to all interactive components:

- `default`
- `hover`
- `focus-visible` (with visible ring)
- `disabled`
- `loading`

## Base components in use

- `Button` (`primary`, `ghost`, `danger`)
- `Input`
- `Textarea`
- `Card`
- `Badge`
- `Field` pattern (`label + helper + error`)

## Form standards

- Every field has a visible label.
- Errors are field-specific where possible.
- Group-level errors are shown above submit controls.
- Keyboard focus must be clearly visible on all controls.
