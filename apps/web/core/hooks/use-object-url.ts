/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useState } from "react";

/** Own a preview URL for the committed file, releasing it on replacement or unmount. */
export function useObjectURL(file: Blob | null | undefined): string | undefined {
  const [preview, setPreview] = useState<{ file: Blob; url: string }>();

  useEffect(() => {
    if (!file) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return preview?.file === file ? preview?.url : undefined;
}
