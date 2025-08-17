import React, { useState, useEffect, useMemo } from "react";
import { analyzeTickets } from "./api";
import TicketsTable from "./components/TicketsTable";
import "./index.css";

const API_URL = "http://localhost:5000";

type Ticket = any;

function uniqueSorted<T>(arr: T[]) {
  return Array.from(new Set(arr)).sort();
}

export default function App() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payloadText, setPayloadText] = useState<string>("{}");

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<string>("subject");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    fetch("/tickets.json")
      .then((res) => {
        if (!res.ok) throw new Error("tickets.json not found in /public");
        return res.json();
      })
      .then((data) => {
        setPayloadText(JSON.stringify(data, null, 2));
      })
      .catch((err) => {
        console.warn("Could not load /tickets.json:", err.message);
        setPayloadText("{}");
      });
  }, []);

  const availableCategories = useMemo(
    () => uniqueSorted(tickets.map((t) => t.category || "Uncategorized")),
    [tickets]
  );
  const availablePriorities = useMemo(
    () => uniqueSorted(tickets.map((t) => t.priority || "Low")),
    [tickets]
  );

  useEffect(() => {
    setSelectedCategories(availableCategories.length ? [...availableCategories] : []);
    setSelectedPriorities(availablePriorities.length ? [...availablePriorities] : []);
  }, [availableCategories.join("|"), availablePriorities.join("|")]);

  async function handleAnalyze() {
    setError(null);
    setLoading(true);
    try {
      const parsed = JSON.parse(payloadText);
      const result = await analyzeTickets(API_URL, parsed);
      const resTickets = result.tickets ?? result;
      setTickets(resTickets);
    } catch (err: any) {
      setError(err.message || String(err));
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }

  const filteredAndSorted = useMemo(() => {
    if (!tickets?.length) return [];

    const filtered = tickets.filter((t) => {
      const cat = (t.category || "Uncategorized");
      const pri = (t.priority || "Low");
      const okCat = selectedCategories.length === 0 || selectedCategories.includes(cat);
      const okPri = selectedPriorities.length === 0 || selectedPriorities.includes(pri);
      return okCat && okPri;
    });

    const sorted = filtered.slice().sort((a, b) => {
      const get = (obj: any, key: string) => {
        if (key === "subject") return (obj.subject || "").toString().toLowerCase();
        if (key === "category") return (obj.category || "Uncategorized").toString().toLowerCase();
        if (key === "priority") return (obj.priority || "low").toString().toLowerCase();
        if (key === "requester") return (obj.requester?.email || obj.requester?.name || "").toString().toLowerCase();
        return (obj.subject || "").toString().toLowerCase();
      };

      const va = get(a, sortBy);
      const vb = get(b, sortBy);
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

    return sorted;
  }, [tickets, selectedCategories.join("|"), selectedPriorities.join("|"), sortBy, sortDir]);

  function toggleSelection(current: string[], value: string) {
    if (current.includes(value)) return current.filter((c) => c !== value);
    return [...current, value];
  }

  function handleHeaderSort(field: string) {
    if (sortBy === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir("asc");
    }
  }

  return (
    <div className="app-root">
      <header className="app-header">
        <h1>Ticket Categorizer</h1>
        <p className="subtitle">Edit the payload (from <code>/public/tickets.json</code>) and click Analyze.</p>
      </header>

      <main className="app-main single-column">
        <section className="panel">
          <h3>Payload (tickets.json)</h3>
          <textarea
            className="payload-area"
            rows={12}
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
          />
          <div style={{ marginTop: 10 }}>
            <button className="btn" onClick={handleAnalyze} disabled={loading}>
              {loading ? "Analyzing..." : "Analyze tickets"}
            </button>
            <button
              className="btn secondary"
              onClick={() => {
                setSelectedCategories([...availableCategories]);
                setSelectedPriorities([...availablePriorities]);
                setSortBy("subject");
                setSortDir("asc");
              }}
              style={{ marginLeft: 8 }}
              disabled={!tickets.length}
            >
              Reset filters
            </button>
            {error && <div className="error" style={{ marginTop: 8 }}>{error}</div>}
          </div>
        </section>

        <section className="panel filters-panel">
          <h4>Filters & Sorting</h4>

          <div className="filters-row">
            <div className="filter-block">
              <div className="filter-title">Categories</div>
              <div className="checkbox-grid">
                {availableCategories.length === 0 && <small className="muted">Run analysis to see categories</small>}
                {availableCategories.map((c) => (
                  <label key={c} className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(c)}
                      onChange={() => setSelectedCategories(toggleSelection(selectedCategories, c))}
                    />
                    <span>{c}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="filter-block">
              <div className="filter-title">Priorities</div>
              <div className="checkbox-grid">
                {availablePriorities.length === 0 && <small className="muted">Run analysis to see priorities</small>}
                {availablePriorities.map((p) => (
                  <label key={p} className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={selectedPriorities.includes(p)}
                      onChange={() => setSelectedPriorities(toggleSelection(selectedPriorities, p))}
                    />
                    <span>{p}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="filter-block sort-block">
              <div className="filter-title">Sort by</div>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="subject">Subject</option>
                <option value="category">Category</option>
                <option value="priority">Priority</option>
                <option value="requester">Requester</option>
              </select>
              <div style={{ marginTop: 8 }}>
                <button
                  className="btn small"
                  onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                >
                  {sortDir === "asc" ? "Asc" : "Desc"}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="panel">
          <h3>Results ({filteredAndSorted.length})</h3>
          <TicketsTable
            tickets={filteredAndSorted}
            onHeaderSort={handleHeaderSort}
            sortBy={sortBy}
            sortDir={sortDir}
          />
        </section>
      </main>

      <footer className="app-footer">
        <small>Backend: {API_URL}</small>
      </footer>
    </div>
  );
}
