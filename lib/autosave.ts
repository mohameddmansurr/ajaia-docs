export type SaveStatus = "saved" | "unsaved" | "saving" | "error" | "conflict";
export type SaveState = { status: SaveStatus; message: string };

type Options<T> = {
  /** The database version the editor was loaded with. */
  version: number;
  /** Reads the document as it is now. Called only when a save is sent, not on every keystroke. */
  read: () => T;
  /** Sends one save. Must reject with an error carrying `status` (0 when no response arrived). */
  send: (snapshot: T, version: number) => Promise<{ version: number }>;
};

const DEBOUNCE_MS = 1_000;
const MAX_WAIT_MS = 10_000;
const MAX_BACKOFF_MS = 30_000;

/**
 * Decides when to save and what the status line may claim.
 *
 * `editVersion` counts local edits. `ackedVersion` is the last edit the server confirmed.
 * The status is "saved" only when they are equal. Neither is the database version, which
 * is passed along with each save so the server can refuse a stale one.
 */
export class Autosaver<T> {
  private editVersion = 0;
  private ackedVersion = 0;
  private version: number;

  private inFlight: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** When the oldest edit that no save has picked up yet was made. */
  private waitingSince: number | null = null;
  /** The timer fired while a save was in flight, so send again as soon as it returns. */
  private due = false;

  private failure: { message: string; conflict: boolean } | null = null;
  private retries = 0;
  private closed = false;

  private state: SaveState = { status: "saved", message: "" };
  private listeners = new Set<() => void>();

  constructor(private readonly options: Options<T>) {
    this.version = options.version;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getState = () => this.state;

  get hasUnsavedEdits() {
    return this.editVersion !== this.ackedVersion;
  }

  /** Call on every local change. */
  edit() {
    this.editVersion++;
    if (!this.failure?.conflict && this.retries === 0) {
      const now = Date.now();
      this.waitingSince ??= now;
      this.schedule(Math.min(DEBOUNCE_MS, Math.max(0, this.waitingSince + MAX_WAIT_MS - now)));
    }
    this.publish();
  }

  /** Saves now, until nothing is left or a save fails. Resolves to whether everything is saved. */
  async flush(): Promise<boolean> {
    while (this.hasUnsavedEdits && !this.failure?.conflict) {
      await this.save();
      if (this.failure) break;
    }
    return !this.hasUnsavedEdits;
  }

  /** The editor is on screen. */
  open() {
    this.closed = false;
  }

  /**
   * The editor is going away: save what is left, once. Without this limit, a retry could succeed
   * much later and make a newly opened editor for the same document look out of date.
   */
  close() {
    this.closed = true;
    void this.flush();
  }

  private schedule(delay: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.inFlight) this.due = true;
      else void this.save();
    }, delay);
  }

  /** Starts a save, or joins the one in flight: there is never more than one. */
  private save(): Promise<void> {
    this.inFlight ??= this.run();
    this.publish();
    return this.inFlight;
  }

  private async run() {
    clearTimeout(this.timer);
    this.due = false;
    this.waitingSince = null;
    const sent = this.editVersion;
    try {
      const saved = await this.options.send(this.options.read(), this.version);
      this.version = saved.version;
      this.ackedVersion = sent; // not editVersion: there may be newer edits by now
      this.failure = null;
      this.retries = 0;
    } catch (error) {
      const { status = 0, message = "" } = error as { status?: number; message?: string };
      this.failure = { message, conflict: status === 409 };
      if (status === 0 || status >= 500) {
        this.retries++;
        if (!this.closed) this.schedule(Math.min(MAX_BACKOFF_MS, 1_000 * 2 ** this.retries));
      } else {
        this.retries = 0; // asking again will not help; the next edit tries once more
      }
    }
    this.inFlight = null;
    if (this.due && !this.failure && this.hasUnsavedEdits) void this.save();
    this.publish();
  }

  private publish() {
    const status: SaveStatus = this.failure?.conflict
      ? "conflict"
      : this.inFlight
        ? "saving"
        : this.failure
          ? "error"
          : this.hasUnsavedEdits
            ? "unsaved"
            : "saved";
    const message = this.failure?.message ?? "";
    if (status === this.state.status && message === this.state.message) return;
    this.state = { status, message };
    this.listeners.forEach((listener) => listener());
  }
}
