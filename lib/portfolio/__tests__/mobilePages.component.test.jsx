// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, fireEvent, act } from "@testing-library/react";
import MobileDailyGrind from "../../../app/dailygrind/mobileDailyGrind.js";
import { BREAKING_NEWS, EDITORIAL_TEXT } from "../../../app/dailygrind/content.js";
import MobileMenu from "../../../app/menu/mobileMenu.js";
import { getMenuData, SECRET_CODE } from "../../../app/menu/menuData.js";
import MobileCurrentread from "../../../app/currentread/mobileCurrentread.js";
import MobileJournal from "../../../app/journal/mobileJournal.js";

import MobileEntry, { LISTED_LEFT_PERCENT as ENTRY_LEFT } from "../../../app/mobileEntry.js";
import MobileCafe, { LISTED_LEFT_PERCENT as CAFE_LEFT } from "../../../app/cafe/mobileCafe.js";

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

function mockFetch(handler) {
  const fn = vi.fn(handler);
  vi.stubGlobal("fetch", fn);
  return fn;
}
const jsonRes = (body, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(body) });

const hasHomeLink = (c) => Array.from(c.querySelectorAll("a")).some((a) => a.getAttribute("href") === "/cafe");

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.localStorage.clear();
});

describe("mobile pages link home (17.1)", () => {
  it("every mobile page renders a link to /cafe", () => {
    mockFetch(() => jsonRes({ fresh: [], works: [], notes: [] }));
    for (const Page of [MobileDailyGrind, MobileMenu, MobileCurrentread, MobileJournal]) {
      const { container, unmount } = render(<Page />);
      expect(hasHomeLink(container)).toBe(true);
      unmount();
    }
  });
});

describe("MobileDailyGrind", () => {
  const full = () => ({
    fresh: [fresh(1), fresh(2, { url: "javascript:alert(1)" }), fresh(3, { url: undefined })],
    works: [
      work(1),
      work(2, { url: undefined }),
      work(3, { private: true, url: undefined, blurb: undefined }),
    ],
  });

  it("fetches /api/portfolio once and renders links only for valid urls", async () => {
    const f = mockFetch(() => jsonRes(full()));
    const { container } = render(<MobileDailyGrind />);
    await screen.findByText("Fresh 3");
    expect(f).toHaveBeenCalledTimes(1);
    expect(String(f.mock.calls[0][0])).toMatch(/^\/api\/portfolio/);
    const hrefs = Array.from(container.querySelectorAll("a"))
      .map((a) => a.getAttribute("href"))
      .filter((h) => h !== "/cafe");
    expect(hrefs).toEqual(["https://example.com/f1", "https://example.com/w1"]);
    expect(screen.getByLabelText("Read Fresh 1")).toBeTruthy();
    expect(screen.queryByLabelText("Read Fresh 2")).toBeNull();
    expect(screen.getByLabelText("Open Work 1")).toBeTruthy();
    expect(screen.queryByLabelText("Open Work 2")).toBeNull();
  });

  it("renders titles but never the blurbs on Fresh cards and Works notes", async () => {
    mockFetch(() => jsonRes(full()));
    const { container } = render(<MobileDailyGrind />);
    await screen.findByText("Fresh 1");
    expect(screen.getByText("Work 1")).toBeTruthy();
    expect(container.textContent).not.toMatch(/blurb/i);
    expect(screen.queryByText("Fresh blurb 1")).toBeNull();
    expect(screen.queryByText("Work blurb 1")).toBeNull();
  });

  it("shows the incognito icon for private items", async () => {
    mockFetch(() => jsonRes(full()));
    render(<MobileDailyGrind />);
    await screen.findByText("Work 3");
    expect(screen.getAllByRole("img", { name: "Private" })).toHaveLength(1);
  });

  it("shows a long private Works title in full, without clamp or ellipsis", async () => {
    const title = "Manuscript: The Things That Were Never Mine";
    mockFetch(() =>
      jsonRes({ fresh: [], works: [work(1, { title, private: true, url: undefined, blurb: undefined })] }),
    );
    render(<MobileDailyGrind />);
    const el = await screen.findByText(title);
    expect(el.textContent).toBe(title);
    for (const node of [el, el.parentElement, el.parentElement.parentElement]) {
      expect(node.style.getPropertyValue("-webkit-line-clamp") || node.style.webkitLineClamp).toBeFalsy();
      expect(node.style.textOverflow).toBe("");
      expect(node.style.overflow).not.toBe("hidden");
    }
    expect(el.parentElement.parentElement.style.overflow).toBe("visible");
    expect(screen.getAllByRole("img", { name: "Private" })).toHaveLength(1);
  });

  it("renders the airplane SVG and an uncropped Newspaper.jpeg", () => {
    mockFetch(() => new Promise(() => {}));
    const { container } = render(<MobileDailyGrind />);
    expect(screen.getByRole("img", { name: "Paper airplane with hearts" })).toBeTruthy();
    const img = container.querySelector('img[src="/Newspaper.jpeg"]');
    expect(img.style.objectFit).toBe("contain");
  });

  it("renders BREAKING_NEWS and EDITORIAL_TEXT in full with no clipping", () => {
    mockFetch(() => new Promise(() => {}));
    render(<MobileDailyGrind />);
    for (const text of [BREAKING_NEWS, EDITORIAL_TEXT]) {
      const el = screen.getByText(text);
      expect(el.textContent).toBe(text);
      expect(el.style.getPropertyValue("-webkit-line-clamp") || el.style.webkitLineClamp).toBeFalsy();
      expect(el.style.textOverflow).toBe("");
      expect(el.style.overflow).not.toBe("hidden");
      expect(el.parentElement.style.overflow).toBe("visible");
    }
  });
});

