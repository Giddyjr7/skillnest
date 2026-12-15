import React from "react";
import { FeatureUnavailable } from "../../../src/components/FeatureUnavailable";

export default function MessageThreadScreen() {
  return (
    <FeatureUnavailable
      title="This conversation is not available"
      message="The backend has no conversation or message APIs. Sample message history is not treated as an actual conversation."
      destination="/orders"
      destinationLabel="View orders"
    />
  );
}
