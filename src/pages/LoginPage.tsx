import { BellRing, Boxes, Eye, EyeOff, Info, LockKeyhole, Thermometer } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BrandMark } from "../components/BrandMark";
import { DEMO_ACCOUNT } from "../constants/monitoring";
import { useAppState } from "../state/AppState";

export function LoginPage() {
  const { dispatch, notify } = useAppState();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};

    if (!email.trim()) nextErrors.email = "Enter the demonstration email.";
    if (!password) nextErrors.password = "Enter the demonstration password.";

    if (!nextErrors.email && !nextErrors.password) {
      const isMatch = email === DEMO_ACCOUNT.email && password === DEMO_ACCOUNT.password;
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
  };

  return (
    <main className="login-page">
      <section className="login-story" aria-labelledby="brand-heading">
        <div className="login-story__inner">
          <BrandMark variant="login-dark" />
          <svg
            className="login-signal-motif"
            viewBox="0 0 620 220"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M8 158H116L150 158L178 92L214 186L252 124L286 158H394L430 158L458 106L492 158H612" />
            <circle cx="178" cy="92" r="5" />
            <circle cx="252" cy="124" r="5" />
            <circle cx="458" cy="106" r="5" />
          </svg>
          <div className="login-story__content">
            <p className="eyebrow eyebrow--light">Community health storage support</p>
            <h1 id="brand-heading">
              Safeguarding Medicines,
              <br />
              Protecting Communities.
            </h1>
            <p>
              A clear, connected view of storage temperature, supply levels, and important warnings
              for community health center personnel.
            </p>
          </div>
          <div className="capability-list" aria-label="System capabilities">
            <span>
              <i>
                <Thermometer />
              </i>
              <span>
                <strong>Temperature</strong>
                <small>Storage condition</small>
              </span>
            </span>
            <span>
              <i>
                <Boxes />
              </i>
              <span>
                <strong>Inventory</strong>
                <small>Supply visibility</small>
              </span>
            </span>
            <span>
              <i>
                <BellRing />
              </i>
              <span>
                <strong>Alerts</strong>
                <small>Rule-based warnings</small>
              </span>
            </span>
          </div>
          <div className="login-story__foot">
            <span>
              <i />
              Academic prototype
            </span>
            <span>Simulated information only</span>
            <span>For barangay and rural health centers</span>
          </div>
        </div>
      </section>

      <section className="login-form-section">
        <div className="login-form-wrap">
          <div className="mobile-login-brand">
            <BrandMark variant="login-mobile" />
          </div>
          <p className="eyebrow">Demonstration access</p>
          <h2>Welcome back</h2>
          <p className="login-intro">
            Sign in with the demonstration account to explore the monitoring prototype.
          </p>
          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="email">Email or username</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                placeholder={DEMO_ACCOUNT.email}
                autoComplete="username"
              />
              {errors.email && (
                <span className="field-error" id="email-error">
                  {errors.email}
                </span>
              )}
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="password-input">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  placeholder="Enter password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {errors.password && (
                <span className="field-error" id="password-error">
                  {errors.password}
                </span>
              )}
            </div>
            {errors.form && (
              <div className="form-error" role="alert">
                {errors.form}
              </div>
            )}
            <button className="button button--primary button--full" type="submit">
              <LockKeyhole /> Sign in
            </button>
            <button className="demo-fill" type="button" onClick={handleFillDemo}>
              Fill demo credentials
            </button>
          </form>
          <div className="access-notice">
            <Info />
            <p>
              <strong>Fictional demo account only</strong>
              <span>
                Use the supplied credentials. No real identity or staff authorization is verified.
              </span>
            </p>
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
