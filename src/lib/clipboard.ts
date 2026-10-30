import { toast } from "./toast";

/** Copies text and says so with a toast; falls back to a message when the browser refuses. */
export async function copyText(text: string, what = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast(what);
  } catch {
    toast("Couldn’t copy. Select the text and copy it by hand.", "error");
  }
}
