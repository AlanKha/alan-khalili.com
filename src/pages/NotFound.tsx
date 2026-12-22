import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>Off route.</h1>
      <p>There are no holds up here. The page you're looking for doesn't exist.</p>
      <Link to="/" className="button">Downclimb to the homepage</Link>
    </main>
  );
}
