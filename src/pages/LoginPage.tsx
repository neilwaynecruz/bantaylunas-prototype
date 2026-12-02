import { AlertCircle, ArrowRight, Check, Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BrandMark } from "../components/BrandMark";
import { APP_VERSION, DEMO_ACCOUNT } from "../constants/monitoring";
import { useAppState } from "../state/AppState";

export function LoginPage() {
  const { data, dispatch, notify } = useAppState();
  const latestReading = data.temperatures[data.temperatures.length - 1];
  const previewTemp = latestReading ? `${latestReading.temperature.toFixed(1)}°C` : "5.2°C";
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

        <div className="login-story__inner">
          <header className="login-story__top login-reveal">
            <BrandMark variant="login-dark" />
            <span className="login-version-tag">{APP_VERSION.toLowerCase()} · Prototype</span>
          </header>

          <div className="login-story__main">
            <div className="login-story__content login-reveal login-reveal--delay-1">
              <p className="login-kicker">Community health storage monitoring</p>
              <h1 id="brand-heading">
                Safeguarding Medicines,
                <span className="login-story__accent">Protecting Communities.</span>
              </h1>
              <p className="login-story__lead">
                Quiet clarity for vaccine refrigerator temperatures, essential stock levels, and
                timely storage alerts in community health centers.
              </p>
            </div>

            <figure
              className="login-signal-strip login-reveal login-reveal--delay-2"
              aria-label="Illustrative cold-chain temperature preview"
            >
              <div className="login-signal-strip__metric">
                <span className="login-signal-strip__value">{previewTemp}</span>
                <span className="login-signal-strip__meta">
                  <i aria-hidden="true" />
                  Storage Unit 01 · 2°C–8°C
                </span>
              </div>
              <svg
                className="login-signal-strip__svg"
                viewBox="0 0 220 44"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="loginMinArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#d6edc8" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#d6edc8" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <line
                  x1="0"
                  y1="8"
                  x2="220"
                  y2="8"
                  stroke="rgba(214, 237, 200, 0.18)"
                  strokeDasharray="2 4"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1="36"
                  x2="220"
                  y2="36"
                  stroke="rgba(214, 237, 200, 0.18)"
                  strokeDasharray="2 4"
                  strokeWidth="1"
                />
                <path
                  d="M2 25 C22 23, 38 19, 58 21 C78 23, 94 16, 114 18 C134 20, 152 27, 172 22 C188 18, 200 20, 212 19 L212 42 L2 42 Z"
                  fill="url(#loginMinArea)"
                />
                <path
                  d="M2 25 C22 23, 38 19, 58 21 C78 23, 94 16, 114 18 C134 20, 152 27, 172 22 C188 18, 200 20, 212 19"
                  fill="none"
                  stroke="#d6edc8"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle cx="212" cy="19" r="3" fill="#d6edc8" />
              </svg>
            </figure>

            <ul
              className="login-pillars login-reveal login-reveal--delay-3"
              aria-label="Core modules"
            >
              <li>
                <strong>Temperature</strong>
                <span>Continuous 2°C–8°C logs</span>
              </li>
              <li>
                <strong>Inventory</strong>
                <span>Stock &amp; batch visibility</span>
              </li>
              <li>
                <strong>Alerts</strong>
                <span>Rule-based warnings</span>
              </li>
            </ul>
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
            <span className="login-version-tag">{APP_VERSION.toLowerCase()}</span>
          </div>
        </div>

        <div className="login-form-wrap login-reveal login-reveal--delay-1">
          <div className="login-card">
            <header className="login-card__header">
              <p className="login-card__eyebrow">Demonstration access</p>
              <h2>Welcome back</h2>
              <p className="login-intro">Sign in to open the monitoring prototype.</p>
            </header>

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
                <span>Sign in</span>
                <ArrowRight className="login-submit-btn__arrow" aria-hidden="true" />
              </button>
            </form>

            <div className="login-demo-strip" aria-label="Demonstration account credentials">
              <div className="login-demo-strip__row">
                <div className="login-demo-strip__info">
                  <span className="login-demo-strip__label">Fictional demo account</span>
                  <span className="login-demo-strip__creds">
                    <code>{DEMO_ACCOUNT.email}</code>
                    <span className="login-demo-strip__sep" aria-hidden="true">
                      /
                    </span>
                    <code>{DEMO_ACCOUNT.password}</code>
                  </span>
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
                    <span>Auto-fill</span>
                  )}
                </button>
              </div>
              <p className="login-demo-strip__note">
                No real identity or staff authorization is verified.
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
