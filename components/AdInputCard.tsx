"use client";

import { ImagePlus, X } from "lucide-react";
import type { ChangeEvent } from "react";

export interface AdDraft {
  id: string;
  text: string;
  imageBase64?: string;
  imageMediaType?: string;
  imagePreviewName?: string;
}

const MAX_IMAGE_BYTES = 4.5 * 1024 * 1024;

export default function AdInputCard({
  ad,
  index,
  onChange,
  onRemove,
  removable,
}: {
  ad: AdDraft;
  index: number;
  onChange: (next: AdDraft) => void;
  onRemove: () => void;
  removable: boolean;
}) {
  async function handleImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      alert("Screenshot is too large — keep it under ~4.5MB.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(",")[1] ?? "";
      onChange({ ...ad, imageBase64: base64, imageMediaType: file.type, imagePreviewName: file.name });
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="rounded-lg border border-line bg-white/60 p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-mono text-xs text-wire">AD {String(index + 1).padStart(2, "0")}</span>
        {removable && (
          <button
            type="button"
            onClick={onRemove}
            className="text-wire hover:text-alarm transition-colors"
            aria-label={`Remove ad ${index + 1}`}
          >
            <X size={16} />
          </button>
        )}
      </div>

      <textarea
        value={ad.text}
        onChange={(e) => onChange({ ...ad, text: e.target.value })}
        placeholder="Paste the ad copy — headline, primary text, and CTA. If you're only uploading a screenshot, leave this blank."
        rows={4}
        className="w-full resize-none rounded-md border border-line bg-paper px-3 py-2.5 text-sm leading-relaxed placeholder:text-wire/70 focus:border-signal outline-none"
      />

      <div className="mt-2 flex items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-xs text-wire hover:border-signal hover:text-signal transition-colors">
          <ImagePlus size={14} />
          {ad.imagePreviewName ? "Replace screenshot" : "Add ad screenshot"}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleImage} />
        </label>
        {ad.imagePreviewName && (
          <span className="text-xs text-wire truncate max-w-[10rem]">{ad.imagePreviewName}</span>
        )}
        {ad.imagePreviewName && (
          <button
            type="button"
            onClick={() => onChange({ ...ad, imageBase64: undefined, imageMediaType: undefined, imagePreviewName: undefined })}
            className="text-xs text-alarm hover:underline"
          >
            remove
          </button>
        )}
      </div>
    </div>
  );
}
