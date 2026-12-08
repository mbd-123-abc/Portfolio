// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import MobileEntry from "../../../app/mobileEntry.js";
import MobileCafe from "../../../app/cafe/mobileCafe.js";
import MobileCurrentread from "../../../app/currentread/mobileCurrentread.js";
import MobileDailyGrind from "../../../app/dailygrind/mobileDailyGrind.js";
import DesktopEntry from "../../../app/desktopEntry.js";
import DesktopCafe from "../../../app/cafe/desktopCafe.js";
import DesktopCurrentread from "../../../app/currentread/desktopCurrentread.js";

const stopNav = (e) => e.preventDefault();
beforeEach(() => {
  window.localStorage.clear();
  document.addEventListener("click", stopNav, true);
});
afterEach(() => {
  document.removeEventListener("click", stopNav, true);
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const link = (c, href) => c.querySelector(`a[href="${href}"]`);
const glows = (c, hrefs) => hrefs.map((h) => link(c, h)?.classList.contains("tap-glow"));
const CAFE = ["/coding", "/writing", "/contact", "/menu", "/currentread", "/journal"];
const ENTRY = ["/cafe", "/dailygrind"];

describe("tap-glow on tap areas (Requirement 17.17)", () => {
  it.each([
    ["MobileEntry", MobileEntry],
    ["DesktopEntry", DesktopEntry],
  ])("%s links glow", (_n, Page) => {
    const { container } = render(<Page />);
    expect(glows(container, ENTRY)).toEqual([true, true]);
  });
  it.each([
    ["MobileCafe", MobileCafe],
    ["DesktopCafe", DesktopCafe],
  ])("%s links glow and the secret-code button does not", (_n, Page) => {
    const { container } = render(<Page />);
    expect(glows(container, CAFE)).toEqual(CAFE.map(() => true));
    const btn = container.querySelector("button");
    expect(btn.classList.contains("tap-glow")).toBe(false);
  });
  it("MobileCurrentread book link glows", () => {
    vi.stubEnv("NEXT_PUBLIC_CURRENT_READ", "https://example.com/book");
    render(<MobileCurrentread />);
    expect(screen.getByLabelText("Open my current read").classList.contains("tap-glow")).toBe(true);
  });
  it("DesktopCurrentread book link glows and the home link does not", () => {
    vi.stubEnv("NEXT_PUBLIC_CURRENT_READ", "https://example.com/book");
    const { container } = render(<DesktopCurrentread />);
    expect(link(container, "https://example.com/book").classList.contains("tap-glow")).toBe(true);
    expect(link(container, "/cafe").classList.contains("tap-glow")).toBe(false);
  });
  it("Daily Grind links do not glow", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              fresh: [{ id: "f1", title: "F", blurb: "b", url: "https://example.com/f1", image: "https://example.com/f1.png" }],
              works: [{ id: "w1", title: "W", blurb: "b", url: "https://example.com/w1" }],
            }),
        }),
      ),
    );
    const { container } = render(<MobileDailyGrind />);
    await screen.findAllByRole("link");
    expect(container.querySelectorAll(".tap-glow").length).toBe(0);
  });
  it("clicking a link removes its glow and stores the seen flag", () => {
    const { container } = render(<DesktopCafe />);
    fireEvent.click(link(container, "/coding"));
    expect(link(container, "/coding").classList.contains("tap-glow")).toBe(false);
    expect(window.localStorage.getItem("tapGlowSeen:cafe:coding")).toBe("1");
    expect(link(container, "/writing").classList.contains("tap-glow")).toBe(true);
  });
  it("a stored key hides only that link's glow on a later render, across desktop and mobile", () => {
    window.localStorage.setItem("tapGlowSeen:cafe:menu", "1");
    const { container } = render(<MobileCafe />);
    expect(link(container, "/menu").classList.contains("tap-glow")).toBe(false);
    expect(glows(container, CAFE.filter((h) => h !== "/menu"))).toEqual([true, true, true, true, true]);
  });
  it("book link glow is dismissed by a click", () => {
    vi.stubEnv("NEXT_PUBLIC_CURRENT_READ", "https://example.com/book");
    const { container } = render(<DesktopCurrentread />);
    fireEvent.click(link(container, "https://example.com/book"));
    expect(link(container, "https://example.com/book").classList.contains("tap-glow")).toBe(false);
    expect(window.localStorage.getItem("tapGlowSeen:currentread:book")).toBe("1");
  });
  it("still glows and hides after click when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const { container } = render(<DesktopEntry />);
    expect(link(container, "/cafe").classList.contains("tap-glow")).toBe(true);
    fireEvent.click(link(container, "/cafe"));
    expect(link(container, "/cafe").classList.contains("tap-glow")).toBe(false);
    vi.restoreAllMocks();
  });
});
