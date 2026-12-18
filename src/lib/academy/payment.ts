/**
 * ── Paid seats ───────────────────────────────────────────────────────────────
 *
 * A session is free unless it carries a price. When the price is set and the
 * owner also gave a payment link, the visitor gets a real checkout: register,
 * then pay, and access opens the moment the payment is confirmed. Nothing here
 * ever invents a price; an unpriced session stays free end to end.
 */

/** Only a complete HTTPS address is accepted — the panel's field is free text. */
export function safePaymentUrl(value: string | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    /* No credentials in a link the owner pastes from elsewhere. */
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * The checkout a visitor should be sent to once registered: the item's own link
 * when it has one, otherwise the studio's gateway URL from the store. Either way
 * the price travels with it so the gateway charges the right amount.
 */
export function checkoutUrl({
  paymentUrl,
  gatewayUrl,
  slug,
  amountToman,
}: {
  paymentUrl?: string;
  gatewayUrl?: string;
  slug: string;
  amountToman: number;
}): string | null {
  const base = safePaymentUrl(paymentUrl) ?? safePaymentUrl(gatewayUrl);
  if (!base || amountToman <= 0) return null;
  try {
    const url = new URL(base);
    /* Fill {amount}/{item} placeholders when the owner used them. */
    const filled = url.toString()
      .replaceAll("%7Bamount%7D", String(amountToman))
      .replaceAll("%7Bitem%7D", encodeURIComponent(slug));
    if (filled !== url.toString()) return filled;
    /* Otherwise pass them as query parameters the gateway can read. */
    if (!url.searchParams.has("amount")) url.searchParams.set("amount", String(amountToman));
    if (!url.searchParams.has("item")) url.searchParams.set("item", slug);
    return url.toString();
  } catch {
    return null;
  }
}
