import { Check, ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { DEMO_ACCOUNT } from "../constants/monitoring";

type LoginDemoAccessProps = {
  isFilled: boolean;
  onFillCredentials: () => void;
};

export function LoginDemoAccess({ isFilled, onFillCredentials }: LoginDemoAccessProps) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="bl-login__demo">
      <button
        className="bl-login__demo-toggle"
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
      >
        Explore demo access
        <ChevronDown aria-hidden="true" />
      </button>
      <div
        className={`bl-login__demo-panel${isOpen ? " is-open" : ""}`}
        id={panelId}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="bl-login__demo-overflow">
          <div className="bl-login__demo-content">
            <p>
              Explore the prototype with a fictional account. Auto-fill the details below, then
              select Sign in.
            </p>
            <dl>
              <div>
                <dt>Email</dt>
                <dd>
                  <code>{DEMO_ACCOUNT.email}</code>
                </dd>
              </div>
              <div>
                <dt>Password</dt>
                <dd>
                  <code>{DEMO_ACCOUNT.password}</code>
                </dd>
              </div>
            </dl>
            <button className="bl-login__demo-fill" type="button" onClick={onFillCredentials}>
              {isFilled && <Check aria-hidden="true" />}
              <span>{isFilled ? "Demo credentials filled" : "Auto-fill demo credentials"}</span>
            </button>
            <span className="sr-only" role="status">
              {isFilled ? "Demo credentials filled. Select Sign in to continue." : ""}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
