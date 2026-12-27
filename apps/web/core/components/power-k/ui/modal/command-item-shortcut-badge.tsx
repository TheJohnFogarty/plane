/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { formatShortcutForDisplay } from "./shortcut-format";
import React from "react";

export function ShortcutBadge({ shortcut }: { shortcut: string | undefined }) {
  if (!shortcut) return null;

  const formatted = formatShortcutForDisplay(shortcut);
  if (!formatted) return null;

  const shortcutParts = formatted.split("").map((char, index) => ({
    char,
    id: `shortcut-${char}-${index}`,
  }));

  return (
    <div className="pointer-events-none inline-flex shrink-0 items-center gap-1 font-medium select-none">
      {shortcutParts.map((part) => (
        <React.Fragment key={part.id}>
          <kbd className="inline-flex h-5 items-center justify-center rounded-sm border border-strong bg-surface-1 px-1.5 font-code text-10 font-medium text-tertiary">
            {part.char.toUpperCase()}
          </kbd>
        </React.Fragment>
      ))}
    </div>
  );
}

export function KeySequenceBadge({ sequence }: { sequence: string | undefined }) {
  if (!sequence) return null;

  const sequenceParts = sequence.split("").map((char, index) => ({
    char,
    id: `sequence-${char}-${index}`,
    isLast: index === sequence.length - 1,
  }));

  return (
    <div className="pointer-events-none inline-flex shrink-0 items-center gap-1 font-medium select-none">
      {sequenceParts.map((part) => (
        <React.Fragment key={part.id}>
          <kbd className="inline-flex h-5 items-center justify-center rounded-sm border border-strong bg-surface-1 px-1.5 font-code text-10 font-medium text-tertiary">
            {part.char.toUpperCase()}
          </kbd>
          {!part.isLast && <span className="text-10 text-placeholder">then</span>}
        </React.Fragment>
      ))}
    </div>
  );
}
