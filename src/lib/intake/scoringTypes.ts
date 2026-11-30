export interface DerivedScoreResult {
  tier: 'routine' | 'review' | 'urgent';
  reasons: string[];
  level: 'none' | 'mild' | 'moderate' | 'high' | 'review' | 'urgent';
  levelText: string;
  distress: number | null;
  phq9: number | null;
  phq9Band: string | null;
  gad7: number | null;
  gad7Band: string | null;
  phqAnswered: number;
  gadAnswered: number;
  maxSeverity: number;
  areasHigh: number;
  areasCantCope: number;
  callRequested: boolean;
  abuse: boolean;
  others: boolean;
}
