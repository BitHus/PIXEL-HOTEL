// Every fc.assert in every test file gets the same fixed seed (a flaky property test is a test nobody trusts).
import fc from 'fast-check';
import { FUZZ_SEED } from './shared/src/fuzz.ts';

fc.configureGlobal({ seed: FUZZ_SEED });
