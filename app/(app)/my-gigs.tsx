import React from "react";
import { FeatureUnavailable } from "../../src/components/FeatureUnavailable";

export default function MyGigsScreen() {
  return (
    <FeatureUnavailable
      title="Gig management is not connected yet"
      message="The backend has no gig listing or management endpoints. Mock gigs and performance totals are hidden rather than shown as real account data."
    />
  );
}
