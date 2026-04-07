"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("Pick your email, request a code, then paste it here.");

  return (
    <div className="login-card">
      <div className="chip-row">
        <button className="ghost-button small-button" type="button" onClick={() => setEmail("ben@example.com")}>
          I’m Ben
        </button>
        <button className="ghost-button small-button" type="button" onClick={() => setEmail("genesis@example.com")}>
          I’m Genesis
        </button>
      </div>
      <div className="login-section">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          placeholder="ben@example.com or genesis@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <button
        className="primary-button"
        disabled={isPending || !email.trim()}
        onClick={() =>
          startTransition(async () => {
            setMessage("Sending your code...");
            try {
              const response = await fetch("/api/auth/request-code", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email })
              });
              const result = await response.json();
              setMessage(result.message);
            } catch {
              setMessage("Could not send a code right now. Please try again.");
            }
          })
        }
      >
        Email me a code
      </button>
      <div className="login-section">
        <label htmlFor="code">Verification code</label>
        <input id="code" value={code} onChange={(event) => setCode(event.target.value)} />
      </div>
      <button
        className="ghost-button"
        disabled={isPending || !email.trim() || !code.trim()}
        onClick={() =>
          startTransition(async () => {
            setMessage("Signing you in...");
            try {
              const response = await fetch("/api/auth/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, code })
              });

              if (response.ok) {
                router.push("/app/overview");
                router.refresh();
                return;
              }

              const result = await response.json();
              setMessage(result.message);
            } catch {
              setMessage("Could not sign in right now. Please try again.");
            }
          })
        }
      >
        Sign in
      </button>
      <p className="login-message">{message}</p>
    </div>
  );
}
