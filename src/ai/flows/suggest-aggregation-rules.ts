'use server';

/**
 * @fileOverview AI-driven aggregation rule suggestion flow.
 *
 * - suggestAggregationRules - A function that suggests aggregation rules based on data characteristics and user goals.
 * - SuggestAggregationRulesInput - The input type for the suggestAggregationRules function.
 * - SuggestAggregationRulesOutput - The return type for the suggestAggregationRules function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestAggregationRulesInputSchema = z.object({
  dataCharacteristics: z
    .string()
    .describe('Description of the imported dataset characteristics.'),
  userGoals: z.string().describe('The user goals for data analysis.'),
});
export type SuggestAggregationRulesInput = z.infer<typeof SuggestAggregationRulesInputSchema>;

const SuggestAggregationRulesOutputSchema = z.object({
  suggestedRules: z
    .array(z.string())
    .describe('An array of suggested aggregation rules.'),
  explanation: z
    .string()
    .describe('Explanation of why these rules are suggested.'),
});
export type SuggestAggregationRulesOutput = z.infer<typeof SuggestAggregationRulesOutputSchema>;

export async function suggestAggregationRules(
  input: SuggestAggregationRulesInput
): Promise<SuggestAggregationRulesOutput> {
  return suggestAggregationRulesFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestAggregationRulesPrompt',
  input: {schema: SuggestAggregationRulesInputSchema},
  output: {schema: SuggestAggregationRulesOutputSchema},
  prompt: `You are an expert data analyst. Based on the description of the dataset characteristics and the user goals, suggest relevant aggregation rules.

Dataset Characteristics: {{{dataCharacteristics}}}
User Goals: {{{userGoals}}}

Suggest a few aggregation rules that would be most helpful to the user, and explain why. Return the suggestions as an array of strings, and the explanation as a string.
`,
});

const suggestAggregationRulesFlow = ai.defineFlow(
  {
    name: 'suggestAggregationRulesFlow',
    inputSchema: SuggestAggregationRulesInputSchema,
    outputSchema: SuggestAggregationRulesOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
