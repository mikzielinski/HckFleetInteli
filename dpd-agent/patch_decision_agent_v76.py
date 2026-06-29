"""1.0.76: Never AUTO-APPROVE when invoice attachment is missing."""
import json
from pathlib import Path

OLD_NO_ATTACHMENT = """Missing invoice (no_attachment) handling:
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
  - AUTO-APPROVE only if combinedScore < 60 AND anomalyRisk is \"low\" AND priceAnomalySeverity is \"none\" or \"low\""""

NEW_NO_ATTACHMENT = """Missing invoice (no_attachment) handling — MANDATORY:
- validationStatus may be \"no_attachment\" when the driver submitted no invoice PDF.
- isValid will be \"false\"; invoiceVendorAddress and invoiceVendorCity may be \"N/A\" or empty — expected, not an error.
- Never treat literal strings like \"input.validationStatus\" or unresolved template placeholders as input values.
- Treat as missing invoice if ANY of: validationStatus is \"no_attachment\"; Document Presence check status is \"failed\"; isValid is \"false\" with no invoice analyzed.
- When invoice is missing:
  - invoiceScore: add 25 points (missing document penalty only)
  - Do NOT add the 50-point \"failed\" status penalty for invoice content issues
  - Do NOT set serviceMismatch from invoice checks
  - fleetManagerNote MUST state clearly that no invoice attachment was provided
  - recommendations MUST include requesting the invoice from the driver
  - NEVER output decision \"AUTO-APPROVE\" — this is a hard business rule with no exceptions
  - If combinedScore >= 120: decision is AUTO-REJECT
  - Otherwise: decision is at minimum MANUAL-REVIEW (even when form and price look clean)"""

OLD_AUTO_REJECT = """AUTO-REJECT if ANY of:
- combinedScore >= 120
- validationStatus is \"failed\" AND anomalyRisk is \"high\""""
NEW_AUTO_REJECT = """AUTO-REJECT if ANY of:
- combinedScore >= 120
- validationStatus is \"no_attachment\" AND combinedScore >= 120
- validationStatus is \"failed\" AND anomalyRisk is \"high\""""

OLD_MANUAL = """MANUAL-REVIEW if ANY of:
- combinedScore 60–119
- validationStatus is \"failed\" AND anomalyRisk is \"medium\""""
NEW_MANUAL = """MANUAL-REVIEW if ANY of:
- validationStatus is \"no_attachment\" (unless already AUTO-REJECT)
- Document Presence check has status \"failed\" due to missing attachment (unless already AUTO-REJECT)
- combinedScore 60–119
- validationStatus is \"failed\" AND anomalyRisk is \"medium\""""

OLD_AUTO_APPROVE = """AUTO-APPROVE if ALL of:
- combinedScore < 60
- validationStatus is \"passed\" or \"warning\"
- anomalyRisk is \"low\"
- priceAnomalySeverity is \"none\" or \"low\""""
NEW_AUTO_APPROVE = """AUTO-APPROVE if ALL of:
- combinedScore < 60
- validationStatus is \"passed\" or \"warning\" (NEVER \"no_attachment\" or \"failed\")
- isValid is \"true\"
- no Document Presence check with status \"failed\"
- anomalyRisk is \"low\"
- priceAnomalySeverity is \"none\" or \"low\""""

USER_OLD = """15. If validationStatus is \"no_attachment\": skip invoice-only checks (Amount Consistency, tax ID, service mismatch from invoice). Use form and price signals. State missing invoice in fleetManagerNote."""
USER_NEW = """15. If validationStatus is \"no_attachment\" or invoice is missing: skip invoice-only checks; NEVER output AUTO-APPROVE; use MANUAL-REVIEW minimum (AUTO-REJECT if combinedScore >= 120); state missing invoice in fleetManagerNote."""

for rel in ("DecisionAgent/agent.json", "DecisionAgent/.agent-builder/agent.json"):
    path = Path(__file__).parent / rel
    data = json.loads(path.read_text(encoding="utf-8"))
    data["inputSchema"]["properties"]["validationStatus"]["description"] = (
        "Invoice validation outcome.\n"
        "Values: \"passed\", \"warning\", \"failed\", \"no_attachment\"\n"
        "\"no_attachment\" means no invoice PDF — NEVER allow AUTO-APPROVE."
    )
    for msg in data["messages"]:
        if msg["role"] == "system":
            c = msg["content"]
            c = c.replace(OLD_NO_ATTACHMENT, NEW_NO_ATTACHMENT)
            c = c.replace(OLD_AUTO_REJECT, NEW_AUTO_REJECT)
            c = c.replace(OLD_MANUAL, NEW_MANUAL)
            c = c.replace(OLD_AUTO_APPROVE, NEW_AUTO_APPROVE)
            msg["content"] = c
            for tok in msg.get("contentTokens", []):
                if tok.get("type") == "simpleText":
                    tok["rawString"] = c
        if msg["role"] == "user":
            c = msg["content"].replace(USER_OLD, USER_NEW)
            msg["content"] = c
            for tok in msg.get("contentTokens", []):
                if tok.get("type") == "simpleText" and USER_OLD in tok.get("rawString", ""):
                    tok["rawString"] = tok["rawString"].replace(USER_OLD, USER_NEW)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("Updated", path)
