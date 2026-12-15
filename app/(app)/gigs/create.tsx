import React from "react";
import { FeatureUnavailable } from "../../../src/components/FeatureUnavailable";

export default function CreateGigScreen() {
  return (
    <FeatureUnavailable
      title="Gig publishing is not available"
      message="The backend does not currently implement gig creation. This screen no longer presents a local-only form as a published marketplace listing."
    />
  );
}
