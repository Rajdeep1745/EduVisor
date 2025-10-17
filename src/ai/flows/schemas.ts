
import {z} from 'genkit';

export const PersonalizedCareerSuggestionsInputSchema = z.object({
  gender: z.string().describe("The user's gender."),
  age: z.string().describe("The user's age."),
  educationLevel: z.string().describe("The user's current education level."),
  location: z.string().describe("The user's state of residence."),
  marks: z.string().describe("The user's 12th grade marks in percentage."),
  interest: z.string().describe("The user's primary area of interest."),
  aptitude: z.string().describe("The user's aptitude for logical problems."),
  skills: z.array(z.string()).describe("A list of the user's skills."),
  personality: z.string().describe("The user's personality type (e.g., introverted, extroverted)."),
});
export type PersonalizedCareerSuggestionsInput = z.infer<typeof PersonalizedCareerSuggestionsInputSchema>;

export const PersonalizedCareerSuggestionsOutputSchema = z.object({
  suggestions: z.array(
    z.object({
      career: z.string().describe('The name of the suggested career.'),
      description: z.string().describe('A brief description of the career.'),
      suitabilityScore: z.number().describe('A score indicating how well the career matches the user\'s profile (0-100).'),
    })
  ).describe('A list of personalized career suggestions.'),
  promptToAi: z.string().optional().describe("The exact prompt that was sent to the AI."),
});
export type PersonalizedCareerSuggestionsOutput = z.infer<typeof PersonalizedCareerSuggestionsOutputSchema>;
