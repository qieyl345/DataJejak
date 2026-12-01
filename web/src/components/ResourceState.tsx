import type { ReactNode } from "react";
import type { ApiState } from "@/hooks/useApiData";

export function ResourceState<T>({
  state,
  retry,
  children,
}: {
  state: ApiState<T>;
  retry: () => void;
  children: (data: T) => ReactNode;
}) {
  if (state.status === "loading") {
    return (
      <p className="loading-mark" role="status">
        Loading source index…
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <section className="empty-state" role="alert">
        <p className="empty-title">The source index could not be loaded.</p>
        <p className="subtle">{state.message}</p>
        <button className="action-button" onClick={retry} type="button">
          Try again
        </button>
      </section>
    );
  }

  return children(state.data);
}
