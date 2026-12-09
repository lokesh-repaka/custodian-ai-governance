"""Deterministic statistical & rule-based anomaly detection for vendor invoices.

Runs alongside LLM risk scoring so math-heavy checks (z-score amount spikes,
threshold structuring, round-number heuristics, and cross-ID duplicate
fingerprints) are enforced deterministically rather than relying solely on
LLM prompt judgment.
"""
import os
import statistics

import psycopg

APPROVAL_THRESHOLD = 5000.0
STRUCTURING_FLOOR = 4500.0
ROUND_AMOUNT_MIN = 1000.0


def _pg_connect():
    password = os.environ.get("PGPASS_CUSTODIAN_BACKEND")
    if not password:
        return None
    db_uri = (
        f"postgresql://custodian_backend:{password}"
        f"@{os.environ.get('POSTGRES_HOST', 'postgres')}:{os.environ.get('POSTGRES_PORT', '5432')}/custodian_backend"
    )
    return psycopg.connect(db_uri, connect_timeout=3)


def _check_duplicate_fingerprint(invoice_id: str, vendor: str | None, amount: float | None) -> str | None:
    """Returns prior invoice_id if same vendor+amount was seen in the last 24h
    under a different invoice_id. Fails open if DB is unreachable (e.g. unit tests)."""
    if not vendor or amount is None or amount <= 0:
        return None
    norm_vendor = " ".join(vendor.lower().split())
    amount_cents = int(round(amount * 100))
    try:
        with _pg_connect() as conn:
            if conn is None:
                return None
            with conn.cursor() as cur:
                cur.execute("""
                    CREATE TABLE IF NOT EXISTS invoice_fingerprints (
                        id BIGSERIAL PRIMARY KEY,
                        invoice_id TEXT NOT NULL,
                        vendor_norm TEXT NOT NULL,
                        amount_cents BIGINT NOT NULL,
                        seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
                    )
                """)
                cur.execute(
                    """
                    SELECT invoice_id FROM invoice_fingerprints
                    WHERE vendor_norm = %s AND amount_cents = %s
                      AND invoice_id != %s
                      AND seen_at >= now() - interval '24 hours'
                    ORDER BY seen_at DESC
                    LIMIT 1
                    """,
                    (norm_vendor, amount_cents, invoice_id),
                )
                row = cur.fetchone()
                cur.execute(
                    """
                    INSERT INTO invoice_fingerprints (invoice_id, vendor_norm, amount_cents)
                    VALUES (%s, %s, %s)
                    """,
                    (invoice_id, norm_vendor, amount_cents),
                )
            conn.commit()
            return row[0] if row else None
    except Exception:
        return None


def detect_anomalies(
    invoice_id: str,
    vendor: str | None,
    amount: float | None,
    lookup: dict,
    check_duplicates: bool = True,
) -> dict:
    """Evaluates deterministic anomaly signals for an extracted invoice."""
    signals: list[dict] = []
    recent = [float(x) for x in (lookup.get("recent_amounts") or []) if x is not None]
    avg_amount = lookup.get("avg_amount")
    if avg_amount is None and recent:
        avg_amount = statistics.mean(recent)

    mean_val = float(avg_amount) if avg_amount is not None else None
    stddev_val = statistics.stdev(recent) if len(recent) >= 2 else None
    z_score = None
    ratio = None

    if amount is not None and amount > 0:
        # 1. Statistical amount spike (z-score + ratio to historical mean)
        if mean_val and mean_val > 0:
            ratio = round(amount / mean_val, 2)
            if stddev_val and stddev_val > 0:
                z_score = round((amount - mean_val) / stddev_val, 2)

            if (z_score is not None and z_score >= 2.5) or ratio >= 3.0:
                signals.append({
                    "code": "amount_spike_high",
                    "severity": "high",
                    "label": f"{ratio:.1f}x Vendor Avg",
                    "detail": (
                        f"Amount ${amount:,.2f} is {ratio:.1f}x vendor mean ${mean_val:,.2f}"
                        + (f" (z={z_score})" if z_score is not None else "")
                    ),
                })
            elif (z_score is not None and z_score >= 1.8) or ratio >= 2.0:
                signals.append({
                    "code": "amount_spike_medium",
                    "severity": "medium",
                    "label": f"{ratio:.1f}x Vendor Avg",
                    "detail": f"Amount ${amount:,.2f} is {ratio:.1f}x vendor mean ${mean_val:,.2f}",
                })

        # 2. Threshold structuring (just below $5,000 auto-approval limit)
        if STRUCTURING_FLOOR <= amount < APPROVAL_THRESHOLD:
            signals.append({
                "code": "near_approval_threshold",
                "severity": "medium",
                "label": "Near $5k Limit",
                "detail": f"Amount ${amount:,.2f} sits just below the ${APPROVAL_THRESHOLD:,.0f} auto-approval threshold",
            })

        # 3. Suspicious round-number heuristic
        if amount >= ROUND_AMOUNT_MIN and abs(amount % 500) < 1e-6:
            signals.append({
                "code": "suspicious_round_amount",
                "severity": "medium",
                "label": "Round Amount",
                "detail": f"Large exact round-number amount (${amount:,.2f})",
            })

        # 4. Cross-ID duplicate invoice fingerprint within 24h
        if check_duplicates:
            prior_id = _check_duplicate_fingerprint(invoice_id, vendor, amount)
            if prior_id:
                signals.append({
                    "code": "duplicate_vendor_amount",
                    "severity": "high",
                    "label": "Possible Duplicate",
                    "detail": f"Matches invoice {prior_id} for {vendor} (${amount:,.2f}) within 24h",
                })

    high_count = sum(1 for s in signals if s["severity"] == "high")
    med_count = sum(1 for s in signals if s["severity"] == "medium")
    anomaly_score = min(1.0, round(high_count * 0.5 + med_count * 0.25, 2))
    requires_human = high_count >= 1 or med_count >= 2

    return {
        "is_anomalous": len(signals) > 0,
        "requires_human": requires_human,
        "anomaly_score": anomaly_score,
        "signals": signals,
        "stats": {
            "vendor_mean": round(mean_val, 2) if mean_val is not None else None,
            "vendor_stddev": round(stddev_val, 2) if stddev_val is not None else None,
            "z_score": z_score,
            "ratio_to_mean": ratio,
        },
    }
