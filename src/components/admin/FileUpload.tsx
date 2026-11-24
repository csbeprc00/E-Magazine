"use client";

import { useRef, useState } from "react";
import { inputCls } from "./ui";

type Props = {
  name: string;
  label: string;
  defaultValue?: string | null;
  accept: string; // e.g. "image/*" or "application/pdf"
  hint?: string;
};

/** Upload a file (or paste a link). The resulting URL is submitted with the form under `name`. */
export default function FileUpload({ name, label, defaultValue, accept, hint }: Props) {
  const [value, setValue] = useState(defaultValue || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const isImage = accept.startsWith("image");

  async function upload(file: File) {
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");
      setValue(json.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div>
      <span className="text-sm font-semibold">{label}</span>
      <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-start">
        {isImage && (
          <div className="flex h-36 w-28 shrink-0 items-center justify-center overflow-hidden rounded border border-[#dfe7e1] bg-[#f6f8f7] text-xs text-[#5b6660]">
            {value ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={value} alt="" className="h-full w-full object-cover" />
            ) : (
              "No image"
            )}
          </div>
        )}
        <div className="flex-1 space-y-2">
          <input
            name={name}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Upload a file or paste a https:// link"
            className={inputCls}
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept={accept}
              disabled={busy}
              onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
              className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#eef8f1] file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-[#008532]"
            />
            {busy && <span className="text-sm text-[#5b6660]">Uploading…</span>}
            {value && !isImage && (
              <a href={value} target="_blank" rel="noopener noreferrer" className="text-sm text-[#008532] underline">
                Open file
              </a>
            )}
            {value && (
              <button type="button" onClick={() => setValue("")} className="text-sm text-red-700 underline">
                Remove
              </button>
            )}
          </div>
          {error && <p className="text-sm text-red-700">{error}</p>}
          {hint && <p className="text-xs text-[#5b6660]">{hint}</p>}
        </div>
      </div>
    </div>
  );
}
