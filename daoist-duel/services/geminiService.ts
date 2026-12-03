
import { GoogleGenAI } from "@google/genai";
import { Skill } from "../types";

// Initialize carefully. If env var is missing, we stay in offline mode.
const apiKey = process.env.API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey) {
  try {
    ai = new GoogleGenAI({ apiKey });
  } catch (e) {
    console.warn("Gemini Client Init Failed:", e);
  }
}

// Circuit breaker state: defaults to true if no key, becomes true if quota hit
let isOfflineMode = !apiKey;

const FALLBACK_MESSAGES = [
  "CHAKRA FLOW STABILIZED.",
  "SPIRITUAL PRESSURE RISING.",
  "JUTSU SEQUENCE VERIFIED.",
  "TARGET LOCK: ABSOLUTE.",
  "ELEMENTAL DISCHARGE COMPLETE.",
  "MANUAL OVERRIDE ENGAGED.",
  "VISUAL DISTORTION DETECTED.",
  "POWER LEVEL: UNKNOWN.",
  "REALITY ANCHOR SEVERED.",
  "INTERNAL COOLING ACTIVE.",
  "SYNAPTIC LINK ESTABLISHED.",
  "LIMITERS RELEASED."
];

export const generateCombatReport = async (skill: Skill, intensity: number): Promise<string> => {
  // 1. If we are offline or have errored out previously, use fallback immediately
  // This prevents the app from constantly trying a dead API and showing errors
  if (isOfflineMode || !ai) {
    return getFallbackLog(skill);
  }

  try {
    // 2. Attempt API Call
    const prompt = `
      Role: Anime Battle System AI.
      Event: User cast "${skill.name}" with ${intensity.toFixed(0)}% chakra efficiency.
      Task: Generate a 1-line, high-tech, aggressive status report (max 6 words).
      Format: Uppercase. No Markdown.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const text = response.text;
    if (!text) throw new Error("Empty response");
    
    return text.trim();

  } catch (error: any) {
    // 3. Handle Errors Gracefully
    const errStr = error.toString();
    
    // If quota exceeded, permanently switch to offline mode for this session
    if (errStr.includes('quota') || errStr.includes('429') || errStr.includes('403')) {
      console.warn("Gemini Quota Exceeded. Switching to Offline Simulation Mode.");
      isOfflineMode = true;
    } else {
      // For other temporary network glitches, just warn and use fallback once
      console.warn("Gemini API Request Failed (using fallback):", error);
    }

    return getFallbackLog(skill);
  }
};

const getFallbackLog = (skill: Skill): string => {
  const msg = FALLBACK_MESSAGES[Math.floor(Math.random() * FALLBACK_MESSAGES.length)];
  // We add a slight indicator that it's a local system message
  return `[SYS] ${msg}`;
};
