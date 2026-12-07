// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, fireEvent } from "@testing-library/react";
import { SLOTS, toPercent } from "../slots.js";
import DesktopDailyGrind, { BREAKING_NEWS, EDITORIAL_TEXT } from "../../../app/dailygrind/desktopDailyGrind.js";
import { fitFontSize } from "../fitText.js";

const fresh = (n, extra = {}) => ({
  id: `f${n}`,
  title: `Fresh ${n}`,
  blurb: `Fresh blurb ${n}`,
  url: `https://example.com/f${n}`,
  image: `https://example.com/f${n}.png`,
  ...extra,
});
const work = (n, extra = {}) => ({
  id: `w${n}`,
  title: `Work ${n}`,
  blurb: `Work blurb ${n}`,
  url: `https://example.com/w${n}`,
  ...extra,
});

function mockFetch(body, { ok = true, reject = false } = {}) {
  const fn = vi.fn(() =>
    reject
      ? Promise.reject(new Error("network"))
      : Promise.resolve({ ok, json: () => Promise.resolve(body) }),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

const STATIC_TEXT = BREAKING_NEWS + EDITORIAL_TEXT;
const left = (el) => parseFloat(el.style.left);
const links = (c) => Array.from(c.querySelectorAll("a"));
const imgs = (c) =>
  Array.from(c.querySelectorAll("img")).filter((i) => i.getAttribute("src") !== "/Newspaper.jpeg");

beforeEach(() => {
  window.history.pushState({}, "", "/");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("DesktopDailyGrind", () => {
  it("shows only the artwork while pending", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const { container } = render(<DesktopDailyGrind />);
    expect(imgs(container)).toHaveLength(1);
    expect(imgs(container)[0].getAttribute("src")).toBe("/DailyGrind.png");
    expect(links(container)).toHaveLength(0);
    expect(container.textContent).toBe(STATIC_TEXT);
  });

  it("shows Newspaper.jpeg as the tilted editorial photo", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const { container } = render(<DesktopDailyGrind />);
    const img = container.querySelector('img[src="/Newspaper.jpeg"]');
    expect(img).toBeTruthy();
    expect(img.getAttribute("alt")).toBe("Author's editorial");
    expect(img.style.objectFit).toBe("contain");
    expect(img.style.objectPosition).toBe("center");
    expect(img.style.pointerEvents).toBe("none");
    expect(img.style.transform).toBe(`rotate(${SLOTS.editorialPhoto.rotate}deg)`);
  });
  it("renders the static headline and editorial placeholder", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<DesktopDailyGrind />);
    expect(screen.getByText(BREAKING_NEWS)).toBeTruthy();
    expect(screen.getAllByText(EDITORIAL_TEXT).length).toBeGreaterThan(0);
  });

  it("renders the full breaking news with no line clamp or ellipsis", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<DesktopDailyGrind />);
    const el = screen.getByText(BREAKING_NEWS);
    expect(el.textContent).toBe(BREAKING_NEWS);
    expect(el.style.webkitLineClamp || el.style.getPropertyValue("-webkit-line-clamp")).toBeFalsy();
    expect(el.style.textOverflow).toBe("");
    expect(el.style.overflow).not.toBe("hidden");
    expect(el.parentElement.style.overflow).toBe("visible");
  });

  it("renders the full editorial on the ruled lines with no clipping", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<DesktopDailyGrind />);
    const el = screen.getByText(EDITORIAL_TEXT);
    expect(el.textContent).toBe(EDITORIAL_TEXT);
    expect(el.style.webkitLineClamp || el.style.getPropertyValue("-webkit-line-clamp")).toBeFalsy();
    expect(el.style.textOverflow).toBe("");
    expect(el.style.overflow).not.toBe("hidden");
    expect(el.parentElement.style.overflow).toBe("visible");
    expect(parseFloat(el.style.lineHeight)).toBeCloseTo((25.125 / 1536) * 100, 3);
  });

  it("renders empty slots on failed requests", async () => {
    for (const opts of [{ reject: true }, { ok: false, body: {} }]) {
      const f = mockFetch(opts.body ?? {}, opts);
      const { container, unmount } = render(<DesktopDailyGrind />);
      await waitFor(() => expect(f).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 10));
      expect(imgs(container)).toHaveLength(1);
      expect(container.textContent).toBe(STATIC_TEXT);
      unmount();
    }
  });

  it("renders empty slots on wrong-shape responses", async () => {
    for (const body of [null, "x", [], { fresh: {}, works: [] }, { fresh: [] }]) {
      const f = mockFetch(body);
      const { container, unmount } = render(<DesktopDailyGrind />);
      await waitFor(() => expect(f).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 10));
      expect(imgs(container)).toHaveLength(1);
      expect(container.textContent).toBe(STATIC_TEXT);
      unmount();
    }
  });

  it("renders a partial response (1 fresh, 2 works)", async () => {
    mockFetch({ fresh: [fresh(1)], works: [work(1), work(2)] });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 1");
    expect(screen.getByText("Work 1")).toBeTruthy();
    expect(screen.getByText("Work 2")).toBeTruthy();
    expect(screen.queryByText("Work 3")).toBeNull();
    expect(links(container)).toHaveLength(3);
  });

  it("renders a full response", async () => {
    mockFetch({
      fresh: [fresh(1), fresh(2), fresh(3)],
      works: [work(1), work(2), work(3)],
    });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 3");
    for (const t of ["Fresh 1", "Fresh 2", "Work 1", "Work 2", "Work 3"]) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(links(container)).toHaveLength(6);
    expect(imgs(container)).toHaveLength(4);
  });

  it("places items newest-first from left to right", async () => {
    mockFetch({
      fresh: [fresh(1), fresh(2), fresh(3)],
      works: [work(1), work(2), work(3)],
    });
    render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 3");
    for (const prefix of ["Fresh", "Work"]) {
      const xs = [1, 2, 3].map((n) => left(screen.getByText(`${prefix} ${n}`).parentElement));
      expect(xs[0]).toBeLessThan(xs[1]);
      expect(xs[1]).toBeLessThan(xs[2]);
    }
  });

  const expectRect = (el, rect) => {
    const p = toPercent(rect);
    expect(parseFloat(el.style.left)).toBeCloseTo(p.left, 6);
    expect(parseFloat(el.style.top)).toBeCloseTo(p.top, 6);
    expect(parseFloat(el.style.width)).toBeCloseTo(p.width, 6);
    expect(parseFloat(el.style.height)).toBeCloseTo(p.height, 6);
  };

  it("renders one READ-button link per Fresh card, only for valid urls", async () => {
    mockFetch({
      fresh: [
        fresh(1),
        fresh(2, { url: "javascript:alert(1)" }),
        fresh(3, { url: undefined }),
      ],
      works: [],
    });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 3");
    const a = links(container);
    expect(a).toHaveLength(1);
    expect(a[0].getAttribute("href")).toBe("https://example.com/f1");
    expect(a[0].getAttribute("aria-label")).toBe("Read Fresh 1");
    expect(a[0].getAttribute("target")).toBe("_blank");
    expect(a[0].getAttribute("rel")).toBe("noopener noreferrer");
    expectRect(a[0], SLOTS.fresh[0].read);
  });

  it("links each valid Fresh card at its own READ rect", async () => {
    mockFetch({ fresh: [fresh(1), fresh(2), fresh(3)], works: [] });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 3");
    const a = links(container);
    expect(a).toHaveLength(3);
    a.forEach((el, i) => expectRect(el, SLOTS.fresh[i].read));
  });

  it("renders a Works link over the label rect only with a valid url", async () => {
    mockFetch({
      fresh: [],
      works: [work(1), work(2, { url: "javascript:alert(1)" }), work(3, { url: undefined })],
    });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Work 3");
    const a = links(container);
    expect(a).toHaveLength(1);
    expect(a[0].getAttribute("href")).toBe("https://example.com/w1");
    expect(a[0].getAttribute("aria-label")).toBe("Open Work 1");
    expect(a[0].getAttribute("target")).toBe("_blank");
    expect(a[0].getAttribute("rel")).toBe("noopener noreferrer");
    expectRect(a[0], SLOTS.works[0].label);
  });

  it("renders HTML-like strings as plain text", async () => {
    mockFetch({
      fresh: [fresh(1, { title: "<b>x</b>", blurb: "<i>y</i><script>1</script>" })],
      works: [work(1, { title: "<b>w</b>" })],
    });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("<b>x</b>");
    expect(screen.getByText("<i>y</i><script>1</script>")).toBeTruthy();
    expect(container.querySelector("b, i, script")).toBeNull();
  });

  it("shows images only when valid", async () => {
    mockFetch({
      fresh: [
        fresh(1),
        fresh(2, { image: "javascript:alert(1)" }),
        fresh(3, { image: undefined }),
      ],
      works: [],
    });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 3");
    const srcs = imgs(container).map((i) => i.getAttribute("src"));
    expect(srcs).toEqual(["/DailyGrind.png", "https://example.com/f1.png"]);
  });

  it("renders a preview path image with lazy, no-referrer, non-interactive attributes", async () => {
    mockFetch({ fresh: [fresh(1, { image: "/api/preview/abcdefghij" })], works: [] });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 1");
    const img = imgs(container).find((i) => i.getAttribute("src") === "/api/preview/abcdefghij");
    expect(img).toBeTruthy();
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.style.objectFit).toBe("cover");
    expect(img.style.pointerEvents).toBe("none");
  });

  it("blends previews into the paper, inset inside the slot image rect", async () => {
    mockFetch({ fresh: [fresh(1)], works: [] });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 1");
    const img = imgs(container).find((i) => i.getAttribute("src") === "https://example.com/f1.png");
    expect(img.style.mixBlendMode).toBe("multiply");
    expect(img.style.objectPosition).toMatch(/top/);
    expect(img.style.opacity).toBe("1");
    expect(img.style.filter).toBe("contrast(1.2) sepia(0.1)");
    expect(img.style.background).toBe("");
    const r = SLOTS.fresh[0].image;
    const outer = toPercent(r);
    const inner = toPercent({ x: r.x + r.w * 0.05, y: r.y + r.h * 0.05, w: r.w * 0.9, h: r.h * 0.9 });
    expect(parseFloat(img.style.left)).toBeCloseTo(inner.left, 6);
    expect(parseFloat(img.style.top)).toBeCloseTo(inner.top, 6);
    expect(parseFloat(img.style.width)).toBeCloseTo(inner.width, 6);
    expect(parseFloat(img.style.height)).toBeCloseTo(inner.height, 6);
    expect(parseFloat(img.style.left)).toBeGreaterThan(outer.left);
    expect(parseFloat(img.style.left) + parseFloat(img.style.width)).toBeLessThan(outer.left + outer.width);
  });

  it("hides an image that fails to load", async () => {
    mockFetch({ fresh: [fresh(1)], works: [] });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 1");
    const img = imgs(container).find((i) => i.getAttribute("src") === "https://example.com/f1.png");
    fireEvent.error(img);
    await waitFor(() => expect(imgs(container)).toHaveLength(1));
  });

  it("draws the Private incognito icon only for private items without an image", async () => {
    mockFetch({
      fresh: [],
      works: [
        work(1, { private: true, url: undefined, blurb: undefined }),
        work(2, { url: undefined, blurb: undefined }),
      ],
    });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Work 1");
    const icons = screen.getAllByRole("img", { name: "Private" });
    expect(icons).toHaveLength(1);
    expect(icons[0].style.pointerEvents).toBe("none");
    expect(icons[0].style.opacity).toBe("0.55");
    expect(container.querySelectorAll("svg")).toHaveLength(1);
  });

  it("lets a long title without a blurb use 4 lines, and with a blurb 3", async () => {
    const title = "Manuscript: The Things That Were Never Mine";
    mockFetch({
      fresh: [fresh(1, { title, blurb: undefined }), fresh(2, { title })],
      works: [],
    });
    render(<DesktopDailyGrind />);
    await screen.findAllByText(title, { selector: "div" });
    const noBlurb = screen.getAllByText(title, { selector: "div" })[0];
    expect(noBlurb.style.webkitLineClamp || noBlurb.style.getPropertyValue("-webkit-line-clamp")).toBe("4");
    const withBlurb = screen.getAllByText(title, { selector: "div" })[1];
    expect(withBlurb.style.webkitLineClamp || withBlurb.style.getPropertyValue("-webkit-line-clamp")).toBe("3");
    expect(parseFloat(noBlurb.style.fontSize)).toBeLessThan(1.1);
  });

  it("never renders brewing/simmering/steeping text", async () => {
    mockFetch({ fresh: [fresh(1)], works: [work(1)] });
    const { container } = render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 1");
    expect(container.textContent).not.toMatch(/brewing|simmering|steeping/i);
    cleanup();
    mockFetch({ fresh: [], works: [] });
    const r = render(<DesktopDailyGrind />);
    await new Promise((res) => setTimeout(res, 10));
    expect(r.container.textContent).not.toMatch(/brewing|simmering|steeping/i);
  });

  it("fetches exactly once on mount", async () => {
    const f = mockFetch({ fresh: [fresh(1)], works: [] });
    render(<DesktopDailyGrind />);
    await screen.findByText("Fresh 1");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("forwards sample to /api/portfolio only in development", async () => {
    window.history.pushState({}, "", "/dailygrind?sample=full");
    vi.stubEnv("NODE_ENV", "development");
    let f = mockFetch({ fresh: [], works: [] });
    render(<DesktopDailyGrind />);
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    expect(f.mock.calls[0][0]).toBe("/api/portfolio?sample=full");
    cleanup();

    for (const env of ["production", "test"]) {
      vi.stubEnv("NODE_ENV", env);
      f = mockFetch({ fresh: [], works: [] });
      render(<DesktopDailyGrind />);
      await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
      expect(f.mock.calls[0][0]).toBe("/api/portfolio");
      cleanup();
    }
  });
});

describe("fitFontSize", () => {
  it("returns max when it fits", () => {
    expect(fitFontSize({ max: 2.4, min: 0.9, step: 0.05, fits: () => true })).toBe(2.4);
  });
  it("returns the largest fitting size", () => {
    expect(fitFontSize({ max: 2.4, min: 0.9, step: 0.05, fits: (s) => s <= 1.5 })).toBe(1.5);
    expect(fitFontSize({ max: 2.4, min: 0.9, step: 0.05, fits: (s) => s <= 1.52 })).toBe(1.5);
  });
  it("returns min when nothing fits", () => {
    expect(fitFontSize({ max: 2.4, min: 0.9, step: 0.05, fits: () => false })).toBe(0.9);
  });
});
