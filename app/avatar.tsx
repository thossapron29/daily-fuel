export default function Avatar({ ben = false }: { ben?: boolean }) {
  return (
    <svg className="avatar" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="18" fill={ben ? 'var(--butter-soft)' : 'var(--blue-soft)'} />
      <path d="M6 36c0-9 5-14 12-14s12 5 12 14" fill={ben ? 'var(--blue-deep)' : 'var(--primary)'} />
      {!ben && <circle cx="20" cy="9" r="6" fill="var(--ink)" />}
      <path d="M9 16c-2-14 20-14 18 0v8H9Z" fill="var(--ink)" />
      <ellipse cx="18" cy="18" rx="7" ry="9" fill="#F0B891" />
      <path d="M10 15c3 0 8-3 9-6 2 4 5 6 8 6-1-11-17-10-17 0Z" fill="var(--ink)" />
      <path
        d="M14 18h1m6 0h1m-6 5q2 2 4 0"
        stroke="var(--ink)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
