from flask import Flask, jsonify, request
from flask_cors import CORS
from categorization_logic import TicketAnalyzer
import os, traceback, time

app = Flask(__name__)
CORS(app)

analyzer = None
try:
    analyzer = TicketAnalyzer()
except Exception as e:
    print("Failed to initialize TicketAnalyzer:", e)

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"ok": True, "analyzer_loaded": analyzer is not None})

@app.route("/analyze", methods=["POST"])
def analyze():
    global analyzer
    if analyzer is None:
        return jsonify({"error": "analyzer not initialized on server. Check logs."}), 500
    try:
        payload = request.get_json(force=True)
        t0 = time.time()
        results = analyzer.analyze_tickets(payload)
        elapsed = time.time() - t0
        print(f"[app] analyze processed {len(payload.get('tickets', []))} tickets in {elapsed:.2f}s")
        return jsonify({"tickets": results})
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": "internal_error", "message": str(e)}), 500

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
