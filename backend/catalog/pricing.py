"""
Centralized Pricing & Currency Conversion Utility for PcLoom.

All catalog Product.price records are stored authoritatively in USD.
This module is the single source of truth for converting catalog USD prices
into authoritative INR rupee amounts (and integer paise) using the explicitly
configured USD_TO_INR_RATE setting.
"""

from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from django.conf import settings


def get_usd_to_inr_rate() -> Decimal:
    """Return the configured demo USD-to-INR conversion rate."""
    raw = getattr(settings, "USD_TO_INR_RATE", Decimal("85"))
    try:
        rate = Decimal(str(raw))
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise ValueError("USD_TO_INR_RATE must be a valid positive number.") from exc

    if rate <= 0:
        raise ValueError("USD_TO_INR_RATE must be greater than zero.")
    return rate


def convert_usd_to_inr(usd_amount) -> Decimal:
    """
    Convert an authoritative USD price into rounded whole-rupee INR Decimal (0.00).

    Never infers currency via thresholds; all inputs are explicitly treated as USD
    and rounded consistently using ROUND_HALF_UP to the nearest whole rupee.
    """
    try:
        usd = Decimal(str(usd_amount))
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise ValueError(f"Invalid USD amount: {usd_amount!r}") from exc

    if usd < 0:
        raise ValueError("USD amount cannot be negative.")

    rate = get_usd_to_inr_rate()
    whole_rupees = (usd * rate).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    return whole_rupees.quantize(Decimal("0.01"))


def get_product_inr_price(product) -> Decimal:
    """Return the authoritative INR unit price for a catalog Product instance."""
    return convert_usd_to_inr(product.price)


def inr_to_paise(inr_amount) -> int:
    """Convert an INR Decimal amount into integer paise (minor currency units)."""
    try:
        inr = Decimal(str(inr_amount))
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise ValueError(f"Invalid INR amount: {inr_amount!r}") from exc

    if inr < 0:
        raise ValueError("INR amount cannot be negative.")

    paise = (inr * Decimal("100")).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    return int(paise)
