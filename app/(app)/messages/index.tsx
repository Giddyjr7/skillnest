import React from "react";
import { FeatureUnavailable } from "../../../src/components/FeatureUnavailable";

export default function MessagesScreen() {
  return (
    <FeatureUnavailable
      title="Messaging is not connected yet"
      message="The backend does not expose conversations or message sending. The sample threads are hidden and messages cannot be sent from this screen."
      destination="/orders"
      destinationLabel="View orders"
    />
  );
}
