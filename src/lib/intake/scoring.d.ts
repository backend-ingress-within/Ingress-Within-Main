import type { DerivedScoreResult } from './scoringTypes';

declare module './scoring.cjs' {
  const api: {
    computeDerived: (answers: Record<string, any>) => DerivedScoreResult;
    triageOf: (answers: Record<string, any>) => {
      tier: 'routine' | 'review' | 'urgent';
      reasons: string[];
      abuse: boolean;
      others: boolean;
      answered: boolean;
    };
    snapshotOf: (answers: Record<string, any>) => {
      rows: Array<{ k: string; v: string }>;
      levelText: string;
      derived: DerivedScoreResult;
    };
    _Component: new () => any;
  };
  export default api;
}
