import golden from "./golden/posts.json";
import { horrorTapeCount } from "../content/indian-horror-tapes/tapes";
import { CHANNEL, meta, resolve, voice } from "../src/channel";
import { dateOfPost, postNumber, slotOfPost, slotTimeISO, TAPE_COUNT } from "../src/schedule";
import { voiceArgs } from "../src/voice";

// Needs the private packages. Golden data: every value the live repo produced for posts 1-60, or the error it threw
// for the posts it has no tape for.
describe("channel parity with Winplaybox/Remotion (posts 1-60)", () => {
  it("has the same number of written tapes and the same narrator", () => {
    expect(horrorTapeCount()).toBe(TAPE_COUNT);
    expect(golden.posts.filter((p) => !("error" in p))).toHaveLength(TAPE_COUNT);
    expect(voiceArgs()).toEqual(golden.voiceArgs);
  });

  it.each(golden.posts.map((p) => [p.n, p] as const))("post %i", (n, p) => {
    expect(postNumber(p.date, p.slot)).toBe(n);
    expect(dateOfPost(n)).toBe(p.date);
    expect(slotOfPost(n)).toBe(p.slot);
    expect(slotTimeISO(p.date, CHANNEL.slots[p.slot]!)).toBe(p.publishAt);
    if ("error" in p) {
      for (const f of [meta, resolve, voice]) expect(() => f(n)).toThrow(new Error(p.error));
      return;
    }
    expect(meta(n)).toEqual(p.meta);
    expect(resolve(n)).toEqual(p.props);
    expect(voice(n)).toEqual(p.voice);
  });
});
