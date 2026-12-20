import React, { useState } from "react";
import { AbsoluteFill, useCurrentFrame, delayRender, continueRender, cancelRender } from "remotion";
import { page } from "./pages";
const State: React.FC<{ cue: number }> = ({ cue }) => {
  const [handle] = useState(() => delayRender("Rendering product " + cue));
  const phone = [7, 8, 14, 15, 21, 22, 23, 24, 28].includes(cue) || cue >= 30;
  const agenda = [0, 5, 9, 10, 13, 16, 25, 26].includes(cue);
  return (
    <iframe
      title="OnHome"
      style={{
        width: phone ? 390 : 1280,
        height: phone ? 844 : agenda ? 1060 : 960,
        border: "none",
      }}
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
