import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Autosaver } from "@/lib/autosave";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const failure = (status: number) => Object.assign(new Error(`failed ${status}`), { status });
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** A server the test answers by hand, one request at a time. */
function setup() {
  let text = "";
  const requests: { text: string; version: number; ok: () => Promise<unknown>; fail: (s: number) => Promise<unknown> }[] = [];
  const saver = new Autosaver({
    version: 1,
    read: () => text,
    send: (snapshot, version) =>
      new Promise((resolve, reject) => {
        requests.push({
          text: snapshot,
          version,
          ok: () => (resolve({ version: version + 1 }), wait(0)),
          fail: (status) => (reject(failure(status)), wait(0)),
        });
      }),
  });
  const type = (value: string) => ((text = value), saver.edit());
  return { saver, requests, type, status: () => saver.getState().status };
}

describe("Autosaver", () => {
  it("saves once, about a second after typing stops", async () => {
    const { requests, type, status } = setup();
    expect(status()).toBe("saved");
    type("a");
    await wait(600);
    type("ab");
    await wait(900);
    expect(requests).toHaveLength(0);
    expect(status()).toBe("unsaved");
    await wait(100);
    expect(requests.map((r) => r.text)).toEqual(["ab"]);
    expect(status()).toBe("saving");
    await requests[0].ok();
    expect(status()).toBe("saved");
  });

  it("saves within 10 seconds while typing never stops", async () => {
    const { requests, type } = setup();
    for (let ms = 0; ms < 10_500; ms += 500) {
      type(`t${ms}`);
      await wait(500);
    }
    expect(requests).toHaveLength(1);
  });

  it("never says saved while a newer edit is unconfirmed, and sends one save at a time", async () => {
    const { requests, type, status } = setup();
    type("first");
    await wait(1000);
    type("second");
    await wait(5000);
    expect(requests).toHaveLength(1);

    await requests[0].ok();
    expect(status()).toBe("saving");
    expect(requests[1]).toMatchObject({ text: "second", version: 2 });
    await requests[1].ok();
    expect(status()).toBe("saved");
  });

  it("stays unsaved if a save returns before the next debounce ends", async () => {
    const { requests, type, status } = setup();
    type("first");
    await wait(1000);
    type("second");
    await requests[0].ok();
    expect(status()).toBe("unsaved");
    await wait(1000);
    expect(requests).toHaveLength(2);
  });

  it("stops on a conflict and does not send again, even after more typing", async () => {
    const { saver, requests, type, status } = setup();
    type("mine");
    await wait(1000);
    await requests[0].fail(409);
    type("more");
    await wait(60_000);
    expect(await saver.flush()).toBe(false);
    expect(requests).toHaveLength(1);
    expect(status()).toBe("conflict");
  });

  it.each([0, 500, 503])("retries status %i with growing delays, then recovers", async (code) => {
    const { requests, type, status } = setup();
    type("text");
    await wait(1000);
    await requests[0].fail(code);
    expect(status()).toBe("error");
    await wait(2000);
    expect(requests).toHaveLength(2);
    await requests[1].fail(code);
    await wait(3999);
    expect(requests).toHaveLength(2);
    await wait(1);
    await requests[2].ok();
    expect(status()).toBe("saved");
  });

  it("does not retry a refusal such as 403 by itself", async () => {
    const { requests, type, status } = setup();
    type("text");
    await wait(1000);
    await requests[0].fail(403);
    await wait(60_000);
    expect(requests).toHaveLength(1);
    expect(status()).toBe("error");
  });

  it("after closing, tries once more and then stays quiet", async () => {
    const { saver, requests, type } = setup();
    type("text");
    await wait(1000);
    await requests[0].fail(0);
    saver.close();
    expect(requests).toHaveLength(2);
    await requests[1].fail(0);
    await wait(120_000);
    expect(requests).toHaveLength(2);
  });

  it("flush sends pending edits at once and waits for the one in flight", async () => {
    const { saver, requests, type } = setup();
    type("first");
    const flushed = saver.flush();
    expect(requests).toHaveLength(1);
    type("second");
    await requests[0].ok();
    expect(requests).toHaveLength(2);
    await requests[1].ok();
    expect(await flushed).toBe(true);
  });
});
