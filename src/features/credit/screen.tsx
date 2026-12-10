// 學分保衛計算機: type 第一次定期考, 第二次定期考 and 平時成績, and see the
// lowest 第三次定期考 score that still passes, as soon as all three are in;
// when none can, 補考見 (the best grade left is 40 or more) or 重補修見.
// The rule and its rounding live in ./model.
import { useState } from 'react';

import { ListScreen, Section, TextBlock, TextFieldRow } from '@/ui';

import {
  formatScore,
  MAKE_UP,
  MAX_SCORE,
  parseScore,
  PASSING,
  thirdExamVerdict,
  type Verdict,
  WEIGHTS,
} from './model';

const FIELDS = [
  { key: 'first', label: '第一次定期考' },
  { key: 'second', label: '第二次定期考' },
  { key: 'regular', label: '平時成績' },
] as const;

type FieldKey = (typeof FIELDS)[number]['key'];

const FORMULA =
  `學期成績 = 第一次定期考 ${WEIGHTS.first}% + 第二次定期考 ${WEIGHTS.second}% + ` +
  `平時成績 ${WEIGHTS.regular}% + 第三次定期考 ${WEIGHTS.third}%，${PASSING} 分及格。`;

function verdictText(verdict: Verdict): { headline: string; detail: string } {
  const earned = `目前成績算進學期成績共 ${formatScore(verdict.earned)} 分`;
  switch (verdict.kind) {
    case 'safe':
      return { headline: '考 0 分也會及格', detail: `${earned}，已經及格，第三次定期考考幾分都不會被當。` };
    case 'needed': {
      const needed = formatScore(verdict.needed);
      return {
        headline: `至少要考 ${needed} 分`,
        detail: `${earned}，第三次定期考考 ${needed} 分，學期成績就會到 ${PASSING} 分。`,
      };
    }
    case 'make-up':
      return {
        headline: '補考見',
        detail:
          `${earned}，第三次定期考就算考 ${MAX_SCORE} 分，學期成績也只有 ${formatScore(verdict.best)} 分。` +
          `至少要考 ${formatScore(verdict.makeUpNeeded)} 分，學期成績到 ${MAKE_UP} 分才能補考，不然就要重補修。`,
      };
    case 'retake':
      return {
        headline: '重補修見',
        detail:
          `${earned}，第三次定期考就算考 ${MAX_SCORE} 分，學期成績也只有 ${formatScore(verdict.best)} 分，` +
          `不到 ${MAKE_UP} 分，不能補考。`,
      };
  }
}

export default function CreditScreen() {
  const [text, setText] = useState<Record<FieldKey, string>>({ first: '', second: '', regular: '' });

  const parsed = {
    first: parseScore(text.first),
    second: parseScore(text.second),
    regular: parseScore(text.regular),
  };
  const invalid = FIELDS.filter((field) => parsed[field.key].kind === 'invalid');
  const { first, second, regular } = parsed;
  const verdict =
    first.kind === 'score' && second.kind === 'score' && regular.kind === 'score'
      ? thirdExamVerdict({ first: first.hundredths, second: second.hundredths, regular: regular.hundredths })
      : null;
  const result = verdict ? verdictText(verdict) : null;

  const footer = invalid.length
    ? `${invalid.map((field) => `「${field.label}」`).join('、')}要是 0 到 ${MAX_SCORE} 的分數，最多兩位小數。`
    : FORMULA;

  return (
    <ListScreen>
      <Section title="目前成績" footer={footer}>
        {FIELDS.map((field) => (
          <TextFieldRow
            key={field.key}
            label={field.label}
            value={text[field.key]}
            onChangeText={(value) => setText((current) => ({ ...current, [field.key]: value }))}
            keyboard="decimal"
            maxLength={6}
            placeholder={`0 到 ${MAX_SCORE}`}
          />
        ))}
      </Section>

      {result ? (
        <Section title="第三次定期考">
          <TextBlock text={result.headline} size="large" />
          <TextBlock text={result.detail} secondary />
        </Section>
      ) : null}
    </ListScreen>
  );
}
