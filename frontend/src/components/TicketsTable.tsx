type Ticket = any;

export default function TicketsTable({
  tickets,
  onHeaderSort,
  sortBy,
  sortDir,
}: {
  tickets: Ticket[];
  onHeaderSort?: (field: string) => void;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}) {
  const headerCell = (label: string, field: string) => {
    const isActive = sortBy === field;
    const arrow = isActive ? (sortDir === "asc" ? " ▲" : " ▼") : "";
    return (
      <th
        className="table-header"
        onClick={() => onHeaderSort && onHeaderSort(field)}
        style={{ cursor: onHeaderSort ? "pointer" : "default" }}
      >
        {label} {arrow}
      </th>
    );
  };

  if (!tickets?.length) {
    return <div className="empty">No tickets to display.</div>;
  }

  return (
    <div className="table-wrap">
      <table className="tickets-table">
        <thead>
          <tr>
            {headerCell("Subject", "subject")}
            {headerCell("Requester", "requester")}
            {headerCell("Category", "category")}
            {headerCell("Priority", "priority")}
          </tr>
        </thead>
        <tbody>
          {tickets.map((t: any, idx: number) => (
            <tr key={idx}>
              <td className="td-subject">{t.subject}</td>
              <td>{t.requester?.email || t.requester?.name || "-"}</td>
              <td>{t.category || "Uncategorized"}</td>
              <td>{t.priority || "Low"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
