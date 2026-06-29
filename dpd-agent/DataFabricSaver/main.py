"""Persist DecisionAgent output to Data Fabric via UiPath SDK entities API."""

from __future__ import annotations

from datetime import date

from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field
from uipath.platform import UiPath

DPD_POC = "4e2e38d9-bf4a-f111-8ef3-000d3a261acd"
DPD_FLAGS = "8d83c3fe-c34a-f111-8ef3-000d3a261acd"

# DPDPOC Status values used by Fleet Manager and Driver App (free-text field).
STATUS_APPROVED = "Approved"
STATUS_UNDER_REVIEW = "Under Review"
STATUS_REJECTED = "Rejected"
STATUS_FLAGGED = "Flagged"


class Input(BaseModel):
    recordId: str = Field(description="DPDPOC record GUID")
    decision: str = Field(description="AUTO-APPROVE | AUTO-REJECT | MANUAL-REVIEW")
    combinedScore: str = "0"
    riskLevel: str = "low"
    fleetManagerNote: str = ""
    carRegistrationNum: str = ""
    validationStatus: str = ""


class State(BaseModel):
    recordId: str
    decision: str
    combinedScore: str = "0"
    riskLevel: str = "low"
    fleetManagerNote: str = ""
    carRegistrationNum: str = ""
    validationStatus: str = ""
    success: bool = False
    pocUpdateTime: str = ""
    flagRecordId: str = ""
    appliedStatus: str = ""
    message: str = ""


class Output(BaseModel):
    success: bool
    pocUpdateTime: str = ""
    flagRecordId: str = ""
    appliedStatus: str = ""
    message: str = ""


def _map_status(decision: str) -> str:
    """Map DecisionAgent decision to DPDPOC Status — always overwrites prior Status."""
    if decision == "AUTO-REJECT":
        return STATUS_REJECTED
    if decision == "MANUAL-REVIEW":
        return STATUS_UNDER_REVIEW
    return STATUS_APPROVED


def _map_flag_type(decision: str) -> list[int]:
    if decision == "AUTO-REJECT":
        return [13]  # UnauthorizedService
    return [15]  # SuspiciousDocument


def _map_flag_status(decision: str, combined_score: str) -> int:
    if decision == "AUTO-REJECT":
        return 0  # Rejected
    try:
        score = float(combined_score or 0)
    except ValueError:
        score = 0.0
    return 5 if score > 79 else 4  # Escalated / UnderReview


def _map_severity(risk_level: str) -> int:
    return {
        "low": 0,
        "medium": 2,
        "high": 1,
        "critical": 3,
    }.get(risk_level.lower(), 0)


def _map_fraud_flag(decision: str) -> str:
    return "false" if decision == "AUTO-APPROVE" else "true"


def _enforce_missing_invoice_decision(decision: str, validation_status: str) -> str:
    """Never persist Approved when no invoice attachment was provided."""
    if validation_status == "no_attachment" and decision == "AUTO-APPROVE":
        return "MANUAL-REVIEW"
    return decision


def _record_field(record: object, *names: str) -> str:
    for name in names:
        if isinstance(record, dict) and name in record:
            value = record[name]
            return "" if value is None else str(value)
        value = getattr(record, name, None)
        if value is not None:
            return str(value)
    return ""


def _failure_messages(response: object) -> str:
    failures = getattr(response, "failure_records", None) or []
    parts: list[str] = []
    for item in failures:
        msg = getattr(item, "message", None) or getattr(item, "error", None) or str(item)
        parts.append(str(msg))
    return "; ".join(parts)


def _build_poc_patch(record_id: str, decision: str, fleet_manager_note: str) -> dict[str, str]:
    """Build DPDPOC update payload — unconditional Status/FraudFlag overwrite after analysis."""
    return {
        "Id": record_id,
        "Status": _map_status(decision),
        "FraudFlag": _map_fraud_flag(decision),
        "FleetManagerNote": fleet_manager_note or "",
    }


def _status_from_record(record: object) -> str:
    return _record_field(record, "Status", "status")


async def _read_poc_status(sdk: UiPath, record_id: str) -> str:
    """Read-back Status; SQL query often fails in agent runtime — swallow and return empty."""
    safe_id = record_id.replace("'", "''")
    try:
        rows = await sdk.entities.query_entity_records_async(
            f"SELECT Status FROM DPDPOC WHERE Id = '{safe_id}'"
        )
    except Exception:
        return ""
    if not rows:
        return ""
    row = rows[0]
    if isinstance(row, dict):
        return str(row.get("Status") or row.get("status") or "")
    return _status_from_record(row)


