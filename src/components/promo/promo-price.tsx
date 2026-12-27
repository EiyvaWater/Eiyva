export function PromoPrice({
  price,
  oldPrice,
  saving,
  insteadOf,
}: {
  price?: string;
  oldPrice?: string;
  /** Готовий рядок «вигода 95 грн» */
  saving?: string;
  insteadOf: string;
}) {
  return (
    <p className="ps-price" aria-live="polite">
      <span className="tabular">{price}</span>
      <span className="ps-old">
        <span>
          <span className="sr-only">{insteadOf} </span>
          <s className="tabular">{oldPrice}</s>
        </span>
        <span className="ps-saving tabular">{saving}</span>
      </span>
    </p>
  );
}
