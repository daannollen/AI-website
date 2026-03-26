"use client";

import { useState, useRef, useCallback, DragEvent, ChangeEvent } from "react";

interface Segment {
  id: number;
  start: number;
  end: number;
  text: string;
}

interface TranscriptionResult {
  text: string;
  language?: string;
  duration?: number;
  segments: Segment[];
}

type ViewMode = "full" | "segments";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatDuration(seconds?: number): string {
  if (!seconds) return "";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export default function Home() {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState("");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TranscriptionResult | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("full");
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const acceptFile = useCallback((f: File) => {
    setFile(f);
    setError("");
    setResult(null);
  }, []);

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => setIsDragging(false);

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) acceptFile(dropped);
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) acceptFile(selected);
  };

  const transcribe = async () => {
    if (!file) return;
    setLoading(true);
    setError("");
    setResult(null);

    const body = new FormData();
    body.append("audio", file);
    if (language) body.append("language", language);
    if (prompt) body.append("prompt", prompt);

    try {
      const res = await fetch("/api/transcribe", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Transcription failed.");
      } else {
        setResult(data as TranscriptionResult);
      }
    } catch {
      setError("Network error – could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  const copyText = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadText = () => {
    if (!result) return;
    const blob = new Blob([result.text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file ? file.name.replace(/\.[^.]+$/, ".txt") : "transcription.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const fileSizeMB = file ? (file.size / 1024 / 1024).toFixed(1) : null;

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center py-12 px-4">
      {/* Header */}
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold text-white tracking-tight mb-2">
          Dictaphone Transcriber
        </h1>
        <p className="text-slate-400 text-lg">
          Upload iPhone Voice Memos or any audio — transcribed instantly by Whisper
        </p>
      </div>

      <div className="w-full max-w-2xl space-y-6">
        {/* Drop Zone */}
        <div
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`
            relative rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer
            transition-all duration-200
            ${isDragging
              ? "border-blue-400 bg-blue-950/40 scale-[1.01]"
              : file
              ? "border-green-500 bg-green-950/20"
              : "border-slate-600 bg-slate-800/50 hover:border-slate-400 hover:bg-slate-800"
            }
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.m4a,.mp3,.wav,.webm,.ogg,.mp4"
            className="hidden"
            onChange={onFileChange}
          />

          {file ? (
            <div className="space-y-1">
              <div className="text-4xl">🎙️</div>
              <p className="text-white font-medium text-lg">{file.name}</p>
              <p className="text-slate-400 text-sm">{fileSizeMB} MB</p>
              <p className="text-slate-500 text-xs mt-2">Click or drop to replace</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-5xl">📁</div>
              <p className="text-white font-medium text-xl">
                Drop your audio file here
              </p>
              <p className="text-slate-400">
                or click to browse — m4a, mp3, wav, webm, ogg
              </p>
              <p className="text-slate-500 text-sm">Max 25 MB (Whisper API limit)</p>
            </div>
          )}
        </div>

        {/* Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-300 text-sm font-medium mb-1">
              Language <span className="text-slate-500">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. en, nl, fr, de, es"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
            <p className="text-slate-500 text-xs mt-1">
              ISO 639-1 code. Leave blank for auto-detect.
            </p>
          </div>
          <div>
            <label className="block text-slate-300 text-sm font-medium mb-1">
              Prompt <span className="text-slate-500">(optional)</span>
            </label>
            <input
              type="text"
              placeholder="Names, jargon, context..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
            <p className="text-slate-500 text-xs mt-1">
              Hints to improve accuracy for specific terms.
            </p>
          </div>
        </div>

        {/* Transcribe button */}
        <button
          onClick={transcribe}
          disabled={!file || loading}
          className={`
            w-full py-3 rounded-xl font-semibold text-lg transition-all duration-200
            ${!file || loading
              ? "bg-slate-700 text-slate-500 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white shadow-lg shadow-blue-900/40"
            }
          `}
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Transcribing...
            </span>
          ) : (
            "Transcribe"
          )}
        </button>

        {/* Error */}
        {error && (
          <div className="bg-red-900/40 border border-red-700 rounded-xl p-4 text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden">
            {/* Result header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-700">
              <div className="flex items-center gap-3">
                <span className="text-green-400 font-medium">Transcription</span>
                {result.language && (
                  <span className="bg-slate-700 text-slate-300 text-xs px-2 py-0.5 rounded-full uppercase">
                    {result.language}
                  </span>
                )}
                {result.duration && (
                  <span className="text-slate-500 text-xs">
                    {formatDuration(result.duration)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {result.segments.length > 0 && (
                  <div className="flex rounded-lg overflow-hidden border border-slate-600">
                    <button
                      onClick={() => setViewMode("full")}
                      className={`px-3 py-1 text-xs transition-colors ${
                        viewMode === "full"
                          ? "bg-slate-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Full text
                    </button>
                    <button
                      onClick={() => setViewMode("segments")}
                      className={`px-3 py-1 text-xs transition-colors ${
                        viewMode === "segments"
                          ? "bg-slate-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Timestamps
                    </button>
                  </div>
                )}
                <button
                  onClick={copyText}
                  title="Copy to clipboard"
                  className="text-slate-400 hover:text-white transition-colors text-sm px-2 py-1 rounded"
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
                <button
                  onClick={downloadText}
                  title="Download as .txt"
                  className="text-slate-400 hover:text-white transition-colors text-sm px-2 py-1 rounded"
                >
                  Download
                </button>
              </div>
            </div>

            {/* Result body */}
            <div className="p-5 max-h-96 overflow-y-auto">
              {viewMode === "full" || result.segments.length === 0 ? (
                <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {result.text}
                </p>
              ) : (
                <div className="space-y-3">
                  {result.segments.map((seg) => (
                    <div key={seg.id} className="flex gap-3">
                      <span className="text-blue-400 font-mono text-xs pt-0.5 whitespace-nowrap shrink-0">
                        {formatTime(seg.start)}
                      </span>
                      <p className="text-slate-200 text-sm leading-relaxed">
                        {seg.text.trim()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <footer className="mt-16 text-slate-600 text-sm">
        Powered by OpenAI Whisper · Supports m4a, mp3, wav, webm, ogg · Max 25 MB
      </footer>
    </main>
  );
}
