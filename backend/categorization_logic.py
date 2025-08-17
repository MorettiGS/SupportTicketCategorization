import os
import json
import time
from collections import defaultdict
from typing import List, Dict, Any

MODEL_NAME = os.environ.get("MODEL_NAME", "typeform/distilbert-base-uncased-mnli")
BATCH_SIZE = int(os.environ.get("BATCH_SIZE", "16"))

from transformers import pipeline

class TicketAnalyzer:
    def __init__(self, candidate_labels: List[str] = None, batch_size: int = BATCH_SIZE):
        if candidate_labels is None:
            candidate_labels = [
                "Account Issues",
                "Returns/Exchanges",
                "Payment Issues",
                "Shipping Issues",
                "Product Issues",
                "Order Modification",
                "Pricing/Promotions",
            ]
        self.candidate_labels = candidate_labels
        self.urgency_keywords = {"urgent", "asap", "emergency", "immediately"}
        self.batch_size = batch_size
        self._cache: Dict[str, str] = {}

        print(f"[TicketAnalyzer] Loading local model '{MODEL_NAME}' (this may take a few seconds)...")
        self.classifier = pipeline("zero-shot-classification", model=MODEL_NAME)
        print("[TicketAnalyzer] Model loaded.")

    def analyze_tickets(self, data: Dict[str, Any]) -> List[Dict[str, Any]]:
        tickets = data.get("tickets", [])
        requester_counts = self._count_requester_frequency(tickets)

        texts = []
        idx_map = []
        results = [None] * len(tickets)

        for i, ticket in enumerate(tickets):
            text = self._extract_ticket_text(ticket)
            if text and text in self._cache:
                category = self._cache[text]
                priority = self._determine_priority(ticket, requester_counts)
                copy_ticket = ticket.copy()
                copy_ticket["category"] = category
                copy_ticket["priority"] = priority
                results[i] = copy_ticket
            else:
                texts.append(text)
                idx_map.append(i)

        start = time.time()
        for batch_start in range(0, len(texts), self.batch_size):
            batch_texts = texts[batch_start:batch_start + self.batch_size]
            labels = self._categorize_batch(batch_texts)
            for j, label in enumerate(labels):
                idx_in_tickets = idx_map[batch_start + j]
                ticket = tickets[idx_in_tickets]
                priority = self._determine_priority(ticket, requester_counts)
                copy_ticket = ticket.copy()
                copy_ticket["category"] = label
                copy_ticket["priority"] = priority
                results[idx_in_tickets] = copy_ticket
                text_key = batch_texts[j]
                if text_key:
                    self._cache[text_key] = label
        elapsed = time.time() - start
        print(f"[TicketAnalyzer] Classified {len(texts)} new texts in {elapsed:.2f}s (batch_size={self.batch_size}). Cache size={len(self._cache)}")
        for i, r in enumerate(results):
            if r is None:
                t = tickets[i]
                copy_ticket = t.copy()
                copy_ticket["category"] = "Uncategorized"
                copy_ticket["priority"] = self._determine_priority(t, requester_counts)
                results[i] = copy_ticket
        return results

    def _extract_ticket_text(self, ticket: Dict[str, Any]) -> str:
        subject = ticket.get("subject", "") or ""
        first_comment = ""
        for c in ticket.get("comments", []):
            author = c.get("author", {})
            if author.get("role") == "requester":
                first_comment = c.get("body", "")
                break
        text = f"{subject}. {first_comment}".strip()
        return " ".join(text.split()).lower()

    def _categorize_batch(self, texts: List[str]) -> List[str]:
        if not texts:
            return []
        try:
            res = self.classifier(texts, self.candidate_labels)
            labels = []
            for r in res:
                labs = r.get("labels", [])
                labels.append(labs[0] if labs else "Uncategorized")
            return labels
        except Exception as e:
            print("[TicketAnalyzer] Batch classification failed:", e)
            labels = []
            for t in texts:
                try:
                    r = self.classifier(t, self.candidate_labels)
                    labs = r.get("labels", [])
                    labels.append(labs[0] if labs else "Uncategorized")
                except Exception:
                    labels.append("Uncategorized")
            return labels

    def _determine_priority(self, ticket: Dict[str, Any], requester_counts: Dict[str, int]) -> str:
        email = ticket.get("requester", {}).get("email", "") or ""
        score = 0
        text = self._extract_ticket_text(ticket).lower()
        if any(k in text for k in self.urgency_keywords):
            score += 2
        if requester_counts.get(email.lower(), 0) > 3:
            score += 1
        for c in ticket.get("comments", []):
            body = (c.get("body","") or "").lower()
            if "[internal]" in body or "high propensity to churn" in body:
                score += 2
                break
        if score >= 2:
            return "High"
        elif score == 1:
            return "Medium"
        return "Low"

    def _count_requester_frequency(self, tickets: List[Dict[str, Any]]) -> Dict[str, int]:
        counts = defaultdict(int)
        for t in tickets:
            email = (t.get("requester", {}).get("email") or "").lower()
            counts[email] += 1
        return counts

if __name__ == "__main__":
    import sys
    path = sys.argv[1] if len(sys.argv) > 1 else "tickets.json"
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    a = TicketAnalyzer()
    out = a.analyze_tickets(data)
    print(json.dumps(out[:10], indent=2, ensure_ascii=False))

