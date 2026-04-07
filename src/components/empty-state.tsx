export function EmptyState({
  kicker,
  title,
  message
}: {
  kicker: string;
  title: string;
  message: string;
}) {
  return (
    <div className="empty-state">
      <p className="panel-kicker">{kicker}</p>
      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  );
}
