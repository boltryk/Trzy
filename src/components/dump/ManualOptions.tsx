import { Check } from "lucide-react";

import { togglePick, type ManualOption } from "@/lib/fragments";

// Pola do wyboru w trybie bez AI: całe fragmenty jako wiersze, a pod nimi ich części po przecinkach jako pigułki (S-14).
// Natywne, okrągłe pole wyboru (appearance-none, semantyka i klawiatura bez zmian), ptaszek jako ikona nałożona przez
// peer-checked; zablokowane pola bez przezroczystości tekstu, tylko kolorem tokenu muted-foreground.

interface Props {
  options: ManualOption[];
  selected: number[];
  busy: boolean;
  onToggle: (index: number) => void;
}

interface FieldProps {
  text: string;
  part: boolean;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}

function Field({ text, part, checked, disabled, onToggle }: FieldProps) {
  return (
    <label
      className={`flex items-center rounded-3xl border ${part ? "min-h-11 gap-2 px-3 py-2" : "min-h-12 gap-3 px-4 py-3"} ${
        checked ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card"
      } ${disabled ? "text-muted-foreground cursor-not-allowed" : "hover:bg-accent cursor-pointer"}`}
    >
      <span className="relative flex size-6 shrink-0">
        <input
          type="checkbox"
          data-testid={part ? "manual-part" : "manual-fragment"}
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
          className="peer border-input bg-card checked:border-primary checked:bg-primary focus-visible:outline-ring disabled:border-border size-6 shrink-0 cursor-pointer appearance-none rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed"
        />
        <Check
          aria-hidden="true"
          strokeWidth={3}
          className="text-primary-foreground pointer-events-none absolute inset-0 m-auto hidden size-4 peer-checked:block"
        />
      </span>
      <span className="min-w-0 wrap-anywhere">{text}</span>
    </label>
  );
}

export default function ManualOptions({ options, selected, busy, onToggle }: Props) {
  const field = ({ text, partOf }: ManualOption, index: number) => (
    <Field
      text={text}
      part={partOf !== null}
      checked={selected.includes(index)}
      disabled={busy || togglePick(options, selected, index) === null}
      onToggle={() => {
        onToggle(index);
      }}
    />
  );
  const rows = options.map((option, index) => ({ option, index }));

  return (
    <ul className="flex flex-col gap-2">
      {rows
        .filter(({ option }) => option.partOf === null)
        .map((whole) => {
          const parts = rows.filter(({ option }) => option.partOf === whole.index);
          return (
            <li key={whole.index}>
              {field(whole.option, whole.index)}
              {parts.length > 0 ? (
                <div role="group" aria-label={`Części: ${whole.option.text}`} className="mt-2 mb-2 pl-4">
                  <p className="text-muted-foreground text-sm">albo wybierz części:</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {parts.map(({ option, index }) => (
                      <li key={index} className="max-w-full">
                        {field(option, index)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </li>
          );
        })}
    </ul>
  );
}
