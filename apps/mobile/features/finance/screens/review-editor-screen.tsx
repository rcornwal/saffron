import { destinationFromTarget } from '../domain/review-parts';
import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { FormActions } from '@/components/ui/form-actions';
import { money, dateLabel } from '@/lib/format';
import { parseMoney } from '@/lib/money-input';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { useReviewFlow } from '../review-flow-provider';
import {
  initialReviewEditor,
  reviewEditorClassification,
  splitEditorValidAmounts,
  updateReviewEditorPart,
  type ReviewEditorDraft,
  type ReviewEditorPart,
} from '../review-editor-model';
import type { ReviewClassification, ReviewDestination } from '../domain/types';
import { savingsMovement, validateReview } from '../domain/review';
import { CategoryPicker } from '../components/category-picker';
import { TextLink } from '../components/finance-ui';
import { ReviewAllocationCard } from '../components/review-allocation-card';
import { ReviewDestinationField } from '../components/review-destination-field';
import {
  createDestinationRoute,
  editDestinationRoute,
  reviewDestinationOptions,
  reviewTypeOptions,
} from '../components/review-options';
export default function ReviewEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, updateReview } = useFinance();
  const flow = useReviewFlow();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const item = data.pendingReview?.find((item) => item.id === id);
  if (!item)
    return (
      <Screen title="Transaction already reviewed" onBack={() => router.dismissTo(routes.review)}>
        <TextLink href={routes.review}>Back to review</TextLink>
      </Screen>
    );
  const draft = flow.edits[id] ?? initialReviewEditor(item);
  const isSplit = draft.kind === 'split';
  const singleKind = draft.kind === 'split' ? 'category' : draft.kind;
  const setDraft = (next: ReviewEditorDraft) => {
    flow.setEdit(id, next);
    setError(null);
  };
  const difference =
    item.amountCents -
    draft.splits.reduce((total, part) => total + (parseMoney(part.amount) ?? 0), 0);
  const classification = reviewEditorClassification(draft, item.amountCents);
  const amountsValid = splitEditorValidAmounts(draft, item.amountCents);
  const splitError = isSplit && amountsValid ? validateReview(data, id, classification) : null;
  const splitValid = !isSplit || (amountsValid && !splitError);
  const kindOptions = [
    ...reviewTypeOptions(item.direction),
    { value: 'split', label: 'Split transaction', icon: 'split', tone: 'purple' as const },
  ];
  function updatePart(next: ReviewEditorPart) {
    setDraft(updateReviewEditorPart(draft, next, item!.amountCents));
  }
  function create(part?: ReviewEditorPart) {
    const kind = part?.kind ?? (draft.kind === 'split' ? 'category' : draft.kind);
    setDraft({ ...draft, newPartKey: part?.key });
    router.push(routes.reviewCreate(createDestinationRoute(kind), id));
  }
  function save() {
    if (!splitValid) return;
    const message = updateReview({ type: 'save-review-draft', id, classification });
    setError(message);
    if (!message) {
      flow.clearEdit(id);
      router.dismissTo(routes.review);
    }
  }
  function editSource() {
    setDraft({ ...draft, newPartKey: undefined });
    router.push(routes.reviewCreate(editDestinationRoute(singleKind, draft.targetId), id));
  }
  function cancel() {
    flow.clearEdit(id);
    router.dismissTo(routes.review);
  }
  return (
    <Screen title={isSplit ? 'Split transaction' : 'Edit transaction'} onBack={cancel}>
      <Card className="w-full max-w-xl gap-2 p-6">
        <Text className="text-lg font-semibold">{item.name}</Text>
        <View className="flex-row flex-wrap justify-between gap-2">
          <Text className="text-sm text-muted-foreground">
            {dateLabel(item.date)} · {item.account}
          </Text>
          <Text className="text-base font-semibold tabular-nums">
            {item.direction === 'credit' ? '+' : ''}
            {money(item.amountCents)}
          </Text>
        </View>
      </Card>
      {isSplit ? (
        <>
          {draft.splits.map((part, index) => (
            <ReviewAllocationCard
              key={part.key}
              part={part}
              index={index}
              totalCents={item.amountCents}
              data={data}
              item={item}
              onChange={updatePart}
              onRemove={
                draft.splits.length > 1
                  ? () =>
                      setDraft({
                        ...draft,
                        splits: draft.splits.filter((entry) => entry.key !== part.key),
                      })
                  : undefined
              }
              onCreate={() => create(part)}
            />
          ))}
          <Button
            variant="outline"
            className="self-start"
            onPress={() =>
              setDraft({
                ...draft,
                splits: [
                  ...draft.splits,
                  {
                    key: `split-${Date.now()}-${draft.splits.length}`,
                    kind: item.direction === 'credit' ? 'income' : 'category',
                    targetId: '',
                    amount: (Math.max(0, difference) / 100).toFixed(2),
                  },
                ],
              })
            }
          >
            <Text>Add Category</Text>
          </Button>
          {difference !== 0 && (
            <Text className="text-sm text-muted-foreground" accessibilityLiveRegion="polite">
              {difference > 0
                ? `${money(difference)} left to assign`
                : `${money(-difference)} over the transaction total`}
            </Text>
          )}
        </>
      ) : (
        <Card className="w-full max-w-xl gap-6 p-6">
          <View className="gap-2">
            <Text className="text-sm font-medium">Transaction type</Text>
            <CategoryPicker
              label="Transaction type"
              value={draft.kind}
              options={kindOptions}
              onChange={(kind) => {
                if (kind === 'split') {
                  setDraft({
                    ...initialReviewEditor({
                      ...item,
                      draft: destinationFromTarget(singleKind, draft.targetId),
                    }),
                    kind: 'split',
                  });
                  return;
                }
                setDraft({
                  ...draft,
                  kind: kind as ReviewClassification['kind'],
                  targetId:
                    reviewDestinationOptions(data, kind as ReviewDestination['kind'])[0]?.value ??
                    '',
                });
              }}
            />
          </View>
          {draft.kind === 'savings' ? (
            <Text className="text-sm leading-6 text-muted-foreground">
              {savingsMovement(item) > 0
                ? 'This deposit will increase your savings funds using your distribution.'
                : 'This withdrawal will reduce your funds using your savings distribution.'}
            </Text>
          ) : (
            <ReviewDestinationField
              data={data}
              kind={singleKind}
              value={draft.targetId}
              onChange={(targetId) => setDraft({ ...draft, targetId })}
              onCreate={() => create()}
              onEditSource={() => editSource()}
            />
          )}
        </Card>
      )}
      {(error || splitError) && (
        <Text role="alert" className="text-sm text-destructive">
          {error || splitError}
        </Text>
      )}
      <FormActions onCancel={cancel} onSave={save} disabled={!splitValid} />
    </Screen>
  );
}
