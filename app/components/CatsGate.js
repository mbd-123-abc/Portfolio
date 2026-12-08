"use client";

import { Component, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { isUnlocked, subscribe } from "../../lib/cats/catsState";

// Loaded only after the unlock flag is set, so locked visitors download no cat code.
const CatLayer = dynamic(() => import("./cats/CatLayer"), {
  ssr: false,
  loading: () => null,
});

// Renders nothing if the dynamic import or any cat code throws.
class CatsErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {}

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const getServerSnapshot = () => false;

export default function CatsGate() {
  const unlocked = useSyncExternalStore(subscribe, isUnlocked, getServerSnapshot);
  if (!unlocked) return null;
  return (
    <CatsErrorBoundary>
      <CatLayer />
    </CatsErrorBoundary>
  );
}
