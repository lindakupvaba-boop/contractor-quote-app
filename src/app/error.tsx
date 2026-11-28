'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="auth-card" style={{ textAlign: 'center' }}>
      <div className="card card-body stack">
        <h1>Niečo sa pokazilo</h1>
        <p className="muted">Skúste to znova. Ak problém pretrváva, kontaktujte účtovníčku.</p>
        <button className="btn btn-primary" onClick={reset}>Skúsiť znova</button>
      </div>
    </div>
  );
}
