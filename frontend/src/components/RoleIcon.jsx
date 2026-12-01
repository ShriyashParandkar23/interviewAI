const PATHS = {
  code: 'M9.75 6.75 4.5 12l5.25 5.25m4.5-10.5L19.5 12l-5.25 5.25',
  server:
    'M4.5 6.75A1.5 1.5 0 0 1 6 5.25h12a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 18 11.25H6A1.5 1.5 0 0 1 4.5 9.75v-3Zm0 7.5A1.5 1.5 0 0 1 6 12.75h12a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 18 18.75H6A1.5 1.5 0 0 1 4.5 17.25v-3ZM7.5 8.25h.008M7.5 15.75h.008',
  layers:
    'm12 3 8.25 4.5L12 12 3.75 7.5 12 3Zm-8.25 8.25L12 15.75l8.25-4.5M3.75 15.75 12 20.25l8.25-4.5',
  chart: 'M4.5 19.5h15M7.5 19.5v-6m4.5 6v-10.5m4.5 10.5v-15',
  cpu: 'M8.25 8.25h7.5v7.5h-7.5v-7.5Zm2.25 0V4.5m3 3.75V4.5m-3 15v-3.75m3 3.75v-3.75M4.5 10.5h3.75m7.5 0h3.75M4.5 13.5h3.75m7.5 0h3.75',
  cube: 'm12 3 8.25 4.5v9L12 21l-8.25-4.5v-9L12 3Zm0 9v9m0-9L3.75 7.5M12 12l8.25-4.5',
  chat: 'M8.25 15.75A5.25 5.25 0 1 1 13.5 10.5a5.21 5.21 0 0 1-.9 2.94l1.65 3.81-3.84-1.57a5.2 5.2 0 0 1-2.16.47 5.25 5.25 0 0 1 0-10.5',
  pen: 'M16.86 4.86a2.1 2.1 0 0 1 2.97 2.97L8.47 19.19l-4.22.94.94-4.22L16.86 4.86Z',
}

export default function RoleIcon({ name, className }) {
  const d = PATHS[name] ?? PATHS.code
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} />
    </svg>
  )
}
