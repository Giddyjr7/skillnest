import React from "react";
import { FeatureUnavailable } from "../../src/components/FeatureUnavailable";

export default function SavedItemsScreen() {
  return (
    <FeatureUnavailable
      title="Saved items are not synchronized"
      message="There is no saved-items API in the backend. Previously displayed saved gigs and talent were local mock state and are not represented as persistent account data."
      destination="/jobs"
      destinationLabel="View my jobs"
    />
  );
}
