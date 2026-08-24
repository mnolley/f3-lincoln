export function LoginForm({ error, next }: { error?: string; next?: string }) {
  return (
    <div className="mx-auto max-w-md">
      <div className="card-panel p-6 sm:p-8">
        <p className="section-label">Restricted</p>
        <h2 className="mt-2 font-display text-xl font-bold uppercase text-white">
          2nd F Admin
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          Manage the Reading Group calendar and book poll. Password is the same
          Gloom password used for PAX tools.
        </p>
        <form action="/api/2nd-f/auth" method="post" className="mt-6 space-y-4">
          <input type="hidden" name="intent" value="login" />
          {next ? <input type="hidden" name="next" value={next} /> : null}
          <div>
            <label
              htmlFor="reading-group-password"
              className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-ink-dim"
            >
              Password
            </label>
            <input
              id="reading-group-password"
              name="password"
              type="password"
              autoComplete="current-password"
              className="field-input"
              placeholder="•••••"
              required
            />
          </div>
          {error ? (
            <p className="text-sm text-f3-red" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary w-full">
            Unlock
          </button>
        </form>
      </div>
    </div>
  );
}
