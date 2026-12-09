/** AI Coach seam.
 *
 *  A conversational explainer needs a paid LLM API, which v1 does not have.
 *  The interface is here so the feature can be added without reshaping the UI:
 *  implement `AICoachProvider`, register it, and the card stops saying
 *  "coming soon". */

import type { Match, Prediction } from '../types';

export interface CoachQuestion {
  text: string;
  match?: Match;
  prediction?: Prediction;
}

export interface CoachAnswer {
  text: string;
  /** Short citations back to the model's own factors. */
  basedOn: string[];
}

export interface AICoachProvider {
  readonly name: string;
  readonly available: boolean;
  ask(question: CoachQuestion): Promise<CoachAnswer>;
}

/** The provider in force while no LLM is configured. */
export const unavailableCoach: AICoachProvider = {
  name: 'none',
  available: false,
  async ask() {
    throw new Error('AI Coach is not configured in this build.');
  },
};

let provider: AICoachProvider = unavailableCoach;

export function registerCoach(next: AICoachProvider) {
  provider = next;
}

export function coach(): AICoachProvider {
  return provider;
}

/** The deterministic fallback the UI shows instead of a chat reply: the same
 *  facts the model already computed, written as sentences. No invention. */
export function explainWithoutAI(prediction: Prediction, match: Match): string[] {
  const { probabilities } = prediction;
  const pick =
    probabilities.home >= probabilities.draw && probabilities.home >= probabilities.away
      ? `${match.home.name} to win`
      : probabilities.away >= probabilities.draw
        ? `${match.away.name} to win`
        : 'a draw';
  const best = Math.max(probabilities.home, probabilities.draw, probabilities.away);
  return [
    `The model's most likely single outcome is ${pick}, at ${(best * 100).toFixed(0)}%.`,
    `Most likely scoreline: ${prediction.predictedScore.home}–${prediction.predictedScore.away}, from expected goals of ${prediction.expectedGoals.home.toFixed(2)} and ${prediction.expectedGoals.away.toFixed(2)}.`,
    ...prediction.factors.slice(0, 3).map((factor) => factor.detail),
  ];
}
