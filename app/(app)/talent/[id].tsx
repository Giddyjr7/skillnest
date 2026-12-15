import React from "react";
import { FeatureUnavailable } from "../../../src/components/FeatureUnavailable";

export default function TalentProfileScreen() {
  return (
    <FeatureUnavailable
      title="Talent profiles are not available"
      message="The backend has no freelancer profile lookup endpoint. Profile data and actions from the old sample screen are not presented as real."
      destination="/jobs"
      destinationLabel="View my jobs"
    />
  );
}
