/** "How to read this page": every term the page uses, defined once. */
const TERMS: { term: string; body: string }[] = [
  {
    term: 'Win chance',
    body: 'How often this result would happen if the match were played many times. 60% is not a guarantee; it loses four times in ten.',
  },
  {
    term: 'Clarity',
    body: 'How clear-cut the call is, from toss-up to heavy favourite. It is a reading of the top probability, not a separate opinion.',
  },
  {
    term: 'Expected goals',
    body: 'The average number of goals each side would score over many replays of this exact match. Not a forecast of the score itself.',
  },
  {
    term: 'Likeliest score',
    body: 'The single most probable exact result. Because there are so many possible scores, even the top one usually sits around 10–14%.',
  },
  {
    term: 'Over / under 2.5',
    body: 'Over means three or more goals in total; under means two or fewer. There is no half goal, so there is no push.',
  },
  {
    term: 'Both teams score',
    body: 'The chance that each side scores at least once. The opposite is at least one clean sheet.',
  },
  {
    term: 'Elo',
    body: 'A strength rating built from every result: beat a strong side and you climb a lot, lose to a weak one and you fall a lot.',
  },
  {
    term: 'Market & margin',
    body: 'Bookmaker prices, turned into probabilities. Their built-in profit (the margin) is removed first so they are comparable.',
  },
];

export function Glossary() {
  return (
    <div className="card overflow-hidden">
      <dl className="grid gap-px bg-white/[0.05] sm:grid-cols-2 xl:grid-cols-4">
        {TERMS.map((item) => (
          <div key={item.term} className="bg-[#161c18] px-5 py-4">
            <dt className="text-[13px] font-semibold text-chalk">{item.term}</dt>
            <dd className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{item.body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
