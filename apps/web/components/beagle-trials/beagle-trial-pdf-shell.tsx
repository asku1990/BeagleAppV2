"use client";

import React from "react";
import dynamic from "next/dynamic";

const BeagleTrialPdfCanvasStack = dynamic(
  () =>
    import("./beagle-trial-pdf-canvas-stack").then(
      (module) => module.BeagleTrialPdfCanvasStack,
    ),
  { ssr: false },
);

type BeagleTrialPdfShellItem = {
  trialEntryId: string;
};

type BeagleTrialPdfShellProps = {
  items: BeagleTrialPdfShellItem[];
};

export function BeagleTrialPdfShell({ items }: BeagleTrialPdfShellProps) {
  if (items.length === 0) {
    return <div className="fixed inset-0 z-50 bg-background" />;
  }

  return <BeagleTrialPdfCanvasStack items={items} />;
}
