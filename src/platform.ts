// Thin boundary between the app and its host. Three hosts share one codebase:
//
//  - iOS (Capacitor): the primary product. The break takes over the screen
//    in-app; because iOS suspends timers in the background, the end of a work
//    interval is delivered as a scheduled local notification.
//  - Desktop (Tauri): the break overlay and warning pill are separate native
//    windows managed from Rust.
//  - Plain browser / PWA: like iOS, minus notifications.
//
// Everything host-specific goes through here so the rest of the app never
// imports Tauri or Capacitor directly.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Preferences } from "@capacitor/preferences";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { KeepAwake } from "@capacitor-community/keep-awake";

export const isTauri =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
export const isNative = Capacitor.isNativePlatform();

function call(command: string, args?: Record<string, unknown>): void {
  if (!isTauri) return;
  invoke(command, args).catch((e) => console.error(`${command} failed`, e));
}

const REMINDER_ID = 1;
// Bumped on every schedule/cancel so a slow permission prompt can't schedule a
// reminder for an interval the user has already stopped.
let reminderGeneration = 0;

// What to do when the work deadline is found well in the past.
//  - Desktop: the machine was asleep. The user has had their time away from
//    the screen, so start a fresh interval rather than ambush them.
//  - Phone: the app was in the background and the notification told them. If
//    they come back within the hour, give them the break they were promised;
//    after that the moment has passed, so just reset.
export type OverduePolicy = "break" | "restart" | "idle";
export const AWAY_THRESHOLD_SECONDS = 120;
export const MOBILE_GRACE_SECONDS = 60 * 60;

export function resolveOverdue(lateSeconds: number, mobile: boolean): OverduePolicy {
  if (lateSeconds <= AWAY_THRESHOLD_SECONDS) return "break";
  if (!mobile) return "restart";
  return lateSeconds <= MOBILE_GRACE_SECONDS ? "break" : "idle";
}

export const platform = {
  /** True where the app can't keep time in the background (phone, browser). */
  isMobileLike: !isTauri,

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

  /**
   * iOS: schedule the "time for your break" notification for when the work
   * interval ends. Resolves false if the user has notifications turned off
   * (the break then only arrives while the app is open). No-op elsewhere.
   */
  async scheduleBreakReminder(atMs: number, categoryLabel: string): Promise<boolean> {
    if (!isNative) return true;
    const generation = ++reminderGeneration;
    try {
      let { display } = await LocalNotifications.checkPermissions();
      if (display === "prompt" || display === "prompt-with-rationale") {
        ({ display } = await LocalNotifications.requestPermissions());
      }
      if (display !== "granted") return false;
      if (generation !== reminderGeneration) return true; // stopped meanwhile
      await LocalNotifications.schedule({
        notifications: [
          {
            id: REMINDER_ID,
            title: "Time to move",
            body: `Your ${categoryLabel.toLowerCase()} break is ready. A few minutes now beats a stiff back later.`,
            schedule: { at: new Date(atMs), allowWhileIdle: true },
          },
        ],
      });
      return true;
    } catch (e) {
      console.error("scheduleBreakReminder failed", e);
      return false;
    }
  },
  cancelBreakReminder(): void {
    if (!isNative) return;
    reminderGeneration++;
    LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] }).catch(() => {});
    LocalNotifications.removeAllDeliveredNotifications().catch(() => {});
  },
  /** iOS: the user tapped the break notification. Returns an unsubscribe fn. */
  onReminderTapped(handler: () => void): () => void {
    if (!isNative) return () => {};
    const handle = LocalNotifications.addListener(
      "localNotificationActionPerformed",
      handler,
    );
    return () => {
      handle.then((h) => h.remove()).catch(() => {});
    };
  },

  /** Keep the screen on during a break — nobody can tap a phone mid-stretch. */
  keepAwake(on: boolean): void {
    if (!isNative) return;
    (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => {});
  },
  /** A light tap when a step changes, for when eyes are off the screen. */
  haptic(): void {
    if (!isNative) return;
    Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
  },
};

// iOS may evict a webview's localStorage under storage pressure, which would
// wipe a user's streak and history. Native builds therefore persist to
// UserDefaults via Preferences. (Async — the UI waits for hydration.)
export const nativeStorage = {
  getItem: async (key: string) => (await Preferences.get({ key })).value,
  setItem: async (key: string, value: string) => {
    await Preferences.set({ key, value });
  },
  removeItem: async (key: string) => {
    await Preferences.remove({ key });
  },
};
