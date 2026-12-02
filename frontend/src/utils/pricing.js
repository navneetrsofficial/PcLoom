/**
 * Authoritative Frontend Pricing Helper for PcLoom.
 *
 * The backend catalog stores authoritative product prices in USD and provides
 * server-converted INR amounts via `price_inr` using USD_TO_INR_RATE (default ₹85).
 * Never infer currency from price magnitude heuristics (e.g., `price < 2000`).
 */

export const DEMO_USD_TO_INR_RATE = 85;

/**
 * Return the authoritative INR unit price (whole rupees) for a component item.
 * Prefers server-supplied `price_inr`; otherwise converts explicit USD `price`.
 */
export function getProductInrPrice(item) {
  if (!item) return 0;

  if (item.price_inr !== undefined && item.price_inr !== null) {
    const parsedInr = Number(item.price_inr);
    if (!Number.isNaN(parsedInr)) {
      return Math.round(parsedInr);
    }
  }

  if (item.price !== undefined && item.price !== null) {
    const parsedUsd = Number(item.price);
    if (!Number.isNaN(parsedUsd)) {
      return Math.round(parsedUsd * DEMO_USD_TO_INR_RATE);
    }
  }

  return 0;
}
