import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Props = {
  title: string;
  content: string;
};

export function InfoTip({ title, content }: Props) {
  const [open, setOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState<{
    top: number;
    left: number;
    ready: boolean;
  }>({ top: 0, left: 0, ready: false });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const trigger = triggerRef.current;
      const popover = popoverRef.current;
      const inTrigger = trigger ? trigger.contains(target) : false;
      const inPopover = popover ? popover.contains(target) : false;
      if (!inTrigger && !inPopover) {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) {
      return;
    }

    const placePopover = () => {
      const trigger = triggerRef.current;
      const popover = popoverRef.current;
      if (!trigger || !popover) {
        return;
      }

      const triggerRect = trigger.getBoundingClientRect();
      const popRect = popover.getBoundingClientRect();
      const pad = 8;
      let left = triggerRect.left - popRect.width / 2 + triggerRect.width / 2;
      let top = triggerRect.bottom + 8;

      if (left + popRect.width > window.innerWidth - pad) {
        left = window.innerWidth - popRect.width - pad;
      }
      if (left < pad) {
        left = pad;
      }

      if (top + popRect.height > window.innerHeight - pad) {
        top = triggerRect.top - popRect.height - 8;
      }
      if (top < pad) {
        top = pad;
      }

      setPopoverStyle({ top, left, ready: true });
    };

    placePopover();
    window.addEventListener("resize", placePopover);
    window.addEventListener("scroll", placePopover, true);
    return () => {
      window.removeEventListener("resize", placePopover);
      window.removeEventListener("scroll", placePopover, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setPopoverStyle({ top: 0, left: 0, ready: false });
    }
  }, [open]);

  return (
    <span className="info-tip">
      <button
        type="button"
        className={`info-trigger ${open ? "open" : ""}`}
        onClick={() => setOpen((value) => !value)}
        aria-label={`Explain ${title}`}
        aria-expanded={open}
        ref={triggerRef}
      >
        i
      </button>
      {open &&
        createPortal(
          <span
            className="info-popover info-popover-floating"
            ref={popoverRef}
            style={{
              top: `${popoverStyle.top}px`,
              left: `${popoverStyle.left}px`,
              visibility: popoverStyle.ready ? "visible" : "hidden"
            }}
          >
            <strong>{title}</strong>
            <span>{content}</span>
          </span>,
          document.body
        )}
    </span>
  );
}
