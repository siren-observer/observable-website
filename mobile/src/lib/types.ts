export type Lang = 'zh' | 'en';
export type Priority = 'P0' | 'P1' | 'P2' | 'P3';
export type Run = { from: number; to: number | null };
export type Lane = { name: string; severity: string; v: number[]; runs: Run[]; share: number };
export type Freshness = 'live' | 'old' | 'recording';
export type Cluster = { times: number[]; lanes: Lane[]; at: number; freshness: Freshness };

export type Answer = 'yes' | 'no' | 'soon' | 'proving' | 'unseen' | 'nothing';
export type Say = [string, string];
export type Incident = { id: string; title: string; simulated: boolean; start: number; end: number; look: number; answer: Answer; say: Say };
export type Suspect = { id: string; title: string; t: number; grade: string; gradeName: string; say: { pass: boolean; text: string }[] };
export type PlaceState = { place: string; state: string };
export type Detail = { id: string; title: string; simulated: boolean; at: number; onset: number | null; start: number; end: number;
  say: { over: Say; whose: Say; cause: Say }; places: PlaceState[]; suspects: Suspect[] };
// One strip per place: 0 no result, 1 all succeeded, 2 some failed.
export type Strip = { place: string; cells: number[] };
export type Phone = { calls: { at: number; who: string }[]; answered: { at: number; by: string } | null } | null;
export type Duty = { now: string; next: string } | null;
