"""Update DecisionAgent prompts for no_attachment path."""
import json
from pathlib import Path

NO_ATTACHMENT_SYSTEM = """
Missing invoice (no_attachment) handling:
- validationStatus may be \"no_attachment\" when the driver submitted no invoice PDF.
- isValid will be \"false\"; invoiceVendorAddress and invoiceVendorCity may be \"N/A\" or empty — this is expected, not an error.
- Never treat literal strings like \"input.validationStatus\" or unresolved template placeholders as input values.
- When validationStatus is \"no_attachment\":
  - invoiceScore: add 25 points (missing document penalty only)
  - Do NOT add the 50-point \"failed\" status penalty
  - Do NOT add extra points for Amount Consistency, tax ID mismatch, or DPD Driver Cost Relevance (no invoice was analyzed)
  - Do NOT set serviceMismatch from invoice checks (no invoice category available)
  - Base the decision primarily on formScore and priceScore
  - fleetManagerNote MUST state clearly that no invoice attachment was provided
  - recommendations MUST include requesting the invoice from the driver
  - AUTO-REJECT rules that require validationStatus \"failed\" do NOT apply solely because of no_attachment
  - MANUAL-REVIEW if combinedScore >= 60 OR anomalyRisk is \"medium\" or \"high\" OR priceAnomalySeverity is \"high\" or \"critical\"
  - AUTO-APPROVE only if combinedScore < 60 AND anomalyRisk is \"low\" AND priceAnomalySeverity is \"none\" or \"low\"
"""

for rel in ("DecisionAgent/agent.json", "DecisionAgent/.agent-builder/agent.json"):
    path = Path(__file__).parent / rel
    data = json.loads(path.read_text(encoding="utf-8"))

    data["inputSchema"]["properties"]["validationStatus"]["description"] = (
        "Invoice validation outcome from DPD Attachment Checking Agent.\n"
        "Values: \"passed\", \"warning\", \"failed\", \"no_attachment\"\n"
        "\"no_attachment\" means no invoice PDF was submitted; use form and price data for decision."
    )

    for msg in data["messages"]:
        if msg["role"] == "system":
            old = msg["content"]
            old = old.replace(
                '- validationStatus: "passed" | "warning" | "failed"',
                '- validationStatus: "passed" | "warning" | "failed" | "no_attachment"',
            )
            old = old.replace(
                "invoiceScore:\r\n- validationStatus \"failed\": add 50 points",
                "invoiceScore:\r\n- validationStatus \"no_attachment\": add 25 points (missing document only; skip other invoice checks)\r\n- validationStatus \"failed\": add 50 points",
            )
            if "Missing invoice (no_attachment)" not in old:
                insert_at = old.find("\r\n\r\nformScore:")
                old = old[:insert_at] + NO_ATTACHMENT_SYSTEM + old[insert_at:]
            msg["content"] = old
            for tok in msg.get("contentTokens", []):
                if tok.get("type") == "simpleText":
                    tok["rawString"] = old

        if msg["role"] == "user":
            extra = (
                "\r\n15. If validationStatus is \"no_attachment\": skip invoice-only checks "
                "(Amount Consistency, tax ID, service mismatch from invoice). "
                "Use form and price signals. State missing invoice in fleetManagerNote."
            )
            if "no_attachment" not in msg["content"]:
                msg["content"] = msg["content"].replace(
                    "14. Return the final JSON matching the required schema.",
                    "14. Return the final JSON matching the required schema." + extra,
                )
                for tok in msg.get("contentTokens", []):
                    if tok.get("type") == "simpleText" and "14. Return the final JSON" in tok.get("rawString", ""):
                        tok["rawString"] = tok["rawString"].replace(
                            "14. Return the final JSON matching the required schema.",
                            "14. Return the final JSON matching the required schema." + extra,
                        )

    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("Updated", path)
