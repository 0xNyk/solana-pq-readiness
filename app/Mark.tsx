// Focal Lattice: a 3x3 lattice with one off-center focal node, on a 32-unit grid.
export default function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M14.5 7l9 9-9 9M23.5 16l5.8-5.8M23.5 16l5.8 5.8"
        fill="none"
        stroke="#3f3f46"
        strokeWidth="1"
      />
      <path
        d="M.5 16H30M23.5 1.5v29"
        fill="none"
        stroke="#5f5f68"
        strokeWidth="1.2"
      />
      <path
        d="M5.5 7h.01M14.5 7h.01M23.5 7h.01M5.5 16h.01M14.5 16h.01M5.5 25h.01M14.5 25h.01M23.5 25h.01"
        stroke="#71717a"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <circle cx="23.5" cy="16" r="3.2" fill="#fafafa" />
    </svg>
  );
}
