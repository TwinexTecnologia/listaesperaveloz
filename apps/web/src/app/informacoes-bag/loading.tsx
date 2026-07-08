export default function InformacoesBagLoading() {
  return (
    <div className="page-shell">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Carregando entregadores</h2>
            <p>Preparando a base e as metricas da operacao.</p>
          </div>
        </div>

        <div className="comparison-bars">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="comparison-row">
              <div className="comparison-row-top">
                <strong>Carregando...</strong>
                <span>--</span>
              </div>
              <div className="comparison-track">
                <div className="comparison-fill comparison-fill-neutral" style={{ width: `${55 + index * 8}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
