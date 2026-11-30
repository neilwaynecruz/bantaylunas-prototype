import {
  AlertCircle,
  ArrowRight,
  BellRing,
  Boxes,
  Check,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
  Thermometer,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { BrandMark } from "../components/BrandMark";
import { DEMO_ACCOUNT } from "../constants/monitoring";
import { useAppState } from "../state/AppState";

export function LoginPage() {
  const { dispatch, notify } = useAppState();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [demoFilled, setDemoFilled] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};

    if (!email.trim()) nextErrors.email = "Enter the demonstration email.";
    if (!password) nextErrors.password = "Enter the demonstration password.";

    if (!nextErrors.email && !nextErrors.password) {
      const isMatch = email.trim() === DEMO_ACCOUNT.email && password === DEMO_ACCOUNT.password;
      if (!isMatch) {
        nextErrors.form = "Those details do not match the demonstration account.";
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    dispatch({ type: "LOGIN" });
    notify("Welcome to the BantayLunas demonstration.");
  };

  const handleFillDemo = () => {
    setEmail(DEMO_ACCOUNT.email);
    setPassword(DEMO_ACCOUNT.password);
    setErrors({});
    setDemoFilled(true);
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    setDemoFilled(false);
    if (errors.email || errors.form) {
      setErrors((prev) => ({ ...prev, email: undefined, form: undefined }));
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    setDemoFilled(false);
    if (errors.password || errors.form) {
      setErrors((prev) => ({ ...prev, password: undefined, form: undefined }));
    }
  };

  return (
    <main className="login-page">
      <section className="login-story" aria-labelledby="brand-heading">
        <div className="login-story__ambient" aria-hidden="true" />
        <div className="login-story__grid" aria-hidden="true" />

        <div className="login-story__inner">
          <header className="login-story__top login-reveal">
            <BrandMark variant="login-dark" />
            <span className="login-version-pill">
              <span className="login-version-pill__dot" aria-hidden="true" />
              Prototype v1.4
            </span>
          </header>

          <div className="login-story__content login-reveal login-reveal--delay-1">
            <p className="login-kicker">
              <span className="login-kicker__line" aria-hidden="true" />
              Community health cold-chain support
            </p>
            <h1 id="brand-heading">
              Safeguarding Medicines,
              <span className="login-story__accent">Protecting Communities.</span>
            </h1>
            <p className="login-story__lead">
              A clear, connected view of vaccine refrigerator temperatures, essential supply levels,
              and rule-based warnings for barangay and rural health centers.
            </p>
          </div>

          <figure
            className="login-telemetry-card login-reveal login-reveal--delay-2"
            aria-label="Illustrative cold-chain monitoring preview"
          >
            <div className="login-telemetry-card__head">
              <div>
                <span className="login-telemetry-card__unit">Storage Unit 01</span>
                <strong>Main Vaccine Refrigerator</strong>
              </div>
              <span className="login-telemetry-pill">
                <span className="login-telemetry-pill__dot" aria-hidden="true" />
                Within 2°C–8°C
              </span>
            </div>

            <div className="login-telemetry-card__body">
              <div className="login-telemetry-metric">
                <span className="login-telemetry-metric__value">4.8°C</span>
                <span className="login-telemetry-metric__sub">Latest simulated reading</span>
              </div>
              <div className="login-telemetry-spark" aria-hidden="true">
                <svg viewBox="0 0 260 66" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="loginSparkArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#d6edc8" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#d6edc8" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {/* Safe 2°C–8°C reference corridor */}
                  <rect
                    x="0"
                    y="12"
                    width="260"
                    height="42"
                    rx="4"
                    fill="rgba(214, 237, 200, 0.06)"
                  />
                  <line
                    x1="0"
                    y1="12"
                    x2="260"
                    y2="12"
                    stroke="rgba(214, 237, 200, 0.24)"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  <line
                    x1="0"
                    y1="54"
                    x2="260"
                    y2="54"
                    stroke="rgba(214, 237, 200, 0.24)"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  <path
                    d="M4 37 C24 35, 38 30, 58 32 C78 34, 92 26, 112 28 C132 30, 148 39, 168 35 C188 31, 204 25, 224 29 C236 31, 244 33, 252 32 L252 62 L4 62 Z"
                    fill="url(#loginSparkArea)"
                  />
                  <path
                    d="M4 37 C24 35, 38 30, 58 32 C78 34, 92 26, 112 28 C132 30, 148 39, 168 35 C188 31, 204 25, 224 29 C236 31, 244 33, 252 32"
                    fill="none"
                    stroke="#d6edc8"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <circle cx="252" cy="32" r="6.5" fill="rgba(214, 237, 200, 0.24)" />
                  <circle cx="252" cy="32" r="3.4" fill="#d6edc8" />
                </svg>
                <div className="login-telemetry-spark__bounds">
                  <span>8°C max</span>
                  <span>2°C min</span>
                </div>
              </div>
            </div>

            <div className="login-telemetry-card__stats">
              <div>
                <strong>14 items</strong>
                <span>Tracked supplies</span>
              </div>
              <div>
                <strong>7 days</strong>
                <span>Sensor history</span>
              </div>
              <div>
                <strong>Real-time</strong>
                <span>Threshold alerts</span>
              </div>
            </div>
          </figure>

          <div
            className="capability-list login-reveal login-reveal--delay-3"
            aria-label="System capabilities"
          >
            <div className="capability-item">
              <span className="capability-item__icon" aria-hidden="true">
                <Thermometer />
              </span>
              <div className="capability-item__text">
                <strong>Temperature</strong>
                <small>2°C–8°C trend logs</small>
              </div>
            </div>
            <div className="capability-item">
              <span className="capability-item__icon" aria-hidden="true">
                <Boxes />
              </span>
              <div className="capability-item__text">
                <strong>Inventory</strong>
                <small>Stock &amp; batch visibility</small>
              </div>
            </div>
            <div className="capability-item">
              <span className="capability-item__icon" aria-hidden="true">
                <BellRing />
              </span>
              <div className="capability-item__text">
                <strong>Alerts</strong>
                <small>Rule-based warnings</small>
              </div>
            </div>
          </div>

          <footer className="login-story__foot login-reveal login-reveal--delay-4">
            <span>
              <i aria-hidden="true" />
              Academic prototype
            </span>
            <span>Simulated data only</span>
            <span>Barangay &amp; rural health centers</span>
          </footer>
        </div>
      </section>

      <section className="login-form-section" aria-label="Sign in workspace">
        <div className="login-mobile-hero">
          <div className="login-mobile-hero__inner">
            <BrandMark variant="sidebar" />
            <span className="login-telemetry-pill">
              <span className="login-telemetry-pill__dot" aria-hidden="true" />
              4.8°C · Demo v1.4
            </span>
          </div>
        </div>

        <div className="login-form-wrap login-reveal login-reveal--delay-1">
          <div className="login-card">
            <div className="login-card__header">
              <span className="login-access-badge">
                <ShieldCheck aria-hidden="true" />
                Demonstration access
              </span>
              <h2>Welcome back</h2>
              <p className="login-intro">
                Sign in with the demonstration account to explore the storage monitoring workspace.
              </p>
            </div>

            <form className="login-form" onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="email">Email or username</label>
                <div className="login-input-shell">
                  <Mail className="login-input-shell__icon" aria-hidden="true" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => handleEmailChange(event.target.value)}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "email-error" : undefined}
                    placeholder={DEMO_ACCOUNT.email}
                    autoComplete="username"
                  />
                </div>
                {errors.email && (
                  <span className="field-error login-field-error" id="email-error" role="alert">
                    <AlertCircle aria-hidden="true" />
                    {errors.email}
                  </span>
                )}
              </div>

              <div className="field">
                <label htmlFor="password">Password</label>
                <div className="login-input-shell login-input-shell--password">
                  <KeyRound className="login-input-shell__icon" aria-hidden="true" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => handlePasswordChange(event.target.value)}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? "password-error" : undefined}
                    placeholder="Enter password"
                    autoComplete="current-password"
                  />
                  <button
                    className="login-password-toggle"
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </button>
                </div>
                {errors.password && (
                  <span className="field-error login-field-error" id="password-error" role="alert">
                    <AlertCircle aria-hidden="true" />
                    {errors.password}
                  </span>
                )}
              </div>

              {errors.form && (
                <div className="form-error login-form-error" role="alert">
                  <AlertCircle aria-hidden="true" />
                  <span>{errors.form}</span>
                </div>
              )}

              <button
                className="button button--primary button--full login-submit-btn"
                type="submit"
              >
                <span>Sign in to dashboard</span>
                <ArrowRight className="login-submit-btn__arrow" aria-hidden="true" />
              </button>
            </form>

            <div className="login-demo-panel" aria-label="Demonstration account credentials">
              <div className="login-demo-panel__top">
                <div className="login-demo-panel__title">
                  <Info aria-hidden="true" />
                  <strong>Fictional demo account</strong>
                </div>
                <button
                  className={`login-demo-fill-btn${demoFilled ? " is-filled" : ""}`}
                  type="button"
                  onClick={handleFillDemo}
                >
                  {demoFilled ? (
                    <>
                      <Check aria-hidden="true" />
                      <span>Filled</span>
                    </>
                  ) : (
                    <>
                      <Sparkles aria-hidden="true" />
                      <span>Auto-fill</span>
                    </>
                  )}
                </button>
              </div>
              <dl className="login-demo-creds">
                <div>
                  <dt>Email</dt>
                  <dd>{DEMO_ACCOUNT.email}</dd>
                </div>
                <div>
                  <dt>Password</dt>
                  <dd>{DEMO_ACCOUNT.password}</dd>
                </div>
              </dl>
              <p className="login-demo-panel__note">
                For prototype demonstration only — no real identity or staff authorization is
                verified.
              </p>
            </div>
          </div>

          <p className="login-disclaimer">
            BantayLunas demonstrates storage-temperature and stock awareness with fictional data. It
            stores no patient information, does not determine product safety, and remains subject to
            established healthcare procedures.
          </p>
        </div>
      </section>
    </main>
  );
}
