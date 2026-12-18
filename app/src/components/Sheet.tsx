import { useId, useRef, type ReactNode } from "react";
import { Icon } from "../art/Icon";
import { useModal } from "../lib/modal";

/** Bottom sheets on phones; navigation sheets read like centered seed packets on desktop. */
export function Sheet({
  title, onClose, children, className = "", footer, backLabel, menuSurface = false, focusFirst, restoreFocus,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  footer?: ReactNode;
  backLabel?: string;
  menuSurface?: boolean;
  focusFirst?: string;
  restoreFocus?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModal(panel, onClose, { initial: focusFirst, restore: restoreFocus });
  return (
    <div className="sheet-layer" role="presentation" onClick={onClose}>
      <div
        className={`sheet ${className}${menuSurface ? " menu-surface" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={panel}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet-grip" aria-hidden="true" />
        <header className={`sheet-head${backLabel ? " has-back" : ""}`}>
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-button menu-control" onClick={onClose} aria-label={backLabel ?? "閉じる"}>
            <Icon name={backLabel ? "back" : "close"} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer ? <footer className="sheet-foot">{footer}</footer> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel = "やめる",
  tone = "primary",
  preferCancel = tone === "danger",
  onConfirm,
  onCancel,
}: {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  preferCancel?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const titleId = useId(), descId = useId();
  useModal(node, onCancel, { initial: preferCancel ? ".btn-ghost" : ".dialog-apply" });
  return (
    <div className="dialog-layer" role="presentation" onClick={onCancel}>
      <div className="dialog paper" role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descId} tabIndex={-1} ref={node} onClick={(event) => event.stopPropagation()}>
        <h2 id={titleId}>{title}</h2>
        <div className="dialog-body" id={descId}>{body}</div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost menu-control" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`btn dialog-apply menu-control ${tone === "danger" ? "btn-danger" : "btn-primary"}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