async def _update_poc_record(
    sdk: UiPath,
    record_id: str,
    decision: str,
    fleet_manager_note: str,
) -> tuple[bool, str, str]:
    """Update DPDPOC and verify Status was applied (handles Driver Corrected → Rejected)."""
    expected_status = _map_status(decision)
    patch = _build_poc_patch(record_id, decision, fleet_manager_note)

    update_resp = await sdk.entities.update_records_async(DPD_POC, [patch])
    if update_resp.failure_records:
        return False, "", f"DPDPOC update failed: {_failure_messages(update_resp)}"

    poc_update_time = ""
    applied_from_update = ""
    if update_resp.success_records:
        updated = update_resp.success_records[0]
        poc_update_time = _record_field(updated, "UpdateTime", "update_time", "updateTime")
        applied_from_update = _status_from_record(updated)

    # Trust update response first — avoids false failures when SQL read-back is unavailable.
    if applied_from_update == expected_status:
        return True, poc_update_time, expected_status

    actual_status = applied_from_update or await _read_poc_status(sdk, record_id)
    if actual_status == expected_status:
        return True, poc_update_time, expected_status

    # Retry once — ensures overwrite when prior Status was Driver Corrected / Action Required
    retry_resp = await sdk.entities.update_records_async(DPD_POC, [patch])
    if retry_resp.failure_records:
        return (
            False,
            poc_update_time,
            f"Status verify failed (expected {expected_status}, got {actual_status!r}); "
            f"retry failed: {_failure_messages(retry_resp)}",
        )

    if retry_resp.success_records:
        retry_status = _status_from_record(retry_resp.success_records[0])
        retry_time = _record_field(
            retry_resp.success_records[0], "UpdateTime", "update_time", "updateTime"
        )
        if retry_time:
            poc_update_time = retry_time
        if retry_status == expected_status:
            return True, poc_update_time, expected_status

    actual_status = await _read_poc_status(sdk, record_id)
    if actual_status != expected_status:
        return (
            False,
            poc_update_time,
            f"Status not updated (expected {expected_status}, still {actual_status!r})",
        )

    return True, poc_update_time, expected_status


async def save_node(state: State) -> State:
    sdk = UiPath()
    decision = _enforce_missing_invoice_decision(state.decision, state.validationStatus)

    ok, poc_update_time, status_or_error = await _update_poc_record(
        sdk,
        state.recordId,
        decision,
        state.fleetManagerNote,
    )
    if not ok:
        return state.model_copy(
            update={
                "success": False,
                "message": status_or_error,
            }
        )

    applied_status = status_or_error
    flag_id = ""
    if decision in ("AUTO-REJECT", "MANUAL-REVIEW"):
        flag_record = {
            "RelatedCostRecordID": state.recordId,
            "RecordID": state.recordId,
            "FlagType": _map_flag_type(decision),
            "FlagStatus": _map_flag_status(decision, state.combinedScore),
            "Severity": _map_severity(state.riskLevel),
            "AIConfidenceScore": state.combinedScore,
            "Description": state.fleetManagerNote or "",
            "RequiresAction": "Place expense on hold pending manager approval and document review.",
            "AssignedTo": "Fleet Manager",
            "FllagedatDate": date.today().isoformat(),
            "CarRegistration": state.carRegistrationNum or "",
        }

        create_resp = await sdk.entities.insert_records_async(DPD_FLAGS, [flag_record])
        if create_resp.failure_records:
            return state.model_copy(
                update={
                    "success": False,
                    "pocUpdateTime": poc_update_time,
                    "appliedStatus": applied_status,
                    "message": f"DPDVehicleFlags create failed: {_failure_messages(create_resp)}",
                }
            )

        if create_resp.success_records:
            flag_id = _record_field(create_resp.success_records[0], "Id", "id")

    return state.model_copy(
        update={
            "success": True,
            "pocUpdateTime": poc_update_time,
            "flagRecordId": flag_id,
            "appliedStatus": applied_status,
            "message": "Saved to Data Fabric",
        }
    )


async def output_node(state: State) -> Output:
    return Output(
        success=state.success,
        pocUpdateTime=state.pocUpdateTime,
        flagRecordId=state.flagRecordId,
        appliedStatus=state.appliedStatus,
        message=state.message,
    )


builder = StateGraph(State, input=Input, output=Output)
builder.add_node("save", save_node)
builder.add_node("output", output_node)
builder.add_edge(START, "save")
builder.add_edge("save", "output")
builder.add_edge("output", END)

graph = builder.compile()
