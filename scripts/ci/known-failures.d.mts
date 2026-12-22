export interface KnownFailures {
  readonly fileErrors: Readonly<Record<string, readonly string[]>>;
  readonly tests: Readonly<Record<string, readonly string[]>>;
}
export interface TestOutcome {
  readonly version: 1;
  readonly reason: string;
  readonly unhandledErrors: readonly string[];
  readonly files: readonly {
    readonly name: string;
    readonly state: string;
    readonly errorScopes: readonly string[];
    readonly tests: readonly (readonly [name: string, state: string])[];
  }[];
}
export const KNOWN_FAILURES_PATH: string;
export function parseKnownFailures(value: unknown): KnownFailures;
export function parseTestOutcome(value: unknown): TestOutcome;
export function normalizeTestName(name: string, root?: string): string;
export function judgeTestOutcome(input: {
  readonly outcome: TestOutcome | undefined;
  readonly known: KnownFailures;
  readonly exitCode?: number | string;
  readonly coverageFailed?: boolean;
  readonly root?: string;
  readonly exists?: (file: string) => boolean;
}): {
  readonly ok: boolean;
  readonly problems: readonly string[];
  readonly stale: readonly string[];
  readonly knownTests: number;
  readonly knownFileErrors: number;
};
export function updateKnownFailures(input: {
  readonly outcomes: readonly TestOutcome[];
  readonly known: KnownFailures;
  readonly allowAdditions?: boolean;
  readonly root?: string;
  readonly exists?: (file: string) => boolean;
}): {
  readonly known: KnownFailures;
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly refused: readonly string[];
};
export function serializeKnownFailures(known: KnownFailures): string;
