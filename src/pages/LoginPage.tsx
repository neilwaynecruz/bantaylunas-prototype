import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { BrandMark } from "../components/BrandMark";
import { DEMO_ACCOUNT } from "../constants/monitoring";
import { useAppState } from "../state/AppState";
import { LoginArtwork } from "./LoginArtwork";
import { LoginDemoAccess } from "./LoginDemoAccess";
import "./LoginPage.css";

type LoginErrors = {
  email?: string;
  password?: string;
  form?: string;
};

function validateDemoCredentials(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {};

  if (!email.trim()) errors.email = "Enter the demonstration email.";
  if (!password) errors.password = "Enter the demonstration password.";

  if (errors.email || errors.password) return errors;

  const matchesDemoAccount =
    email.trim() === DEMO_ACCOUNT.email && password === DEMO_ACCOUNT.password;

  if (!matchesDemoAccount) {
    errors.form = "Those details do not match the demonstration account.";
  }

  return errors;
}

export function LoginPage() {
  const { dispatch, notify } = useAppState();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isDemoFilled, setIsDemoFilled] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});

  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const formErrorRef = useRef<HTMLDivElement>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    const validationErrors = validateDemoCredentials(email, password);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      // Wait until React renders the error message before moving keyboard focus.
      requestAnimationFrame(() => {
        if (validationErrors.email) {
          emailInputRef.current?.focus();
        } else if (validationErrors.password) {
          passwordInputRef.current?.focus();
        } else {
          formErrorRef.current?.focus();
        }
      });
      return;
    }

    setIsSubmitting(true);

    dispatch({ type: "LOGIN" });
    notify("Welcome to the BantayLunas demonstration.");
  };

  const handleFillDemo = () => {
    setEmail(DEMO_ACCOUNT.email);
    setPassword(DEMO_ACCOUNT.password);
    setErrors({});
    setIsDemoFilled(true);
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    setIsDemoFilled(false);
    if (errors.email || errors.form) {
      setErrors((previousErrors) => ({ ...previousErrors, email: undefined, form: undefined }));
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    setIsDemoFilled(false);
    if (errors.password || errors.form) {
      setErrors((previousErrors) => ({ ...previousErrors, password: undefined, form: undefined }));
    }
  };

  return (
    <main className="bl-login">
      <section className="bl-login__brand bl-login__enter" aria-labelledby="brand-heading">
        <BrandMark variant="login-dark" />
        <LoginArtwork />
        <div className="bl-login__copy">
          <p className="bl-login__eyebrow">Designed for community care</p>
          <h1 id="brand-heading">
            Every detail matters.<span>Every life matters.</span>
          </h1>
          <p className="bl-login__lead">
            Thoughtful technology designed to support better community healthcare.
          </p>
        </div>
        <p className="bl-login__brand-foot">An academic innovation for community health centers.</p>
      </section>

      <section className="bl-login__workspace" aria-labelledby="login-heading">
        <div className="bl-login__form-wrap bl-login__enter">
          <div className="bl-login__mobile-brand">
            <BrandMark variant="login-dark" />
          </div>
          <header className="bl-login__heading">
            <p className="bl-login__eyebrow">Welcome to BantayLunas</p>
            <h2 id="login-heading">Welcome back.</h2>
            <p className="bl-login__intro">Sign in to your BantayLunas workspace.</p>
          </header>
          <form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
            <div className="bl-login__field">
              <label htmlFor="email">Email or username</label>
              <div className="bl-login__input">
                <Mail aria-hidden="true" />
                <input
                  ref={emailInputRef}
                  id="email"
                  name="username"
                  type="email"
                  value={email}
                  onChange={(event) => handleEmailChange(event.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  placeholder="Enter your email or username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>
              {errors.email && (
                <span className="bl-login__error" id="email-error" role="alert">
                  <AlertCircle aria-hidden="true" />
                  {errors.email}
                </span>
              )}
            </div>
            <div className="bl-login__field">
              <label htmlFor="password">Password</label>
              <div className="bl-login__input bl-login__input--password">
                <KeyRound aria-hidden="true" />
                <input
                  ref={passwordInputRef}
                  id="password"
                  name="password"
                  type={isPasswordVisible ? "text" : "password"}
                  value={password}
                  onChange={(event) => handlePasswordChange(event.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button
                  className="bl-login__password-toggle"
                  type="button"
                  onClick={() => setIsPasswordVisible((visible) => !visible)}
                  aria-label={isPasswordVisible ? "Hide password" : "Show password"}
                  aria-pressed={isPasswordVisible}
                  aria-controls="password"
                >
                  {isPasswordVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </button>
              </div>
              {errors.password && (
                <span className="bl-login__error" id="password-error" role="alert">
                  <AlertCircle aria-hidden="true" />
                  {errors.password}
                </span>
              )}
            </div>
            {errors.form && (
              <div
                className="bl-login__error bl-login__error--form"
                role="alert"
                ref={formErrorRef}
                id="login-form-error"
                tabIndex={-1}
              >
                <AlertCircle aria-hidden="true" />
                <span>{errors.form}</span>
              </div>
            )}
            <button className="bl-login__submit" type="submit" disabled={isSubmitting}>
              <span>{isSubmitting ? "Signing in…" : "Sign in"}</span>
              <ArrowRight aria-hidden="true" />
            </button>
          </form>

          <LoginDemoAccess isFilled={isDemoFilled} onFillCredentials={handleFillDemo} />
          <footer className="bl-login__disclaimer">
            <p>
              <strong>Academic prototype · Fictional data only</strong>
            </p>
            <p>
              No real staff identity or authorization is verified. No patient information is stored.
              Not intended for actual medical operations or determining product safety.
            </p>
          </footer>
        </div>
      </section>
    </main>
  );
}
