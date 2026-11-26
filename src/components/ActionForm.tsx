"use client";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type State = { error?: string; ok?: string } | null;

export function ActionForm({
  action,
  children,
  className,
  resetOnOk = false,
}: {
  action: (prev: State, fd: FormData) => Promise<State>;
  children: ReactNode;
  className?: string;
  resetOnOk?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnOk && state?.ok) ref.current?.reset();
    if (state?.error) ref.current?.querySelector("[data-msg]")?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [state, resetOnOk]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {state?.error && (
        <div data-msg className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          ⚠️ {state.error}
        </div>
      )}
      {state?.ok && (
        <div data-msg className="mb-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm font-medium text-green-700">
          ✅ {state.ok}
        </div>
      )}
      {children}
    </form>
  );
}

export function SubmitButton({
  label,
  pendingLabel,
  className = "btn-primary",
  confirm,
}: {
  label: ReactNode;
  pendingLabel: string;
  className?: string;
  confirm?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={className}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
