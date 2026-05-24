export default function Footer() {
  return (
    <footer className="mt-auto border-t border-[var(--bm-border)] bg-[var(--bm-header-bg)] px-4 py-6 backdrop-blur-lg">
      <div className="page-wrap flex flex-col items-center justify-between gap-3 sm:flex-row">
        <p className="m-0 text-sm text-[var(--bm-text-muted)]">
          © 2026 <span className="font-semibold text-[var(--bm-text-secondary)]">BeatMotion</span> — Play music with your hands
        </p>
        <p className="m-0 text-xs text-[var(--bm-text-muted)]">
          Powered by MediaPipe · Tone.js · React
        </p>
      </div>
    </footer>
  )
}
