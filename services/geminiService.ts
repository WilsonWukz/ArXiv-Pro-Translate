import { GoogleGenAI } from "@google/genai";
import { SYSTEM_INSTRUCTION, PDF_SYSTEM_INSTRUCTION } from "../constants";

let client: GoogleGenAI | null = null;

const getClient = (): GoogleGenAI => {
  if (!client) {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      throw new Error("API_KEY is missing from environment variables");
    }
    client = new GoogleGenAI({ apiKey });
  }
  return client;
};

export const streamTranslation = async (
  text: string,
  onChunk: (text: string) => void
): Promise<void> => {
  const ai = getClient();
  
  try {
    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-2.5-flash',
      contents: [{ parts: [{ text }] }],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.3,
      },
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        onChunk(chunk.text);
      }
    }
  } catch (error) {
    console.error("Translation error:", error);
    throw error;
  }
};

export const streamPdfTranslation = async (
  base64Data: string,
  mimeType: string,
  onChunk: (text: string) => void
): Promise<void> => {
  const ai = getClient();
  
  try {
    const responseStream = await ai.models.generateContentStream({
      model: 'gemini-2.5-flash',
      contents: [
        {
          parts: [
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data
              }
            },
            {
              text: "Translate this full academic paper to Simplified Chinese in Markdown format."
            }
          ]
        }
      ],
      config: {
        systemInstruction: PDF_SYSTEM_INSTRUCTION,
        temperature: 0.3,
      },
    });

    for await (const chunk of responseStream) {
      if (chunk.text) {
        onChunk(chunk.text);
      }
    }
  } catch (error) {
    console.error("PDF Translation error:", error);
    throw error;
  }
};