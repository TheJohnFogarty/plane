/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useLayoutEffect, useRef } from "react";

type ScriptProps = {
  src?: string;
  id?: string;
  strategy?: "beforeInteractive" | "afterInteractive" | "lazyOnload" | "worker";
  onLoad?: () => void;
  onError?: () => void;
  children?: string;
  defer?: boolean;
  [key: string]: any;
};

// Minimal shim for next/script that creates a script tag
function Script({ src, id, strategy: _strategy, onLoad, onError, children, ...rest }: ScriptProps) {
  const callbacks = useRef({ onLoad, onError });
  useLayoutEffect(() => {
    callbacks.current = { onLoad, onError };
  }, [onLoad, onError]);
  const attributes = JSON.stringify(Object.entries(rest).map(([key, value]) => [key, String(value)]));

  useEffect(() => {
    const scriptAttributes: [string, string][] = JSON.parse(attributes);
    if (src) {
      const script = document.createElement("script");
      if (id) script.id = id;
      script.src = src;
      const handleLoad = () => callbacks.current.onLoad?.();
      const handleError = () => callbacks.current.onError?.();
      script.addEventListener("load", handleLoad);
      script.addEventListener("error", handleError);
      scriptAttributes.forEach(([key, value]) => script.setAttribute(key, value));
      document.body.appendChild(script);

      return () => {
        script.removeEventListener("load", handleLoad);
        script.removeEventListener("error", handleError);
        if (script.parentNode) {
          document.body.removeChild(script);
        }
      };
    } else if (children) {
      const script = document.createElement("script");
      if (id) script.id = id;
      script.textContent = children;
      scriptAttributes.forEach(([key, value]) => script.setAttribute(key, value));
      document.body.appendChild(script);

      return () => {
        if (script.parentNode) {
          document.body.removeChild(script);
        }
      };
    }
  }, [src, id, children, attributes]);

  return null;
}

export default Script;
