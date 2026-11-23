import { env } from "../../config/env.js";
import { AppError, errors } from "../../lib/errors.js";

export interface ExtractedInvoiceItem {
  medicineName: string;
  genericFormula?: string;
  categorySuggestion?: string;
  batchNumber: string;
  mfgDate?: string;
  expiryDate: string;
  quantity: number;
  unitPrice: number;
  mrp: number;
  confidence: number;
}

export interface ExtractedInvoice {
  supplierName?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  totalAmount?: number;
  items: ExtractedInvoiceItem[];
}

export interface ExtractionInput {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}

export interface ExtractionResult {
  provider: string;
  model: string | null;
  data: ExtractedInvoice | null;
  raw: string | null;
  warning?: string;
}

const SYSTEM_PROMPT = `You extract structured data from pharmacy supplier invoices.
Return ONLY a JSON object with this shape:
{
  "supplierName": string,
  "invoiceNumber": string,
  "invoiceDate": "YYYY-MM-DD",
  "totalAmount": number,
  "items": [
    {
      "medicineName": string,
      "genericFormula": string,
      "categorySuggestion": string,
      "batchNumber": string,
      "mfgDate": "YYYY-MM-DD",
      "expiryDate": "YYYY-MM-DD",
      "quantity": integer,
      "unitPrice": number,
      "mrp": number,
      "confidence": number between 0 and 1
    }
  ]
}
Use trade price for unitPrice. Never invent a batch number or expiry date; use an empty string if unreadable.
Do not include commentary outside the JSON.`;

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced?.[1]) return fenced[1].trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(stripJsonFences(text));
  } catch {
    throw new AppError("AI_PROVIDER_ERROR", "The AI provider returned a non-JSON response");
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new AppError("AI_PROVIDER_ERROR", "The AI provider timed out")),
          ms,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callOpenAi(input: ExtractionInput): Promise<ExtractionResult> {
  if (!env.AI_API_KEY) {
    throw new AppError("AI_PROVIDER_ERROR", "AI_API_KEY is not configured");
  }
  if (input.mimeType === "application/pdf") {
    throw new AppError(
      "AI_PROVIDER_ERROR",
      "The configured OpenAI provider only supports image invoices. Use Gemini for PDFs or upload an image.",
    );
  }
  const model = env.AI_MODEL || "gpt-4o-mini";
  const dataUrl = `data:${input.mimeType};base64,${input.buffer.toString("base64")}`;
  const response = await withTimeout(
    fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.AI_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: "Extract this supplier invoice." },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    }),
    env.AI_TIMEOUT_MS,
  );
  if (!response.ok) {
    const body = await response.text();
    throw new AppError("AI_PROVIDER_ERROR", `AI provider rejected the request (${response.status})`, {
      detail: body.slice(0, 500),
    });
  }
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = payload.choices?.[0]?.message?.content ?? "";
  return { provider: "openai", model, data: parseJson(text) as ExtractedInvoice, raw: text };
}

async function callGemini(input: ExtractionInput): Promise<ExtractionResult> {
  if (!env.AI_API_KEY) {
    throw new AppError("AI_PROVIDER_ERROR", "AI_API_KEY is not configured");
  }
  const model = env.AI_MODEL || "gemini-2.0-flash";
  const response = await withTimeout(
    fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.AI_API_KEY)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          generationConfig: { temperature: 0, responseMimeType: "application/json" },
          contents: [
            {
              role: "user",
              parts: [
                { text: "Extract this supplier invoice." },
                {
                  inline_data: {
                    mime_type: input.mimeType,
                    data: input.buffer.toString("base64"),
                  },
                },
              ],
            },
          ],
        }),
      },
    ),
    env.AI_TIMEOUT_MS,
  );
  if (!response.ok) {
    const body = await response.text();
    throw new AppError("AI_PROVIDER_ERROR", `AI provider rejected the request (${response.status})`, {
      detail: body.slice(0, 500),
    });
  }
  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text =
    payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  return { provider: "gemini", model, data: parseJson(text) as ExtractedInvoice, raw: text };
}

/**
 * Provider abstraction. With AI_PROVIDER=none the invoice is accepted but no
 * extraction is attempted; the pharmacist must key the lines manually. Stock is
 * never posted from this function.
 */
export async function extractInvoice(input: ExtractionInput): Promise<ExtractionResult> {
  if (env.AI_PROVIDER === "none") {
    return {
      provider: "none",
      model: null,
      data: null,
      raw: null,
      warning:
        "AI extraction is not configured. Enter the invoice lines manually and verify before posting.",
    };
  }
  try {
    if (env.AI_PROVIDER === "openai") return await callOpenAi(input);
    return await callGemini(input);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw errors.internal("The AI provider could not be reached");
  }
}