describe("MobileMenu", () => {
  it("renders all four section titles", () => {
    render(<MobileMenu />);
    for (const t of ["Barista's Special", "Behind the Counter", "The Archive", "Secret Menu"]) {
      expect(screen.getByText(t)).toBeTruthy();
    }
  });

  it("renders Archive items as links with the desktop hrefs", () => {
    render(<MobileMenu />);
    const archive = getMenuData(false).find((s) => s.title === "The Archive");
    archive.items.forEach((item, i) => {
      const a = screen.getByText(item).closest("a");
      expect(a.getAttribute("href")).toBe(archive.link[i]);
    });
  });

  it("scrolls vertically in its menu area", () => {
    const { container } = render(<MobileMenu />);
    const scroller = screen.getByText("The Archive").closest(".no-scrollbar");
    expect(scroller.style.overflowY).toBe("auto");
    expect(container.contains(scroller)).toBe(true);
  });

  it("clears a wrong code and hides the input for the right one", () => {
    render(<MobileMenu />);
    const input = screen.getByPlaceholderText("Find the Secret Code");
    fireEvent.change(input, { target: { value: "wrong" } });
    expect(input.value).toBe("wrong");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input.value).toBe("");
    fireEvent.change(input, { target: { value: SECRET_CODE } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.queryByPlaceholderText("Find the Secret Code")).toBeNull();
  });
});

