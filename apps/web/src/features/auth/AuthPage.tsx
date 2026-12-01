import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../app/auth";
export function AuthPage({ register = false }: { register?: boolean }) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  const auth = useAuth(),
    navigate = useNavigate();
  return (
    <section className="auth-layout">
      <div className="auth-story">
        <span className="eyebrow">WELCOME TO THE COMMONS</span>
        <h1>
          Good work starts
          <br />
          with a little space.
        </h1>
        <p>
          A quiet desk. A room for your next big idea.
          <br />A place to make things happen, together.
        </p>
        <div className="desk-art" aria-hidden="true">
          <div className="desk-lamp" />
          <div className="desk-book" />
          <div className="desk-top" />
        </div>
        <span className="small">Buntu Commons · Work. Learn. Belong.</span>
      </div>
      <div className="panel auth-panel">
        <span className="eyebrow">MAKE YOURSELF AT HOME</span>
        <h2>{register ? "Join the commons" : "Welcome back"}</h2>
        <p className="muted">
          {register
            ? "Create your member account."
            : "Sign in to find your next space."}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            setError("");
            try {
              await auth.login(email, password, register ? name : undefined);
              navigate("/board");
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setPending(false);
            }
          }}
        >
          {register && (
            <label>
              Your name
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              minLength={register ? 10 : 1}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="primary" disabled={pending}>
            {pending ? "Please wait…" : register ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="small muted">
          {register ? "Already a member?" : "New around here?"}{" "}
          <Link to={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Become a member"}
          </Link>
        </p>
        <p className="small muted">
          For your privacy, a page reload signs you out.
        </p>
      </div>
    </section>
  );
}
