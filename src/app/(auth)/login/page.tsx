import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <main className="login-page">
      <section className="login-panel">
        <div>
          <p className="eyebrow">Passwordless sign-in</p>
          <h1>Two-user household access without password drift.</h1>
          <p>
            Request a one-time code, verify it, and move straight into the shared finance workspace.
          </p>
        </div>
        <LoginForm />
      </section>
    </main>
  );
}
