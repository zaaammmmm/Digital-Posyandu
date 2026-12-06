export default function PageSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Memuat halaman">
      <div className="sk-head">
        <span className="sk-line sk-sm" />
        <span className="sk-line sk-lg" />
      </div>
      <div className="stats">
        <div className="stat sk-card" />
        <div className="stat sk-card" />
        <div className="stat sk-card" />
      </div>
      <div className="card sk-panel" />
    </div>
  )
}
