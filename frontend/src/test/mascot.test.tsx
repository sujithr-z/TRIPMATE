import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Mascot, MoodBadge } from "@/components/Mascot";

describe("Mascot", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("shows the bear for the current mood", () => {
    render(<Mascot mood="thinking" />);

    expect(screen.getByRole("img", { name: /thinking/i })).toBeInTheDocument();
  });

  it("uses the alt text it is given", () => {
    render(<Mascot alt="TripMate is celebrating" mood="celebrate" />);

    expect(screen.getByRole("img", { name: "TripMate is celebrating" })).toBeInTheDocument();
  });

  it("reacts to a tap with a line of chat that goes away by itself", () => {
    render(<Mascot mood="idle" />);
    expect(screen.queryByRole("status")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /say hi/i }));
    expect(screen.getByRole("status")).toHaveTextContent("Hehe, that tickles!");

    act(() => {
      vi.advanceTimersByTime(2400);
    });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says the next line on the next tap", () => {
    render(<Mascot mood="idle" />);
    const button = screen.getByRole("button", { name: /say hi/i });

    fireEvent.click(button);
    fireEvent.click(button);

    expect(screen.getByRole("status")).toHaveTextContent("Where to next?");
  });

  it("tells the page when it is tapped", () => {
    const onPoke = vi.fn();
    render(<Mascot onPoke={onPoke} />);

    fireEvent.click(screen.getByRole("button", { name: /say hi/i }));

    expect(onPoke).toHaveBeenCalledTimes(1);
  });

  it("stays quiet when chat is turned off", () => {
    render(<Mascot quips={false} />);

    fireEvent.click(screen.getByRole("button", { name: /say hi/i }));

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("is only a picture when it is not interactive", () => {
    render(<Mascot interactive={false} mood="thinking" />);

    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("MoodBadge", () => {
  afterEach(cleanup);

  it("shows nothing for an idle bear", () => {
    const { container } = render(<MoodBadge mood="idle" />);

    expect(container).toBeEmptyDOMElement();
  });

  it("shows a badge for every other mood", () => {
    for (const mood of ["curious", "listening", "thinking", "happy", "celebrate", "worried", "surprised"] as const) {
      const { container, unmount } = render(<MoodBadge mood={mood} />);
      expect(container.querySelector(`[data-mood="${mood}"]`)).not.toBeNull();
      unmount();
    }
  });
});
