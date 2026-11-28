import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="auth-card" style={{ textAlign: 'center' }}>
      <div className="card card-body stack">
        <h1>404</h1>
        <p className="muted">Stránka neexistuje alebo k nej nemáte prístup.</p>
        <Link href="/" className="btn btn-primary">Domov</Link>
      </div>
    </div>
  );
}
