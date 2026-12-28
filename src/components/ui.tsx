"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, Ref } from "react";
import { useEffect } from "react";
import { X } from "lucide-react";
import { ProfileMenu } from "./profile-menu";
import { useLanguage } from "./language";

export const inputClass =
  "w-full rounded-xl border border-black/15 bg-white px-3.5 py-3 text-[15px] text-black/87 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60";

export function Field({
  label,
  hint,
  children,
}: {
  label?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      {label !== undefined && (
        <span className="mb-1.5 block text-[13px] font-medium text-black/60">{label}</span>
      )}
      {children}
      {hint !== undefined && <span className="mt-1 block text-xs text-black/45">{hint}</span>}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  const { className = "", ref, ...rest } = props;
  return <input {...rest} ref={ref} className={`${inputClass} ${className}`} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[14px] border border-black/8 bg-white ${className}`}>{children}</div>
  );
}

export function Spinner({ size = 28 }: { size?: number }) {
  return (
    <span
      className="inline-block animate-spin rounded-full border-[3px] border-primary/25 border-t-primary"
      style={{ width: size, height: size }}
      role="status"
      aria-label="Loading"
    />
  );
}

type ButtonBase = ButtonHTMLAttributes<HTMLButtonElement>;

export function FilledButton({
  children,
  loading,
  className = "",
  ...rest
}: ButtonBase & { loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`h-[52px] w-full rounded-xl bg-primary px-4 font-semibold text-white transition active:opacity-80 disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function SmallFilledButton({
  children,
  loading,
  className = "",
  ...rest
}: ButtonBase & { loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`h-10 min-w-[88px] rounded-xl bg-primary px-4 font-semibold text-white transition active:opacity-80 disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function OutlineButton({ children, className = "", ...rest }: ButtonBase) {
  return (
    <button
      {...rest}
      className={`h-10 rounded-xl border border-black/15 bg-white px-4 font-medium text-primary transition hover:bg-primary-soft disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function TextButton({ children, className = "", ...rest }: ButtonBase) {
  return (
    <button
      {...rest}
      className={`h-10 rounded-xl px-3 font-medium text-primary transition hover:bg-primary-soft disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function ChoiceChip({
  label,
  selected,
  disabled,
  onClick,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition disabled:opacity-50 ${
        selected
          ? "border-primary bg-primary text-white"
          : "border-black/15 bg-white text-black/70 hover:bg-primary-soft"
      }`}
    >
      {label}
    </button>
  );
}

export function StatBox({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-[14px] border p-4 ${
        highlight ? "border-primary bg-primary" : "border-black/8 bg-white"
      }`}
    >
      <div className={`text-[13px] ${highlight ? "text-white/70" : "text-black/54"}`}>{label}</div>
      <div
        className={`mt-1.5 text-[22px] leading-tight font-bold ${highlight ? "text-white" : "text-black/87"}`}
        title={value}
      >
        {value}
      </div>
    </div>
  );
}

export function PageHeader({ title, onSignOut, email, name, showProfile = true }: { title: string; onSignOut?: () => void; email: string; name?: string; showProfile?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-2">
      <h1 className="flex-1 truncate text-2xl font-bold text-black/87">{t(title)}</h1>
      {showProfile && <div className="md:hidden"><ProfileMenu email={email} name={name} onSignOut={onSignOut} /></div>}
    </div>
  );
}

export function IconButton({
  children,
  title,
  onClick,
  disabled,
  className = "",
}: {
  children: ReactNode;
  title?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-black/60 transition hover:bg-black/5 disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

export function Modal({
  open,
  onClose,
  children,
  labelledBy,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  labelledBy?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[18px] bg-white p-5 md:max-h-[85vh] md:max-w-md md:rounded-[14px] md:p-6">
        {children}
      </div>
    </div>
  );
}

export function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="mb-3 flex items-center gap-2">
      <h2 className="flex-1 text-lg font-bold">{t(title)}</h2>
      <IconButton title={t("Close")} onClick={onClose}>
        <X size={20} />
      </IconButton>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  confirmClassName = "",
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  confirmClassName?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Modal open={open} onClose={onCancel}>
      <h2 className="text-lg font-bold">{t(title)}</h2>
      <p className="mt-3 text-[15px] text-black/70">{t(message)}</p>
      <div className="mt-5 flex justify-end gap-2">
        <TextButton onClick={onCancel}>{t("Cancel")}</TextButton>
        <SmallFilledButton className={confirmClassName} onClick={onConfirm}>
          {t(confirmLabel)}
        </SmallFilledButton>
      </div>
    </Modal>
  );
}
