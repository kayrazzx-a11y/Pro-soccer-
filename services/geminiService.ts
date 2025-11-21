import { GoogleGenAI } from "@google/genai";
import { Team } from "../types";

// Initialize Gemini
// FIX: Updated to use API_KEY from environment variables directly as per guidelines.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const MODEL_NAME = 'gemini-2.5-flash';

export const generateCommentary = async (event: string, homeScore: number, awayScore: number): Promise<string> => {
  try {
    const prompt = `
      Sen heyecanlı bir Türk futbol spikerisin. Şu anki maç durumu: Ev Sahibi ${homeScore} - Deplasman ${awayScore}.
      Olay: ${event}.
      
      Bana tek cümlelik, çok heyecanlı, FIFA oyunlarındaki spikerler gibi bir tepki ver.
      Cümle kısa ve vurucu olsun. Sadece cümleyi yaz.
    `;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
    });

    return response.text?.trim() || "Maç tüm hızıyla devam ediyor!";
  } catch (error) {
    console.error("Gemini commentary error:", error);
    return "Müthiş bir maç oluyor!";
  }
};

export const generateTacticalAdvice = async (homeScore: number, awayScore: number): Promise<string> => {
  try {
    const prompt = `
      Sen uzman bir teknik direktörsün. Devre arası veya maç sonu.
      Skor: Ev Sahibi ${homeScore} - Deplasman ${awayScore}.
      
      Kaybeden veya berabere kalan takım için 2 cümlelik Türkçe taktiksel tavsiye ver.
    `;
     const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
    });
    return response.text?.trim() || "Daha fazla pas yapmalıyız.";
  } catch (error) {
    return "Konsantrasyonu kaybetmeyin.";
  }
}