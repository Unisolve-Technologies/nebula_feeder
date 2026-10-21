import { useEffect, useMemo } from "react";
import { IMAGE_TYPES } from "@/lib/imageFiles";

interface FileFieldProps {
  id: string;
  label: string;
  file: File | null;
  /** True when the host already has an image on file. */
  hasCurrent: boolean;
  error?: string;
  hint: string;
  onChange: (file: File | null) => void;
}

export default function FileField({ id, label, file, hasCurrent, error, hint, onChange }: FileFieldProps) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
        {label}
      </label>
      <div className="flex items-center gap-3">
        {preview && <img src={preview} alt="" className="h-14 w-20 rounded-lg object-cover" />}
        <input
          id={id}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-gray-500 file:me-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2.5 file:text-sm file:text-gray-700 dark:text-gray-400 dark:file:bg-white/5 dark:file:text-gray-300"
        />
      </div>
      <p className={`mt-1.5 text-xs ${error ? "text-error-500" : "text-gray-500 dark:text-gray-400"}`}>
        {error ?? `${hasCurrent ? "An image is on file. " : "No image on file. "}${hint}`}
      </p>
    </div>
  );
}
