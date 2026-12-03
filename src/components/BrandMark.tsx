export const TAGLINE = "Safeguarding Medicines, Protecting Communities.";

type BrandVariant = "primary" | "sidebar" | "login-dark" | "login-mobile" | "topbar-compact";

// compact and inverted are older shortcuts for the topbar-compact and sidebar variants.
function resolveVariant(variant: BrandVariant, compact: boolean, inverted: boolean): BrandVariant {
  if (variant !== "primary") return variant;
  if (inverted) return "sidebar";
  if (compact) return "topbar-compact";

  return "primary";
}

export function BrandMark({
  variant = "primary",
  compact = false,
  inverted = false,
}: {
  variant?: BrandVariant;
  compact?: boolean;
  inverted?: boolean;
}) {
  const resolved = resolveVariant(variant, compact, inverted);

  if (resolved === "sidebar") {
    return (
      <div className="brand-header brand-header--sidebar">
        <img
          className="brand-header__icon"
          src="/brand/02-icon-mark-reversed.svg"
          alt=""
          aria-hidden="true"
        />
        <div className="brand-header__text">
          <span className="brand-header__wordmark">BantayLunas</span>
          <span className="brand-header__tagline">{TAGLINE}</span>
        </div>
      </div>
    );
  }

  if (resolved === "login-dark") {
    return (
      <div className="brand-header brand-header--login-dark">
        <img
          className="brand-header__icon"
          src="/brand/02-icon-mark-reversed.svg"
          alt=""
          aria-hidden="true"
        />
        <span className="brand-header__wordmark">BantayLunas</span>
      </div>
    );
  }

  if (resolved === "login-mobile") {
    return (
      <div className="brand-header brand-header--login-mobile">
        <img
          className="brand-header__icon"
          src="/brand/02-icon-mark.svg"
          alt=""
          aria-hidden="true"
        />
        <div className="brand-header__text">
          <span className="brand-header__wordmark">BantayLunas</span>
          <span className="brand-header__tagline">{TAGLINE}</span>
        </div>
      </div>
    );
  }

  if (resolved === "topbar-compact") {
    return (
      <picture className="official-logo-picture">
        <source media="(min-width: 600px)" srcSet="/brand/05-compact.svg" />
        <img
          className="official-logo official-logo--responsive"
          src="/brand/02-icon.svg"
          alt="BantayLunas"
        />
      </picture>
    );
  }

  return (
    <img
      className="official-logo official-logo--primary"
      src="/brand/01-primary.svg"
      alt={`BantayLunas — ${TAGLINE}`}
    />
  );
}
