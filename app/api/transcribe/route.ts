import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

// 25 MB – Whisper API hard limit
const MAX_FILE_SIZE = 25 * 1024 * 1024;

const SUPPORTED_TYPES = new Set([
  "audio/m4a",
  "audio/x-m4a",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/webm",
  "audio/ogg",
  "video/mp4", // some iPhones tag m4a as mp4
]);

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not configured on the server." },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const file = formData.get("audio");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No audio file provided." }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: `File too large. Maximum size is 25 MB (got ${(file.size / 1024 / 1024).toFixed(1)} MB).` },
      { status: 413 }
    );
  }

  const mimeType = file.type.toLowerCase();
  if (!SUPPORTED_TYPES.has(mimeType) && !mimeType.startsWith("audio/")) {
    return NextResponse.json(
      { error: `Unsupported file type: ${file.type}. Supported: m4a, mp3, mp4, wav, webm, ogg.` },
      { status: 415 }
    );
  }

  const language = (formData.get("language") as string | null) || undefined;
  const prompt = (formData.get("prompt") as string | null) || undefined;

  const openai = new OpenAI({ apiKey });

  try {
    const transcription = await openai.audio.transcriptions.create({
      file,
      model: "whisper-1",
      language,
      prompt,
      response_format: "verbose_json",
      timestamp_granularities: ["segment"],
    });

    return NextResponse.json({
      text: transcription.text,
      language: transcription.language,
      duration: transcription.duration,
      segments: transcription.segments ?? [],
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Whisper transcription failed.";
    const status =
      (err as { status?: number })?.status ?? 502;
    return NextResponse.json({ error: message }, { status });
  }
}

// Next.js App Router routes use streaming by default — no bodyParser config needed
export const maxDuration = 60; // allow up to 60s for large files
