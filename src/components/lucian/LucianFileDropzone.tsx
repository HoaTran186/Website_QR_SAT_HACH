"use client";

/* Lucian UX/UI Prompt #432 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#432 */
import React, { useRef, useState } from "react";
import { CheckCircle2, Loader2, Upload } from "lucide-react";

interface LucianFileDropzoneProps {
  title: string;
  subtitle: string;
  accept: string;
  multiple?: boolean;
  loading?: boolean;
  loadedLabel?: string;
  onFilesSelected: (files: FileList) => void;
}

export function LucianFileDropzone({
  title,
  subtitle,
  accept,
  multiple = false,
  loading = false,
  loadedLabel,
  onFilesSelected,
}: LucianFileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (loading) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => !loading && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !loading) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!loading) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`u432-dz p-5 flex flex-col items-center justify-center text-center gap-2.5 ${
        dragging ? "is-drag" : ""
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onFilesSelected(e.target.files);
          }
          e.target.value = "";
        }}
      />
      <span className="u432-ar" aria-hidden="true">
        {loading ? (
          <Loader2 className="w-6 h-6 animate-spin" />
        ) : loadedLabel ? (
          <CheckCircle2 className="w-6 h-6 text-emerald-500" />
        ) : (
          <Upload className="w-6 h-6" />
        )}
      </span>
      <div className="space-y-0.5">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
          {dragging ? "Thả tệp vào đây để nạp ngay" : title}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
      {loadedLabel && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {loadedLabel}
        </span>
      )}
    </div>
  );
}
