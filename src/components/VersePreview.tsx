import React, { useEffect, useRef, useState } from "react";
import type { ArabicScriptMode } from "../types/memorization";
import { fetchArabicVerse, getCachedArabicVerse } from "../services/quranArabicApi";

interface VersePreviewProps {
  verseKey: string;
  script: ArabicScriptMode;
  maxWords?: number;
}

/** Opening words only, never more than half the verse, so it prompts recall without giving it away. */
function getOpeningWords(text: string, maxWords: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  const count = Math.min(maxWords, Math.ceil(words.length / 2));
  return count < words.length ? `${words.slice(0, count).join(" ")} …` : text;
}

/** Loads its verse once scrolled near the screen. Give it a `key` per verse and script. */
export const VersePreview: React.FC<VersePreviewProps> = ({ verseKey, script, maxWords = 5 }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [text, setText] = useState<string | null>(() => getCachedArabicVerse(verseKey, script));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (text || !el) return;
    let active = true;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        fetchArabicVerse(verseKey, { script }).then(
          (loaded) => active && setText(loaded),
          () => active && setFailed(true)
        );
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [text, verseKey, script]);

  if (failed) {
    return <div className="verse-preview is-unavailable">Arabic preview needs internet the first time</div>;
  }

  return (
    <div
      ref={ref}
      className={`verse-preview ${text ? "" : "is-loading"}`}
      lang="ar"
      dir="rtl"
    >
      {text ? getOpeningWords(text, maxWords) : null}
    </div>
  );
};
