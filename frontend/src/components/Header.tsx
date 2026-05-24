import { Link } from '@tanstack/react-router'

const navItems = [
  { to: '/', label: 'Home' },
  { to: '/drums', label: 'Drums' },
  { to: '/piano', label: 'Piano' },
  { to: '/guitar', label: 'Guitar' },
  { to: '/theremin', label: 'Theremin' },
  { to: '/beatpad', label: 'Beat Pad' },
] as const

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-[var(--bm-border)] bg-[var(--bm-header-bg)] px-4 backdrop-blur-xl">
      <nav className="page-wrap flex items-center gap-x-6 py-3">
        {/* Logo */}
        <Link
          to="/"
          className="flex items-center gap-2.5 no-underline"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bm-gradient-primary)] shadow-[0_0_16px_var(--bm-primary-glow)]">
            <span className="text-base">🥁</span>
          </div>
          <span className="text-lg font-bold tracking-tight text-[var(--bm-text)]">
            Beat<span className="glow-text">Motion</span>
          </span>
        </Link>

        {/* Nav Links */}
        <div className="flex items-center gap-x-5 text-sm font-medium overflow-x-auto">
          {navItems.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              className="nav-link whitespace-nowrap"
              activeProps={{ className: 'nav-link is-active' }}
              activeOptions={{ exact: true }}
            >
              {label}
            </Link>
          ))}
        </div>

        {/* Right side */}
        <div className="ml-auto flex items-center gap-3">
          <a
            href="https://github.com/ikhwanand"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg p-2 text-[var(--bm-text-muted)] transition hover:bg-[var(--bm-surface)] hover:text-[var(--bm-text)]"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" width="20" height="20">
              <path
                fill="currentColor"
                d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z"
              />
            </svg>
          </a>
        </div>
      </nav>
    </header>
  )
}
