"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePlaidLink } from "react-plaid-link";

export function PlaidLinkLauncher() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [configured, setConfigured] = useState(true);
  const [message, setMessage] = useState("Getting the secure bank connection ready...");
  const [isLoadingToken, setIsLoadingToken] = useState(true);
  const [actionLabel, setActionLabel] = useState<"idle" | "connecting" | "refreshing">("idle");

  useEffect(() => {
    startTransition(async () => {
      try {
        const response = await fetch("/api/plaid/link-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({})
        });
        const result = await response.json();
        setLinkToken(result.linkToken ?? null);
        setConfigured(Boolean(result.configured));
        setMessage(
          result.configured
            ? "Ready. Use Connect bank to choose an institution and import accounts."
            : "Plaid credentials are not configured yet. Add PLAID_CLIENT_ID and PLAID_SECRET to use bank linking."
        );
      } catch {
        setConfigured(false);
        setMessage("Could not reach Plaid setup right now. Try again in a moment.");
      } finally {
        setIsLoadingToken(false);
      }
    });
  }, []);

  const { open, ready } = usePlaidLink({
    token: linkToken,
    onSuccess: (publicToken) => {
      startTransition(async () => {
        setActionLabel("connecting");
        setMessage("Connecting your institution and importing accounts...");
        try {
          const response = await fetch("/api/plaid/exchange", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({ publicToken })
          });
          const result = await response.json();
          setMessage(
            result.configured
              ? `${result.institutionName} connected. Imported ${result.accountsConnected} account${result.accountsConnected === 1 ? "" : "s"}, ${result.transactionsSynced ?? 0} transactions, and ${result.holdingsSynced ?? 0} holdings.`
              : "Plaid exchange route is wired, but Plaid credentials are not configured."
          );
          router.refresh();
        } catch {
          setMessage("The bank connection did not finish cleanly. Please try again.");
        } finally {
          setActionLabel("idle");
        }
      });
    }
  });

  return (
    <div className="stack-gap">
      <div className="step-list">
        <div className="step-item">
          <span className={`step-dot ${configured && !isLoadingToken ? "step-dot-ready" : ""}`}>1</span>
          <div>
            <strong>Connect your bank</strong>
            <p className="panel-note">Choose an institution and sign in through Plaid.</p>
          </div>
        </div>
        <div className="step-item">
          <span className="step-dot">2</span>
          <div>
            <strong>Review imported accounts</strong>
            <p className="panel-note">Balances and connection health will appear on this page after sync.</p>
          </div>
        </div>
      </div>
      <div className="link-box">
        <button
          className="primary-button"
          disabled={isPending || isLoadingToken || !configured || !ready}
          onClick={() => open()}
        >
          {isLoadingToken
            ? "Preparing secure login..."
            : actionLabel === "connecting"
              ? "Connecting..."
              : configured
                ? "Connect bank"
                : "Plaid not configured"}
        </button>
        <button
          className="ghost-button"
          disabled={isPending || !configured}
          onClick={() =>
            startTransition(async () => {
              setActionLabel("refreshing");
              setMessage("Refreshing balances and transactions. This can take a little while...");
              try {
                const response = await fetch("/api/plaid/sync", {
                  method: "POST"
                });
                const result = await response.json();
                setMessage(result.message ?? "Plaid sync completed.");
                router.refresh();
              } catch {
                setMessage("Refresh did not finish cleanly. Please try again.");
              } finally {
                setActionLabel("idle");
              }
            })
          }
        >
          {actionLabel === "refreshing" ? "Refreshing..." : "Refresh balances"}
        </button>
      </div>
      <p className="link-message">{message}</p>
    </div>
  );
}
