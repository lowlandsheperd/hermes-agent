// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { setManagementProfile } from "@/lib/api";
import { MemoryEditor } from "./MemoryEditor";

it("opens only on demand, counts code points and keeps a stale draft until reviewed", async () => {
  const el = document.createElement("div");
  document.body.append(el);
  const root = createRoot(el);
  let revision = "old";
  const writes: unknown[] = [];
  const request = vi.fn<typeof fetch>(async (input, init) => {
    expect(String(input)).toBe("/api/memory/files/memory?profile=beta");
    if (init?.method === "PUT") {
      writes.push(JSON.parse(String(init.body)));
      if (revision === "old") {
        revision = "new";
        return new Response('{"detail":"Conflict"}', { status: 409 });
      }
      return new Response('{"ok":true}');
    }
    return new Response(JSON.stringify({ content: revision === "old" ? "initial" : "agent", revision, limit: 8, enabled: true }));
  });
  const button = (name: string) => Array.from(el.querySelectorAll("button")).find((b) => b.textContent === name)!;
  const onSaved = vi.fn();
  vi.stubGlobal("fetch", request);
  setManagementProfile("beta");
  try {
    await act(async () => root.render(<MemoryRouter><MemoryEditor onReset={vi.fn()} onSaved={onSaved} /></MemoryRouter>));
    expect(request).not.toHaveBeenCalled();
    await act(async () => button("Edit MEMORY.md").click());
    const area = el.querySelector("textarea")!;
    const type = async (value: string) => {
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(area, value);
        area.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };
    expect(area.value).toBe("initial");
    await type("中文🧭");
    expect(el.textContent).toContain("3 / 8");
    await type("123456789");
    expect(button("Save").disabled).toBe(true);
    await type("draft");
    await act(async () => button("Save").click());
    expect(area.value).toBe("draft");
    expect(el.querySelector("pre")?.textContent).toBe("agent");
    expect(button("Save").disabled).toBe(true);
    await type("agent+me");
    await act(async () => button("I’ve reviewed the latest version").click());
    await act(async () => button("Save").click());
    expect(writes).toEqual([{ revision: "old", content: "draft" }, { revision: "new", content: "agent+me" }]);
    expect(onSaved).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    el.remove();
    vi.unstubAllGlobals();
    setManagementProfile("");
  }
});
