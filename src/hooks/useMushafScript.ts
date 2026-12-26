import { createContext, useContext } from "react";
import type { MushafScript } from "../types/memorization";

/** The script chosen in Settings. Everything that shows Quran text follows it. */
export const MushafScriptContext = createContext<MushafScript>("uthmani");

export const useMushafScript = () => useContext(MushafScriptContext);
