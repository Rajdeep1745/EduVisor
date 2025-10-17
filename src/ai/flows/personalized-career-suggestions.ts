
'use server';

/**
 * @fileOverview Personalized career suggestions flow.
 *
 * This file defines a Genkit flow that takes quiz results as input and
 * returns a list of personalized career suggestions.
 *
 * @example
 * // Example usage:
 * const quizResults = { interest: 'technology', skills: ['coding', 'problemSolving'], personality: 'introverted' };
 * const suggestions = await personalizedCareerSuggestions(quizResults);
 *
 * @interface PersonalizedCareerSuggestionsInput - Input type for the personalizedCareerSuggestions function.
 * @interface PersonalizedCareerSuggestionsOutput - Output type for the personalizedCareerSuggestions function.
 * @function personalizedCareerSuggestions - The main function that triggers the flow.
 */

import {ai} from '@/ai/genkit';
import {
  type PersonalizedCareerSuggestionsInput,
  PersonalizedCareerSuggestionsInputSchema,
  type PersonalizedCareerSuggestionsOutput,
  PersonalizedCareerSuggestionsOutputSchema
} from './schemas';


export async function personalizedCareerSuggestions(input: PersonalizedCareerSuggestionsInput): Promise<PersonalizedCareerSuggestionsOutput> {
  return personalizedCareerSuggestionsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'personalizedCareerSuggestionsPrompt',
  input: {schema: PersonalizedCareerSuggestionsInputSchema},
  output: {schema: PersonalizedCareerSuggestionsOutputSchema},
  prompt: `You are an expert career counselor for students in India.
Based on the following quiz results, suggest the top 5 most suitable career paths relevant to the Indian job market.

For each suggestion, provide a suitability score from 0-100 indicating the strength of the match, and a concise one-sentence description.

User Profile:
Gender: {{{gender}}}
Age: {{{age}}}
Education Level: {{{educationLevel}}}
Location: {{{location}}}
12th Grade Marks: {{{marks}}}%

Quiz Results:
Interest: {{{interest}}}
Aptitude: {{{aptitude}}}
Skills: {{#each skills}}- {{{this}}}\n{{/each}}
Personality: {{{personality}}}

Return the results as a JSON array of career suggestions.
`,
});

const personalizedCareerSuggestionsFlow = ai.defineFlow(
  {
    name: 'personalizedCareerSuggestionsFlow',
    inputSchema: PersonalizedCareerSuggestionsInputSchema,
    outputSchema: PersonalizedCareerSuggestionsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
