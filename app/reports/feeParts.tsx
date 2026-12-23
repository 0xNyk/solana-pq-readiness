import type model from "../../replay/fees.json";

export type Kind = keyof typeof model.kinds;
export const kinds: { id: Kind; name: string }[] = [
  { id: "all", name: "All transactions" },
  { id: "small", name: "Small program calls" },
  { id: "sol", name: "SOL transfers" },
  { id: "swap", name: "Swaps and trades" },
  { id: "token", name: "Token transfers and accounts" },
  { id: "other", name: "Everything else" },
];

export function Choice<T extends string>({
  label,
  options,
  value,
  pick,
}: {
  label: string;
  options: { id: T; name: string }[];
  value: T;
  pick: (id: T) => void;
}) {
  return (
    <div className="sim-presets" role="group" aria-label={label}>
      {options.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          className={`sim-preset${id === value ? " is-active" : ""}`}
          aria-pressed={id === value}
          onClick={() => pick(id)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
