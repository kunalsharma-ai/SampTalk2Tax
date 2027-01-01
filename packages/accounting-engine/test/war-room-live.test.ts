import { describe, expect, it } from "vitest";
import {
  checkScenarioBrief,
  liveAction,
  presentPeople,
  roomChanges,
  roomFingerprint,
  type RoomState,
} from "../src";

const now = new Date("2027-01-01T10:00:00Z");
const at = (s: number) => new Date(now.getTime() - s * 1000);
const names = { a: "Asha", b: "Bilal", c: "Chen" };

describe("presence", () => {
  it("lists people seen within the window, editors first, and marks who is asking", () => {
    const people = presentPeople(
      [
        { userId: "a", seenAt: at(5), editing: false, since: at(300) },
        { userId: "b", seenAt: at(10), editing: true, since: at(60) },
        { userId: "c", seenAt: at(41), editing: true, since: at(600) },
      ],
      names,
      now,
      "a",
    );
    expect(people.map((p) => [p.name, p.editing, p.self])).toEqual([
      ["Bilal", true, false],
      ["Asha", false, true],
    ]);
  });
});

describe("room changes", () => {
  const base: RoomState = {
    version: 3,
    status: "DRAFT",
    updatedById: "a",
    notes: [
      { id: "n1", authorId: "a", resolved: false },
      { id: "n2", authorId: "b", resolved: true },
    ],
  };

  it("gives the same fingerprint for the same room, whatever the note order, and a new one after any change", () => {
    const same = { ...base, notes: [...base.notes].reverse() };
    expect(roomFingerprint(same)).toBe(roomFingerprint(base));
    expect(roomFingerprint({ ...base, version: 4 })).not.toBe(
      roomFingerprint(base),
    );
    expect(
      roomFingerprint({
        ...base,
        notes: [{ ...base.notes[0]!, resolved: true }, base.notes[1]!],
      }),
    ).not.toBe(roomFingerprint(base));
    expect(roomFingerprint({ ...base, status: "SUBMITTED" })).not.toBe(
      roomFingerprint(base),
    );
  });

  it("says what others changed, in words", () => {
    const after: RoomState = {
      version: 4,
      status: "SUBMITTED",
      updatedById: "b",
      notes: [
        { id: "n1", authorId: "a", resolved: true },
        { id: "n2", authorId: "b", resolved: false },
        { id: "n3", authorId: "c", resolved: false },
        { id: "n4", authorId: "c", resolved: false },
      ],
    };
    expect(roomChanges(base, after, names).map((c) => c.text)).toEqual([
      "Bilal saved version 4",
      "The scenario is now waiting for approval",
      "Chen added 2 notes",
      "1 note resolved",
      "1 note opened again",
    ]);
    expect(
      roomChanges(
        base,
        { ...base, version: 6, updatedById: "c", notes: [base.notes[1]!] },
        names,
      ).map((c) => c.text),
    ).toEqual([
      "3 new versions saved, the latest (version 6) by Chen",
      "1 note deleted",
    ]);
    expect(roomChanges(base, base, names)).toEqual([]);
    // The person's own save and notes are not news to them.
    expect(
      roomChanges(base, { ...after, updatedById: "c" }, names, "c").map(
        (c) => c.text,
      ),
    ).toEqual([
      "The scenario is now waiting for approval",
      "1 note resolved",
      "1 note opened again",
    ]);
  });

  it("refreshes at once unless a new version or status would replace unsaved edits", () => {
    const notes = roomChanges(
      base,
      {
        ...base,
        notes: [...base.notes, { id: "n9", authorId: "b", resolved: false }],
      },
      names,
    );
    const version = roomChanges(base, { ...base, version: 4 }, names);
    expect(liveAction([], true)).toBe("NONE");
    expect(liveAction(notes, true)).toBe("REFRESH");
    expect(liveAction(version, false)).toBe("REFRESH");
    expect(liveAction(version, true)).toBe("ASK");
  });
});

describe("written briefs", () => {
  const facts =
    "With the changes: net profit over the period INR -1100000.00; cash at the end INR 250000.00. Tested effect: net profit INR 40000.00.";
  it("keeps parts that quote only figures in the facts and drops the rest, with the reason", () => {
    const b = checkScenarioBrief(
      {
        summary:
          "The plan loses INR 1100000.00 over the period and ends with INR 250000.00 in cash.",
        recommendations: [
          {
            text: "Arrange funding first; the tested loan keeps cash positive.",
            suggestion: "FUND_GAP",
          },
          {
            text: "Raise prices by 17%, which adds INR 90000.",
            suggestion: "PRICE_RISE",
          },
          { text: "Collect sooner.", suggestion: "MADE_UP" },
        ],
        risks: ["Cash is tight in the last months.", "Revenue may fall 30%."],
      },
      facts,
      ["FUND_GAP", "PRICE_RISE"],
    );
    expect(b.summary).toContain("1100000.00");
    expect(b.recommendations).toEqual([
      {
        text: "Arrange funding first; the tested loan keeps cash positive.",
        suggestion: "FUND_GAP",
      },
      { text: "Collect sooner.", suggestion: null },
    ]);
    expect(b.risks).toEqual(["Cash is tight in the last months."]);
    expect(b.issues).toEqual([
      "Recommendation 2 quoted numbers not in the scenario (17, 90000), so it was left out",
      "Risk 2 quoted numbers not in the scenario (30), so it was left out",
    ]);
  });

  it("reports a missing or unusable summary", () => {
    expect(checkScenarioBrief({}, facts, []).issues).toEqual([
      "The AI wrote no summary",
    ]);
    expect(
      checkScenarioBrief({ summary: "Profit is INR 555." }, facts, []).summary,
    ).toBe("");
  });
});
