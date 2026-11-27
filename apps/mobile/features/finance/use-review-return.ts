import { useLocalSearchParams, useRouter } from 'expo-router';
import { useReviewFlow } from './review-flow-provider';
import { useFinance } from './finance-provider';
import type { ReviewClassification } from './domain/types';
import { routes } from '@/lib/navigation/routes';
export function useReviewReturn() {
  const { reviewFor } = useLocalSearchParams<{ reviewFor?: string }>();
  const { data } = useFinance();
  const flow = useReviewFlow();
  const router = useRouter();
  const id =
    reviewFor && data.pendingReview?.some((item) => item.id === reviewFor) ? reviewFor : undefined;
  return {
    active: !!id,
    cancel: () => {
      if (!id) return false;
      if (flow.edits[id]?.quickCreate) {
        flow.clearEdit(id);
        router.dismissTo(routes.review);
      } else router.dismissTo(routes.editReview(id));
      return true;
    },
    saved: (kind: ReviewClassification['kind'], targetId: string) => {
      if (!id) return false;
      flow.selectCreated(id, kind, targetId);
      router.dismissTo(flow.edits[id]?.quickCreate ? routes.review : routes.editReview(id));
      return true;
    },
  };
}
