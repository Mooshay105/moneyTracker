"use client";
import { useState, useRef } from "react";
import { normalize } from "./model";

async function readSerial(file: File) {
  const { createWorker, PSM } = await import("tesseract.js");
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(2, 1800 / Math.max(bitmap.width, bitmap.height));
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "grayscale(1) contrast(145%)";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr/tesseract-core-lstm.wasm.js",
    langPath: "/ocr",
  });
  try {
    for (const mode of [PSM.SPARSE_TEXT, PSM.SINGLE_LINE]) {
      await worker.setParameters({
        tessedit_pageseg_mode: mode,
        tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
      });
      const { data } = await worker.recognize(canvas);
      for (const line of data.text.split("\n")) {
        const result = normalize(line).match(/[A-Z]{2}[0-9OIL]{8}(?!\d)/)?.[0];
        if (result)
          return (
            result.slice(0, 2) +
            result.slice(2).replace(/O/g, "0").replace(/[IL]/g, "1")
          );
      }
    }
  } finally {
    await worker.terminate();
  }
}
export function Scanner({
  onRead,
  onStatus,
  label,
}: {
  onRead: (value: string) => void;
  label?: string;
  onStatus?: (status: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [status, localStatus] = useState("");
  const setStatus = onStatus ?? localStatus;
  return (
    <>
      <button
        type="button"
        className="scan"
        aria-label="Scan serial number"
        title="Take a close-up of the serial number"
        disabled={reading}
        onClick={() => file.current?.click()}
      >
        {reading ? (
          "…"
        ) : (
          <svg
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M3 6.5h4l2-3h6l2 3h4q1 0 1 2v10q0 2-2 2H4q-2 0-2-2v-10q0-2 1-2Z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
        )}
        {label}
      </button>
      <input
        hidden
        ref={file}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={async (e) => {
          const image = e.target.files?.[0];
          e.target.value = "";
          if (!image) return;
          setReading(true);
          setStatus("Reading serial on this device…");
          try {
            const serial = await readSerial(image);
            if (!serial) throw Error();
            if (label) setStatus("Check the scanned number before saving.");
            onRead(serial);
          } catch {
            setStatus("Try a closer photo of just the serial, or type it in.");
          } finally {
            setReading(false);
          }
        }}
      />
      {status && (
        <span role="status" className="scanstatus">
          {status}
        </span>
      )}
    </>
  );
}
