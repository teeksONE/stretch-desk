// Thin boundary between the app and its host.
//
// On desktop (Tauri) the break overlay and warning pill are separate native
// windows managed from Rust. In a plain browser / installed PWA / mobile
// webview there are no extra windows: the main view renders the break inline
// and shows the warning as an in-app banner. Everything host-specific goes
// through here so the rest of the app never imports Tauri directly.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

function call(command: string, args?: Record<string, unknown>): void {
  if (!isTauri) return;
  invoke(command, args).catch((e) => console.error(`${command} failed`, e));
}

export const platform = {
  showBreak(category: string, durationSeconds: number): void {
    call("show_break_overlay", {
      exerciseId: category,
      duration: Math.round(durationSeconds),
    });
  },
  /** Close break + warning windows without logging anything (Stop). */
  dismissBreak(): void {
    call("dismiss_break");
  },
  showWarning(seconds: number): void {
    call("show_warning_pill", { seconds: Math.round(seconds) });
  },
  closeWarning(): void {
    call("close_warning_pill");
  },
  /** Called from the break window: hand the result to the main window. */
  finishBreak(result: unknown): void {
    call("finish_break", { result });
  },
  /** Main window: subscribe to break results. Returns an unsubscribe fn. */
  onBreakFinished(handler: (payload: unknown) => void): () => void {
    if (!isTauri) return () => {};
    const unlisten = listen<unknown>("break-finished", (e) =>
      handler(e.payload),
    );
    return () => {
      unlisten.then((fn) => fn()).catch(() => {});
    };
  },
};
