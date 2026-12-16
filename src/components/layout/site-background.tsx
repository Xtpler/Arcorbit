export function SiteBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background"
    >
      <div className="absolute -top-64 start-1/2 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-gate-violet/10 blur-[160px] rtl:translate-x-1/2" />
    </div>
  )
}
