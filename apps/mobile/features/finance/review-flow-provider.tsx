import { reviewEditorClassification, type ReviewEditorDraft } from './review-editor-model';
export { initialReviewEditor, type ReviewEditorDraft } from './review-editor-model';
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { Redirect, useGlobalSearchParams, usePathname } from 'expo-router';
import type { ReviewClassification } from './domain/types';
import { useFinance } from './finance-provider';
import { routes } from '@/lib/navigation/routes';
const Context = createContext<{
  deferred: boolean;
  defer: () => void;
  edits: Record<string, ReviewEditorDraft>;
  setEdit: (id: string, draft: ReviewEditorDraft) => void;
  selectCreated: (id: string, kind: ReviewClassification['kind'], targetId: string) => void;
  clearEdit: (id: string) => void;
} | null>(null);
export function ReviewFlowProvider({ children }: PropsWithChildren) {
  const { data, updateReview } = useFinance();
  const [deferred, setDeferred] = useState(false);
  const [edits, setEdits] = useState<Record<string, ReviewEditorDraft>>({});
  useEffect(() => {
    const ready = Object.entries(edits).filter(
      ([id, draft]) =>
        draft.quickCreate &&
        draft.createdTarget &&
        data.pendingReview?.some((item) => item.id === id),
    );
    if (!ready.length) return;
    for (const [id, draft] of ready) {
      const classification = reviewEditorClassification(
        draft,
        data.pendingReview!.find((item) => item.id === id)!.amountCents,
      );
      if (classification) updateReview({ type: 'save-review-draft', id, classification });
    }
    setEdits((current) => {
      const next = { ...current };
      for (const [id] of ready) delete next[id];
      return next;
    });
  }, [data, edits]);
  return (
    <Context.Provider
      value={{
        deferred,
        defer: () => setDeferred(true),
        edits,
        setEdit: (id, draft) => setEdits((current) => ({ ...current, [id]: draft })),
        clearEdit: (id) =>
          setEdits((current) => {
            const next = { ...current };
            delete next[id];
            return next;
          }),
        selectCreated: (id, kind, targetId) =>
          setEdits((current) => {
            const draft = current[id];
            if (!draft) return current;
            return {
              ...current,
              [id]:
                draft.kind === 'split' && !!draft.newPartKey
                  ? {
                      ...draft,
                      newPartKey: undefined,
                      createdTarget: true,
                      splits: draft.splits.map((row) =>
                        row.key === draft.newPartKey
                          ? { ...row, kind: kind === 'split' ? row.kind : kind, targetId }
                          : row,
                      ),
                    }
                  : { ...draft, kind, targetId, createdTarget: true },
            };
          }),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useReviewFlow() {
  const context = useContext(Context);
  if (!context) throw new Error('ReviewFlowProvider is required');
  return context;
}
export function useReviewPresentation() {
  const { data } = useFinance();
  const { deferred } = useReviewFlow();
  const pathname = usePathname();
  const { reviewFor } = useGlobalSearchParams<{ reviewFor?: string }>();
  const creating = !!reviewFor && !!data.pendingReview?.some((item) => item.id === reviewFor);
  const reviewRoute = pathname === '/review' || pathname.startsWith('/review/');
  return {
    fullScreen: reviewRoute || creating || (!deferred && !!data.pendingReview?.length),
    redirect: !deferred && !!data.pendingReview?.length && !reviewRoute && !creating,
  };
}
export function ReviewEntryGate() {
  const { redirect } = useReviewPresentation();
  return redirect ? <Redirect href={routes.review} /> : null;
}
