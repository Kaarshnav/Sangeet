import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  IncomingFile,
  IncomingFilesSource,
} from '../domain/ports/ImportStorage';
import {
  resultMessage,
  type DuplicateChoice,
  type DuplicateChoices,
  type ImportPlan,
  type ImportProgress,
  type ImportService,
} from '../domain/services/ImportService';

export type ImportStep =
  | { kind: 'idle' }
  | { kind: 'confirm'; plan: ImportPlan }
  | {
      kind: 'duplicate';
      plan: ImportPlan;
      /** File ids of the duplicates, asked one at a time. */
      dupIds: string[];
      index: number;
      choices: Record<string, DuplicateChoice>;
    }
  | { kind: 'progress'; progress: ImportProgress }
  | { kind: 'error'; message: string };

export const TOAST_MS = 4000;

/**
 * The import flow (E02-REQ-29 to 42): received files, sheet steps, progress and
 * the result toast. Batches that arrive meanwhile wait for the current one.
 * `onAdded` runs when songs were added, to request a scan.
 */
export function useImport(
  importer: ImportService | undefined,
  incoming: IncomingFilesSource | undefined,
  onAdded: () => void,
) {
  const [step, setStep] = useState<ImportStep>({ kind: 'idle' });
  const [toast, setToast] = useState<string | null>(null);
  const queue = useRef<IncomingFile[][]>([]);
  const busy = useRef(false);
  const live = useRef(true);
  const onAddedRef = useRef(onAdded);
  onAddedRef.current = onAdded;

  const next = useCallback(async () => {
    if (!importer || busy.current) {
      return;
    }
    const batch = queue.current.shift();
    if (!batch) {
      return;
    }
    busy.current = true;
    try {
      const plan = await importer.classify(batch);
      live.current && setStep({ kind: 'confirm', plan });
    } catch {
      live.current &&
        setStep({ kind: 'error', message: "Couldn't read these files." });
    }
  }, [importer]);

  const finish = useCallback(() => {
    busy.current = false;
    setStep({ kind: 'idle' });
    next();
  }, [next]);

  useEffect(() => {
    live.current = true;
    if (!importer || !incoming) {
      return;
    }
    const enqueue = (files: IncomingFile[]) => {
      if (files.length > 0) {
        queue.current.push(files);
        next();
      }
    };
    const unsubscribe = incoming.subscribe(enqueue);
    incoming.takePending().then(enqueue, () => {});
    return () => {
      live.current = false;
      unsubscribe();
    };
  }, [importer, incoming, next]);

  useEffect(() => {
    if (toast === null) {
      return;
    }
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const run = useCallback(
    async (plan: ImportPlan, choices: DuplicateChoices) => {
      if (!importer) {
        return;
      }
      setStep({ kind: 'progress', progress: { done: 0, total: 0 } });
      try {
        const result = await importer.run(plan, choices, progress => {
          live.current && setStep({ kind: 'progress', progress });
        });
        if (result.added > 0) {
          onAddedRef.current();
        }
        if (!live.current) {
          return;
        }
        if (result.storageFull) {
          setStep({ kind: 'error', message: resultMessage(result) });
          return;
        }
        setToast(resultMessage(result));
      } catch {
        // Keep the received files: nothing is known to be finished.
        if (live.current) {
          setStep({ kind: 'error', message: "Couldn't add these songs." });
        }
        return;
      }
      finish();
    },
    [importer, finish],
  );

  const cancel = useCallback(() => {
    if (step.kind === 'confirm' || step.kind === 'duplicate') {
      importer?.cancel(step.plan);
    }
    finish();
  }, [importer, step, finish]);

  const add = useCallback(() => {
    if (step.kind !== 'confirm') {
      return;
    }
    const dupIds = step.plan.items
      .filter(i => i.supported && i.duplicate)
      .map(i => i.file.id);
    if (dupIds.length === 0) {
      run(step.plan, {});
    } else {
      setStep({
        kind: 'duplicate',
        plan: step.plan,
        dupIds,
        index: 0,
        choices: {},
      });
    }
  }, [step, run]);

  const choose = useCallback(
    (choice: DuplicateChoice, applyToAll: boolean) => {
      if (step.kind !== 'duplicate') {
        return;
      }
      if (applyToAll) {
        run(step.plan, { all: choice, perFile: step.choices });
        return;
      }
      const choices = { ...step.choices, [step.dupIds[step.index]]: choice };
      if (step.index + 1 < step.dupIds.length) {
        setStep({ ...step, index: step.index + 1, choices });
      } else {
        run(step.plan, { perFile: choices });
      }
    },
    [step, run],
  );

  return { step, toast, add, cancel, choose, dismiss: finish };
}
