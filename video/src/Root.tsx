import { MyComposition } from "./Demo";
import { Composition } from "remotion";
import { Screen } from "./Screen";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <MyComposition />
      <Composition
        id="Screens"
        width={1280}
        height={1060}
        fps={1}
        durationInFrames={30}
        component={Screen}
      />
    </>
  );
};
