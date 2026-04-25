import {Composition} from "remotion";
import {ThreadWatchLaunch} from "./ThreadWatchLaunch.js";
import {ThreadWatchWalkthrough} from "./ThreadWatchWalkthrough.js";

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="ThreadWatchLaunch"
        component={ThreadWatchLaunch}
        durationInFrames={270}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="ThreadWatchWalkthrough"
        component={ThreadWatchWalkthrough}
        durationInFrames={368}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
