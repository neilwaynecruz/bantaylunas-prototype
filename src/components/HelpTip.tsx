import { HelpCircle } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export function HelpTip({ label, title, body }: { label: string; title: string; body: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const popId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  return (
    <span className="help-tip" ref={wrapRef}>
      <button
        type="button"
        className="help-tip__trigger"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
      >
        <HelpCircle />
      </button>
      {open && (
        <span id={popId} role="note" className="help-tip__popover">
          <strong>{title}</strong>
          <span>{body}</span>
        </span>
      )}
    </span>
  );
}
