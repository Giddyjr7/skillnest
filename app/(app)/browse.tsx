import React from "react";
import { FeatureUnavailable } from "../../src/components/FeatureUnavailable";

export default function BrowseTalentScreen() {
  return (
    <FeatureUnavailable
      title="Talent discovery is not connected yet"
      message="The backend does not currently expose a freelancer directory or talent search API. No sample profiles are shown as live accounts."
      destination="/jobs"
      destinationLabel="View my jobs"
    />
  );
}
