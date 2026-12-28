import React from "react";
import { Composition, registerRoot } from "remotion";
import { MASTER_VIDEO } from "@winplaybox/video-core/core";
import { StoryDioramaComposition, StoryDioramaSchema, storyDioramaDuration, withNarrationDurations, type StoryDiorama } from "@winplaybox/style-vhs-tapes";
import { resolve } from "./channel";

const DEMO = resolve(1);

const Root: React.FC = () => (
  <Composition
    id="EpicBharatSaga"
    component={StoryDioramaComposition}
    schema={StoryDioramaSchema}
    width={MASTER_VIDEO.width}
    height={MASTER_VIDEO.height}
    fps={MASTER_VIDEO.fps}
    durationInFrames={storyDioramaDuration(DEMO)}
    defaultProps={DEMO}
    calculateMetadata={async ({ props }: { props: StoryDiorama }) => {
      const timed = await withNarrationDurations(props);
      return { durationInFrames: storyDioramaDuration(timed), props: timed };
    }}
  />
);
registerRoot(Root);
