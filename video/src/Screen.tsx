import React, { useState } from "react";
import { AbsoluteFill, useCurrentFrame, delayRender, continueRender, cancelRender } from "remotion";
import { page } from "./pages";
const State: React.FC<{ cue: number }> = ({ cue }) => {
  const [handle] = useState(() => delayRender("Rendering product " + cue));
  return (
    <iframe
      title="OnHome"
      style={{ width: 1280, height: 960, border: "none" }}
      srcDoc={page.replace("__CUE__", String(cue))}
      onLoad={(e) => {
        const f = e.currentTarget;
        const wait = () => {
          if (!f.isConnected) return;
          const data = f.contentDocument?.documentElement?.dataset;
          if (data?.failed) return cancelRender(new Error(data.failed));
          if (data?.ready) return continueRender(handle);
          requestAnimationFrame(wait);
        };
        wait();
      }}
    />
  );
};
export const Screen: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <State key={frame} cue={frame} />
    </AbsoluteFill>
  );
};
