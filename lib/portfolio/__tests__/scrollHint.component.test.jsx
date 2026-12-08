// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, fireEvent, act } from "@testing-library/react";
import ScrollHint from "../../../app/components/ScrollHint.js";
import MobileEntry from "../../../app/mobileEntry.js";
import MobileCafe from "../../../app/cafe/mobileCafe.js";
import MobileJournal from "../../../app/journal/mobileJournal.js";
import MobileMenu from "../../../app/menu/mobileMenu.js";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

function stub(el, props) {
  for (const [k, v] of Object.entries(props)) {
    Object.defineProperty(el, k, { configurable: true, writable: true, value: v });
  }
}

function setup(axis, props, extra = {}) {
  const ref = { current: document.createElement("div") };
  stub(ref.current, props);
  const utils = render(<ScrollHint hintKey="test" targetRef={ref} axis={axis} {...extra} />);
  const visible = () =>
    Array.from(utils.container.querySelectorAll(".scroll-hint"))
      .filter((a) => a.getAttribute("data-visible") === "true")
      .map((a) => a.getAttribute("data-direction"));
  const scrollTo = (key, v) => {
    ref.current[key] = v;
    act(() => {
      ref.current.dispatchEvent(new Event("scroll"));
    });
  };
  return { ...utils, ref, visible, scrollTo };
}

describe("ScrollHint", () => {
  it("x axis shows arrows only toward unseen content", () => {
    const t = setup("x", { scrollWidth: 1000, clientWidth: 400, scrollLeft: 0 });
    expect(t.visible()).toEqual(["right"]);
    t.scrollTo("scrollLeft", 300);
    expect(t.visible().sort()).toEqual(["left", "right"]);
    t.scrollTo("scrollLeft", 600);
    expect(t.visible()).toEqual(["left"]);
  });

  it("y axis shows arrows only toward unseen content", () => {
    const t = setup("y", { scrollHeight: 2000, clientHeight: 800, scrollTop: 0 });
    expect(t.visible()).toEqual(["down"]);
    t.scrollTo("scrollTop", 500);
    expect(t.visible().sort()).toEqual(["down", "up"]);
    t.scrollTo("scrollTop", 1200);
    expect(t.visible()).toEqual(["up"]);
  });

  it("shows nothing when the content fits", () => {
    const t = setup("x", { scrollWidth: 400, clientWidth: 400, scrollLeft: 0 });
    expect(t.visible()).toEqual([]);
  });

  it("arrows are aria-hidden and ignore pointer events", () => {
    const t = setup("x", { scrollWidth: 1000, clientWidth: 400, scrollLeft: 300 });
    const root = t.getByTestId("scroll-hint");
    expect(root.getAttribute("aria-hidden")).toBe("true");
    expect(root.style.pointerEvents).toBe("none");
    const arrows = t.container.querySelectorAll(".scroll-hint");
    expect(arrows.length).toBe(2);
    arrows.forEach((a) => expect(a.style.pointerEvents).toBe("none"));
  });
});

describe("ScrollHint retirement", () => {
  const X = { scrollWidth: 1000, clientWidth: 400, scrollLeft: 0 };
  const touch = (t) => act(() => { t.ref.current.dispatchEvent(new Event("touchstart")); });

  it("user scroll to the right end stores the key and hides right", () => {
    const t = setup("x", X);
    touch(t);
    t.scrollTo("scrollLeft", 300);
    t.scrollTo("scrollLeft", 600);
    expect(window.localStorage.getItem("scrollHintSeen:test:right")).toBe("1");
    expect(t.visible()).toEqual(["left"]);
    t.scrollTo("scrollLeft", 300);
    expect(t.visible()).toEqual(["left"]);
  });

  it("user scroll back to the start retires left", () => {
    const t = setup("x", { ...X, scrollLeft: 300 });
    touch(t);
    t.scrollTo("scrollLeft", 0);
    expect(window.localStorage.getItem("scrollHintSeen:test:left")).toBe("1");
    expect(window.localStorage.getItem("scrollHintSeen:test:right")).toBeNull();
  });

  it("a stored key keeps that arrow hidden on re-mount", () => {
    window.localStorage.setItem("scrollHintSeen:test:right", "1");
    const t = setup("x", X);
    expect(t.visible()).toEqual([]);
  });

  it("initial position and programmatic scroll before interaction store nothing", () => {
    const t = setup("x", { ...X, scrollLeft: 0 });
    t.scrollTo("scrollLeft", 300);
    t.scrollTo("scrollLeft", 600);
    t.scrollTo("scrollLeft", 0);
    expect(window.localStorage.length).toBe(0);
  });

  it("sides=['down'] never renders an up arrow", () => {
    const t = setup("y", { scrollHeight: 2000, clientHeight: 800, scrollTop: 500 }, { sides: ["down"] });
    expect(t.visible()).toEqual(["down"]);
  });

  it("does not crash when localStorage throws, and hides for the session", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("no"); });
    const spy2 = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("no"); });
    const t = setup("x", X);
    touch(t);
    t.scrollTo("scrollLeft", 300);
    t.scrollTo("scrollLeft", 600);
    expect(t.visible()).toEqual(["left"]);
    spy.mockRestore();
    spy2.mockRestore();
  });
});

describe("pages render with the scroll hint", () => {
  beforeEachFetch();
  it.each([
    ["MobileEntry", MobileEntry],
    ["MobileCafe", MobileCafe],
    ["MobileJournal", MobileJournal],
    ["MobileMenu", MobileMenu],
  ])("%s renders a hint", (_n, Page) => {
    const { getAllByTestId } = render(<Page />);
    expect(getAllByTestId("scroll-hint").length).toBe(1);
  });
});

function beforeEachFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve([]) })),
  );
}
