import React, { useEffect, useState } from "react";
import type { MushafScript } from "../types/memorization";
import { arePrintFontsLoaded, loadPrintFonts, PRINT_SAMPLE } from "../services/printFonts";

/** Verse 1:2, spelled the way each script writes it. */
const SAMPLE_TEXT = {
  uthmani:
    "\u0671\u0644\u06e1\u062d\u064e\u0645\u06e1\u062f\u064f \u0644\u0650\u0644\u0651\u064e\u0647\u0650 \u0631\u064e\u0628\u0651\u0650 \u0671\u0644\u06e1\u0639\u064e\u0670\u0644\u064e\u0645\u0650\u064a\u0646\u064e",
  imlaei:
    "\u0627\u0644\u0652\u062d\u064e\u0645\u0652\u062f\u064f \u0644\u0650\u0644\u0651\u064e\u0647\u0650 \u0631\u064e\u0628\u0651\u0650 \u0627\u0644\u0652\u0639\u064e\u0627\u0644\u064e\u0645\u0650\u064a\u0646\u064e",
};

const PRINT_FONTS = [PRINT_SAMPLE.font];

/** Shows what the chosen Mushaf script looks like. */
export const ScriptSample: React.FC<{ script: MushafScript }> = ({ script }) => {
  const isPrint = script === "print-1441";
  const [printState, setPrintState] = useState<"loading" | "ready" | "failed">(() =>
    arePrintFontsLoaded(PRINT_FONTS) ? "ready" : "loading"
  );

  useEffect(() => {
    if (!isPrint || printState !== "loading") return;
    let isCurrent = true;
    loadPrintFonts(PRINT_FONTS).then(
      () => isCurrent && setPrintState("ready"),
      () => isCurrent && setPrintState("failed")
    );
    return () => {
      isCurrent = false;
    };
  }, [isPrint, printState]);

  if (isPrint && printState !== "ready") {
    return (
      <div className="script-sample is-message muted" role="status">
        {printState === "loading" ? (
          "Loading the sample…"
        ) : (
          <>
            <span>The sample needs internet the first time.</span>
            <button type="button" className="btn" onClick={() => setPrintState("loading")}>
              Retry
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      className={`script-sample is-${script}`}
      role="img"
      aria-label="Sample: verse 2 of Al-Fatihah"
      dir="rtl"
      lang="ar"
    >
      {isPrint ? (
        PRINT_SAMPLE.words.map((word) => (
          <span key={word} style={{ fontFamily: PRINT_SAMPLE.font }}>
            {word}
          </span>
        ))
      ) : (
        <>
          <span>{SAMPLE_TEXT[script]}</span>
          <span className="script-sample-number">٢</span>
        </>
      )}
    </div>
  );
};
