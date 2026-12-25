import { Component, type ComponentType, createElement, lazy, type ReactNode, Suspense, useState } from "react";
import { Problem, reportProblem } from "@/components/problem";
import { LoadError, reloadIfUpdated } from "./update";

/**
 * Code that is not needed for the first screen (details with the chart, dialogs, other pages)
 * is loaded on first use. `WhenUsed` mounts it the first time `active` is true and keeps it
 * mounted afterwards, so closing animations still play.
 */
// biome-ignore lint/suspicious/noExplicitAny: any props, kept by the return type
export function lazyNamed<M extends Record<K, ComponentType<any>>, K extends keyof M & string>(
  load: () => Promise<M>,
  name: K,
): M[K] {
  let failed = false;
  // React.lazy keeps a failure for good; renew() is for the next try
  const make = () =>
    lazy(async () => {
      try {
        return { default: (await load())[name] };
      } catch (cause) {
        const again = failed;
        failed = true;
        throw new LoadError(
          cause,
          () => {
            current = make();
          },
          again,
        );
      }
    });
  let current = make();
  return ((props: object) => createElement(current as unknown as ComponentType<object>, props)) as unknown as M[K];
}

interface BoundaryProps {
  active: boolean;
  onClose?: () => void;
  children: ReactNode;
}

/**
 * Keeps an error in a dialog or the details away from the rest of the app. With `onClose` the part
 * is closed and a message says why; without, the message takes its place.
 */
class Boundary extends Component<BoundaryProps, { error?: unknown; active: boolean }> {
  override state: { error?: unknown; active: boolean } = { active: this.props.active };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: { error?: unknown; active: boolean }) {
    // opened again: another try
    const again = props.active && !state.active;
    return { active: props.active, error: again ? undefined : state.error };
  }

  override componentDidCatch(error: unknown) {
    if (error instanceof LoadError) error.renew();
    const { onClose } = this.props;
    if (!onClose) return;
    // before closing: what the part was opened with (files, links) counts as something to lose
    const reloading = reloadIfUpdated(error);
    onClose();
    void reportProblem(error, reloading);
  }

  override render() {
    const { error } = this.state;
    if (error === undefined) return this.props.children;
    if (this.props.onClose) return null;
    return <Problem error={error} onRetry={() => this.setState({ error: undefined })} />;
  }
}

export function WhenUsed({ active, onClose, children }: BoundaryProps) {
  const [used, setUsed] = useState(active);
  if (active && !used) setUsed(true);
  if (!used && !active) return null;
  return (
    <Boundary active={active} onClose={onClose}>
      <Suspense fallback={null}>{children}</Suspense>
    </Boundary>
  );
}
