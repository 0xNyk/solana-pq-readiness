export default function Address({ value }: { value: string | null }) {
  return value ? (
    <a
      href={"https://explorer.solana.com/address/" + value}
      target="_blank"
      rel="noopener noreferrer"
      title={value}
    >
      <code>
        {value.slice(0, 6)}…{value.slice(-6)}
      </code>
    </a>
  ) : (
    "None"
  );
}
