import React from "react";
import { FeatureUnavailable } from "../../../src/components/FeatureUnavailable";

export default function GigDetailScreen() {
  return (
    <FeatureUnavailable
      title="Gig details are not available"
      message="The backend has no gig catalog or order-from-gig endpoint. Sample gig packages, ratings, and checkout actions are no longer shown as live services."
    />
  );
}
