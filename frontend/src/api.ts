export async function analyzeTickets(apiUrl: string, data: any) {
  const resp = await fetch(`${apiUrl}/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    throw new Error(err.message || `Server returned ${resp.status}`);
  }
  return resp.json();
}
