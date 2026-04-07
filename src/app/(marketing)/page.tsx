import Link from "next/link";

export default function MarketingPage() {
  return (
    <main className="marketing-page">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Private household finance stack</p>
          <h1>Replace Simplifi with something built around your money, not generic budgeting templates.</h1>
          <p>
            Plaid-powered account sync, per-person spend attribution, investment-aware net worth, and the flow graph
            that actually matters.
          </p>
          <div className="hero-actions">
            <Link href="/login" className="primary-button">
              Enter household app
            </Link>
            <Link href="/app/settings/accounts" className="ghost-button">
              See connection setup
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
