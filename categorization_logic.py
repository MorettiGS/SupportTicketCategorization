from transformers import pipeline
from collections import defaultdict
import json

class TicketAnalyzer:
    def __init__(self):
        self.classifier = pipeline("zero-shot-classification", model="facebook/bart-large-mnli")
        self.candidate_labels = [
            "Account Issues", 
            "Returns/Exchanges", 
            "Payment Issues", 
            "Shipping Issues", 
            "Product Issues", 
            "Order Modification",
            "Pricing/Promotions"
        ]
        self.urgency_keywords = {"urgent", "asap", "emergency", "immediately"}

    def analyze_tickets(self, data):
        tickets = data["tickets"]
        requester_counts = self._count_requester_frequency(tickets)
        
        for ticket in tickets:
            ticket_text = self._extract_ticket_text(ticket)
            ticket["category"] = self._categorize(ticket_text)
            ticket["priority"] = self._determine_priority(ticket, requester_counts)
        
        return tickets

    def _extract_ticket_text(self, ticket):
        subject = ticket["subject"]
        first_comment = next(
            (c["body"] for c in ticket["comments"] if c["author"]["role"] == "requester"), 
            ""
        )
        return f"{subject}. {first_comment}".lower()

    def _categorize(self, text):
        result = self.classifier(text, self.candidate_labels)
        return result["labels"][0]

    def _determine_priority(self, ticket, requester_counts):
        email = ticket["requester"]["email"]
        priority_score = 0
        
        text = self._extract_ticket_text(ticket)
        if any(keyword in text for keyword in self.urgency_keywords):
            priority_score += 2
        
        if requester_counts[email] > 3:
            priority_score += 1
            
        return "High" if priority_score >= 2 else "Medium" if priority_score == 1 else "Low"

    def _count_requester_frequency(self, tickets):
        counts = defaultdict(int)
        for ticket in tickets:
            email = ticket["requester"]["email"]
            counts[email] += 1
        return counts

if __name__ == "__main__":
    with open("tickets.json") as f:
        data = json.load(f)
    
    analyzer = TicketAnalyzer()
    analyzed_tickets = analyzer.analyze_tickets(data)
    
    for ticket in analyzed_tickets:
        print(f"Subject: {ticket['subject']}")
        print(f"Category: {ticket['category']}")
        print(f"Priority: {ticket['priority']}")
        print("-" * 50)