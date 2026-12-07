import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="text-muted">The page you opened does not exist or has moved.</p>
      <Link to="/" className="inline-block font-medium text-accent underline underline-offset-4">
        Back to overview
      </Link>
    </div>
  );
}
