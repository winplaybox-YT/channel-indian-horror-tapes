import { fitScenes, qaAudio, qaVoice, type Clip } from "../src/voice";

const scenes = [{ seconds: 6 }, { seconds: 8 }, { seconds: 4 }];

test("a scene stretches to its clip plus a breath and never shrinks", () => {
  expect(fitScenes(scenes, [7.33, 2, undefined])).toEqual([{ seconds: 7.7 }, { seconds: 8 }, { seconds: 4 }]);
  expect(fitScenes(scenes, [7.33], 0.6)[0]).toEqual({ seconds: 7.9 });
});

test("every line needs an audible clip", () => {
  const lines = [{ file: "scene-1.wav", text: "a" }, { file: "scene-2.wav", text: "b" }];
  const clip = (file: string, dur = 2, meanDb = -18): Clip => ({ file, dur, meanDb });
  expect(qaVoice(lines, [clip("scene-1.wav"), clip("scene-2.wav")])).toEqual([]);
  expect(qaVoice(lines, [clip("scene-1.wav", 0.1)])).toHaveLength(2);
  expect(qaVoice(lines, [clip("scene-1.wav"), clip("scene-2.wav", 2, -80)])[0]).toMatch(/silent/);
});

test("the rendered video needs a non-silent aac track", () => {
  expect(qaAudio(["aac"], -20)).toEqual([]);
  expect(qaAudio([], null)[0]).toMatch(/audio codec/);
  expect(qaAudio(["aac"], -90)[0]).toMatch(/silent/);
});
