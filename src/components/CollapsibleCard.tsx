import React, { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

interface CollapsibleCardProps {
  title: string;
  /** Remembers on this device whether the card was left open. */
  storageKey: string;
  defaultOpen: boolean;
  children: React.ReactNode;
}

function readOpen(storageKey: string, defaultOpen: boolean): boolean {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === null ? defaultOpen : saved === "open";
  } catch {
    return defaultOpen;
  }
}

export const CollapsibleCard: React.FC<CollapsibleCardProps> = ({
  title,
  storageKey,
  defaultOpen,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(() => readOpen(storageKey, defaultOpen));
  // Kept once opened, so closing the card doesn't lose a half-typed note
  const [hasOpened, setHasOpened] = useState(isOpen);
  const bodyId = useId();

  const toggle = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) setHasOpened(true);
    try {
      localStorage.setItem(storageKey, next ? "open" : "closed");
    } catch {
      // The card simply goes back to its default next time
    }
  };

  return (
    <section className="card">
      <h2 className="progress-heading">
        <button
          type="button"
          className="collapse-toggle"
          aria-expanded={isOpen}
          aria-controls={bodyId}
          onClick={toggle}
        >
          <span>{title}</span>
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </h2>
      <div id={bodyId} hidden={!isOpen}>
        {hasOpened && children}
      </div>
    </section>
  );
};
