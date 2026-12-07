import React from "react";
import { Composition } from "remotion";
import { TyphoonShort, TYPHOON_FRAMES } from "./videos/typhoon/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="TyphoonShort" component={TyphoonShort} durationInFrames={TYPHOON_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
