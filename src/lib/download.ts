/** Saves a blob (a file the page built or fetched) under a name, by clicking a temporary link. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a tick to start the download before releasing the file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
