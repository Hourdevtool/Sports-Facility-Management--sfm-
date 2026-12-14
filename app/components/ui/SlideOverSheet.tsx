"use client";

import * as React from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/app/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface SlideOverSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onCloseComplete?: () => void;
  readonly title: string;
  readonly description?: string;
  readonly children: React.ReactNode;
  readonly className?: string;
}

export function SlideOverSheet({
  open,
  onClose,
  onCloseComplete,
  title,
  description,
  children,
  className,
}: SlideOverSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) {
          onCloseComplete?.();
        }
      }}
    >
      <SheetContent
        side="right"
        className={cn("p-0", className)}
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description ? (
            <SheetDescription>{description}</SheetDescription>
          ) : null}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

export default SlideOverSheet;