describe("MobileCurrentread", () => {
  it("renders the book link for an https url", () => {
    vi.stubEnv("NEXT_PUBLIC_CURRENT_READ", "https://example.com/book");
    render(<MobileCurrentread />);
    const a = screen.getByLabelText("Open my current read");
    expect(a.getAttribute("href")).toBe("https://example.com/book");
    expect(a.getAttribute("target")).toBe("_blank");
    expect(a.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("does not render the book link for a non-http value", () => {
    vi.stubEnv("NEXT_PUBLIC_CURRENT_READ", "javascript:alert(1)");
    render(<MobileCurrentread />);
    expect(screen.queryByLabelText("Open my current read")).toBeNull();
  });

  it("renders the quote env value as text", () => {
    vi.stubEnv("NEXT_PUBLIC_CURRENT_READ_QUOTE", "Quote A\nQuote B");
    const { container } = render(<MobileCurrentread />);
    expect(container.textContent).toContain("Quote A\nQuote B");
  });
});

describe("MobileJournal", () => {
  const notes = Array.from({ length: 17 }, (_, i) => ({ id: `n${i}`, name: `Note ${i}` }));

  it("loads notes on mount and renders listed and pinned notes", async () => {
    const f = mockFetch(() => jsonRes({ notes }));
    render(<MobileJournal />);
    await screen.findByText("Note 0");
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][0]).toBe("/api/stickyNotes");
    expect(f.mock.calls[0][1]?.method ?? "GET").toBe("GET");
    expect(screen.getByLabelText("Latest sticky notes").querySelectorAll("li")).toHaveLength(15);
    const pinned = screen.getByLabelText("More recent sticky notes, pinned to the board");
    expect(pinned.querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByText("Note 16")).toBeTruthy();
  });

  it("has a fixed form bar and a horizontal scroller", async () => {
    mockFetch(() => jsonRes({ notes: [] }));
    render(<MobileJournal />);
    const bar = screen.getByLabelText("Leave a note").closest("form").parentElement.parentElement;
    expect(bar.style.position).toBe("fixed");
    const scroller = screen.getByAltText("Journal").parentElement.parentElement;
    expect(scroller.style.overflowX).toBe("auto");
  });

  it("posts the typed name (the API trims) with destination and deviceId, then reloads", async () => {
    const f = mockFetch((url, opts) => (opts?.method === "POST" ? jsonRes({ ok: true }) : jsonRes({ notes: [] })));
    render(<MobileJournal />);
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    const input = screen.getByLabelText("Leave a note");
    fireEvent.change(input, { target: { value: "  hello  " } });
    fireEvent.click(screen.getByText("Post"));
    await waitFor(() => expect(f).toHaveBeenCalledTimes(3));
    const post = f.mock.calls[1];
    expect(post[0]).toBe("/api/stickyNotes");
    expect(post[1].method).toBe("POST");
    const body = JSON.parse(post[1].body);
    // Same as desktop: the input is sent as typed and the API trims it.
    expect(body.name).toBe("  hello  ");
    expect(body.destination).toBe("journal");
    expect(typeof body.deviceId).toBe("string");
    expect(body.deviceId.length).toBeGreaterThan(0);
    expect(f.mock.calls[2][0]).toBe("/api/stickyNotes");
  });

  it("shows a message for an empty submit", async () => {
    const f = mockFetch(() => jsonRes({ notes: [] }));
    render(<MobileJournal />);
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByText("Post"));
    expect((await screen.findByRole("alert")).textContent).toBe("Please enter a note.");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("shows an API error message in an alert", async () => {
    const f = mockFetch((url, opts) =>
      opts?.method === "POST" ? jsonRes({ error: "Too many notes." }, false) : jsonRes({ notes: [] }),
    );
    render(<MobileJournal />);
    // Let the initial load finish so its success does not clear the error.
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    await act(async () => {});
    fireEvent.change(screen.getByLabelText("Leave a note"), { target: { value: "hi" } });
    fireEvent.click(screen.getByText("Post"));
    expect((await screen.findByRole("alert")).textContent).toBe("Too many notes.");
  });
});

describe("MobileEntry and MobileCafe (17.14, 17.15)", () => {
  const hrefs = (c) => Array.from(c.querySelectorAll("a")).map((a) => a.getAttribute("href"));

  function stubScrollWidth(width) {
    const spy = vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(width);
    return spy;
  }

  it("MobileEntry shows PortfolioEntry.png and links to /cafe and /dailygrind", () => {
    const { container } = render(<MobileEntry />);
    expect(container.querySelector('img[src="/PortfolioEntry.png"]')).toBeTruthy();
    expect(hrefs(container)).toEqual(["/cafe", "/dailygrind"]);
    expect(screen.getByLabelText("Enter the cafe")).toBeTruthy();
    expect(screen.getByLabelText("Open the Daily Grind")).toBeTruthy();
  });

  it("MobileCafe renders the desktop links at the desktop percentages", () => {
    const { container } = render(<MobileCafe />);
    const want = {
      "/coding": ["30%", "55%", "12%", "13%"],
      "/writing": ["16%", "13%", "5%", "12%"],
      "/contact": ["73%", "82%", "6%", "5%"],
      "/menu": ["44%", "76%", "9%", "4%"],
      "/currentread": ["60%", "37%", "6%", "6%"],
      "/journal": ["60%", "27%", "6%", "6%"],
    };
    expect(hrefs(container)).toEqual(Object.keys(want));
    for (const a of container.querySelectorAll("a")) {
      const s = a.style;
      expect([s.top, s.left, s.width, s.height]).toEqual(want[a.getAttribute("href")]);
      expect(a.getAttribute("aria-label")).toBeTruthy();
    }
  });

  it("MobileCafe secret button toggles the 3SPR3SS0 bubble", () => {
    render(<MobileCafe />);
    const btn = screen.getByLabelText("Show the secret code");
    expect(btn.style.minWidth).toBe("32px");
    expect(screen.queryByText("3SPR3SS0")).toBeNull();
    fireEvent.click(btn);
    expect(screen.getByText("3SPR3SS0")).toBeTruthy();
    fireEvent.click(btn);
    expect(screen.queryByText("3SPR3SS0")).toBeNull();
  });

  it.each([
    ["MobileEntry", MobileEntry, ENTRY_LEFT],
    ["MobileCafe", MobileCafe, CAFE_LEFT],
  ])("%s scrolls to LISTED_LEFT_PERCENT of scrollWidth on mount", async (_name, Page, percent) => {
    const expected = (2000 * percent) / 100;
    const spy = stubScrollWidth(2000);
    try {
      const { container } = render(<Page />);
      const scroller = container.firstChild;
      expect(scroller.scrollLeft).toBe(expected);
      await waitFor(() => expect(scroller.scrollLeft).toBe(expected));
    } finally {
      spy.mockRestore();
    }
  });
});
