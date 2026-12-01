"use client";

import { useEffect, useState } from "react";

export type ApiState<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

export function useApiData<T>(path: string) {
  const [revision, setRevision] = useState(0);
  const requestKey = `${path}:${revision}`;
  const [result, setResult] = useState<{
    key: string;
    state: ApiState<T>;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(path, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Request failed (${response.status}).`);
        }
        return (await response.json()) as T;
      })
      .then((data) => setResult({ key: requestKey, state: { status: "ready", data } }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        const message =
          error instanceof Error ? error.message : "The request could not be completed.";
        setResult({ key: requestKey, state: { status: "error", message } });
      });

    return () => controller.abort();
  }, [path, requestKey]);

  return {
    state: result?.key === requestKey ? result.state : ({ status: "loading" } as const),
    retry: () => setRevision((value) => value + 1),
  };
}
