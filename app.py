from flask import Flask, jsonify, request
from categorization_logic import TicketAnalyzer
import json

app = Flask(__name__)

@app.route('/analyze', methods=['POST'])
def analyze():
    data = request.json
    analyzer = TicketAnalyzer()
    results = analyzer.analyze_tickets(data)
    return jsonify(results)

if __name__ == '__main__':
    app.run(port=5000, debug=True)