import type { FinanceSnapshot } from './types';
import { rootCategories, categoryMembers } from './categories';
import { categorySummary } from './category-metrics';
import { categoryPace, type CategoryPaceLabel } from './category-pace';
import { monthProgress } from './monthly';
export type SpendingPause = { id: string; label: CategoryPaceLabel };
const priority = (label: CategoryPaceLabel) =>
  label === 'Over Budget' ? 3 : label === 'Slow Down' ? 2 : label === 'No Budget' ? 1 : 0;
const paused = (label: CategoryPaceLabel) =>
  label === 'Slow Down' || label === 'Over Budget' || label === 'No Budget';

// Recommendations are additional spending through the cash horizon. Their
// independent monthly, pace and parent caps stop a different scope bypassing a warning.
export function spendingPaceRooms(data: FinanceSnapshot, horizonDate: string) {
  const rooms: Record<string, number> = Object.create(null);
  const blocks: Record<string, SpendingPause | null> = Object.create(null);
  let totalCents = 0;
  const progress = monthProgress(data, horizonDate);
  for (const root of rootCategories(data)) {
    const members = categoryMembers(data, root.id).filter((item) => item.kind === 'flexible');
    if (!members.length) continue;
    const rootStatus = categoryPace(data, root.id)!;
    const rootPause = paused(rootStatus.label) ? { id: root.id, label: rootStatus.label } : null;
    let allocated = 0,
      budget = 0,
      spent = 0,
      reserved = 0,
      dueByHorizon = 0;
    for (const member of members) {
      const own = categorySummary(data, member.id, false)!;
      const status = categoryPace(data, member.id, false)!;
      const ownPause = paused(status.label) ? { id: member.id, label: status.label } : null;
      const pause =
        ownPause && (!rootPause || priority(ownPause.label) >= priority(rootPause.label))
          ? ownPause
          : rootPause;
      const due = own.upcoming
        .filter((item) => item.date <= horizonDate)
        .reduce((sum, item) => sum + item.amountCents, 0);
      const monthlyRoom = Math.max(0, own.budgetCents - own.spentCents - own.committedCents);
      const paceRoom = Math.max(0, Math.floor(own.budgetCents * progress) - own.spentCents - due);
      rooms[member.id] = pause ? 0 : Math.min(monthlyRoom, paceRoom);
      blocks[member.id] = pause;
      allocated += rooms[member.id]!;
      budget += own.budgetCents;
      spent += own.spentCents;
      reserved += own.committedCents;
      dueByHorizon += due;
    }
    const groupPaceRoom = Math.max(0, Math.floor(budget * progress) - spent - dueByHorizon);
    const groupMonthlyRoom = Math.max(0, budget - spent - reserved);
    const groupRoom = rootPause ? 0 : Math.min(allocated, groupPaceRoom, groupMonthlyRoom);
    for (const member of members) rooms[member.id] = Math.min(rooms[member.id]!, groupRoom);
    rooms[root.id] = groupRoom;
    blocks[root.id] = rootPause;
    totalCents += groupRoom;
  }
  return { totalCents, rooms, blocks };
}
