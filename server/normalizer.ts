import { listSemanticEntities } from './memory.ts';
import {
  computeWordBudget,
  decimalToBanglaWords,
  integerToBanglaWords,
  normalizeBanglaBroadcastScriptWithEntities,
  toAsciiDigits,
} from './normalizerCore.ts';

export { computeWordBudget, decimalToBanglaWords, integerToBanglaWords, toAsciiDigits };

export function normalizeBanglaBroadcastScript(rawText: string) {
  const entities = listSemanticEntities();
  return normalizeBanglaBroadcastScriptWithEntities(rawText, entities);
}
