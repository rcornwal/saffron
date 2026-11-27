import seed from './demo.json';
import type { FinanceRepository, FinanceSnapshot } from '../domain/types';

const freshSnapshot = (): FinanceSnapshot => JSON.parse(JSON.stringify(seed)) as FinanceSnapshot;

// Local, session-only storage. No network, bank accounts, or financial backend.
export function createLocalFinanceRepository(): FinanceRepository {
  let snapshot = freshSnapshot();
  return {
    readSnapshot: () => snapshot,
    saveSnapshot: (next) => {
      snapshot = next;
    },
    reset: () => {
      snapshot = freshSnapshot();
      return snapshot;
    },
  };
}
