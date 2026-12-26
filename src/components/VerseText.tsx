import React, { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { getWordText } from "../domain/mushafLineLayout";
import { useMushafPage } from "../hooks/useMushafPage";
import { useMushafScript } from "../hooks/useMushafScript";

interface VerseTextProps {
  verseKey: string;
  /** The Mushaf page the verse is on. */
  pageNumber: number;
  /** Shows only the opening words, as a prompt that doesn't give the verse away. */
  openingWords?: number;
  /** For long lists: loads once scrolled near the screen, and leaves out the Retry button. */
  isInList?: boolean;
}

/** One verse, drawn from its Mushaf page in the same words and lettering. */
export const VerseText: React.FC<VerseTextProps> = ({
  verseKey,
  pageNumber,
  openingWords,
  isInList = false,
}) => {
  const script = useMushafScript();
  const ref = useRef<HTMLDivElement | null>(null);
  const [isNear, setIsNear] = useState(!isInList);
  const { rows, showsPrint, isLoading, retry } = useMushafPage(isNear ? pageNumber : null);

  useEffect(() => {
    const el = ref.current;
    if (isNear || !el) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && setIsNear(true),
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isNear]);

  if (isLoading) return <div ref={ref} className="verse-text is-loading" aria-busy="true" />;

  const words = (rows ?? [])
    .flatMap((row) => (row.type === "words" ? row.words : []))
    .filter(
      (word) =>
        word.verseKey === verseKey &&
        word.charTypeName !== "end" &&
        (showsPrint || getWordText(word, script))
    );

  if (words.length === 0) {
    return (
      <div className="verse-text is-unavailable">
        <span>This verse needs internet the first time.</span>
        {!isInList && (
          <button type="button" className="btn" onClick={retry}>
            <RefreshCw size={14} aria-hidden="true" />
            <span>Retry</span>
          </button>
        )}
      </div>
    );
  }

  const count = openingWords
    ? Math.min(openingWords, Math.ceil(words.length / 2))
    : words.length;
  const shown = words.slice(0, count);
  const ending = count < words.length ? "…" : "";

  return (
    <div
      className={`verse-text ${showsPrint ? "is-print" : script === "imlaei" ? "is-imlaei" : ""}`}
      lang="ar"
      dir="rtl"
    >
      {showsPrint ? (
        // Each word needs its own element: see PRINT_BISMILLAH
        <>
          {shown.map((word) => (
            <span key={word.id} style={{ fontFamily: word.glyph?.font }}>
              {word.glyph?.char}
            </span>
          ))}
          {ending}
        </>
      ) : (
        `${shown.map((word) => getWordText(word, script)).join(" ")} ${ending}`
      )}
    </div>
  );
};
