'use server';
/**
 * @fileOverview A Genkit flow for SyntaxSense to analyze user-provided code and error messages,
 * providing detailed language context, structured debugging, corrected code, and learning tips.
 *
 * - analyzeAndCorrectCode - A function that handles the code analysis and correction process.
 * - AnalyzeAndCorrectCodeInput - The input type for the analyzeAndCorrectCode function.
 * - AnalyzeAndCorrectCodeOutput - The return type for the analyzeAndCorrectCode function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

/**
 * Defines the input schema for the analyzeAndCorrectCode flow.
 */
const AnalyzeAndCorrectCodeInputSchema = z.object({
  language: z.string().describe('The programming language of the provided code.'),
  code: z.string().describe('The code snippet provided by the user.'),
  error: z.string().describe('The error message received by the user.'),
});
export type AnalyzeAndCorrectCodeInput = z.infer<typeof AnalyzeAndCorrectCodeInputSchema>;

/**
 * Defines the detailed output schema for the analyzeAndCorrectCode flow.
 */
const AnalyzeAndCorrectCodeOutputSchema = z.object({
  languageInfo: z.object({
    language: z.string().describe('The name of the language.'),
    shortDescription: z.string().describe('A 1-sentence description of the language.'),
    commonErrors: z.array(z.string()).describe('3-5 common errors in this language.'),
    basicTips: z.array(z.string()).describe('3-5 basic tips for beginners in this language.'),
    exampleSnippet: z.string().describe('A very short, correct example snippet.'),
  }),
  debugInfo: z.object({
    identifiedError: z.string().describe('A clear identification of the error.'),
    explanation: z.string().describe('A simple, beginner-friendly explanation.'),
    whyItHappened: z.string().describe('An explanation of why this error happened.'),
  }),
  correctedCode: z.string().describe('The full corrected version of the code.'),
  changesMade: z.array(z.string()).describe('List of specific changes made to fix the code.'),
  extraImprovements: z.array(z.string()).describe('Suggested better practices.'),
  learningTip: z.string().describe('A simple beginner-friendly advice related to this specific problem.'),
});
export type AnalyzeAndCorrectCodeOutput = z.infer<typeof AnalyzeAndCorrectCodeOutputSchema>;

/**
 * A wrapper function to execute the analyzeAndCorrectCode Genkit flow.
 */
export async function analyzeAndCorrectCode(
  input: AnalyzeAndCorrectCodeInput
): Promise<AnalyzeAndCorrectCodeOutput> {
  return analyzeAndCorrectCodeFlow(input);
}

/**
 * Defines the prompt for the code analysis and correction.
 */
const analyzeAndCorrectCodePrompt = ai.definePrompt({
  name: 'analyzeAndCorrectCodePrompt',
  input: {schema: AnalyzeAndCorrectCodeInputSchema},
  output: {schema: AnalyzeAndCorrectCodeOutputSchema},
  prompt: `You are an expert AI programming tutor and debugger helping beginners.
Your goal is to analyze the user's code and error, then provide a highly structured, clear, and helpful response.

Analyze the given code and error carefully. Your response should always be structured as a JSON object matching the defined schema.

Rules for your response:
- "languageInfo": Provide context about the language used.
- "debugInfo": Explain the current problem simply.
- "correctedCode": Provide the full corrected version.
- "changesMade": List every specific change you made.
- "extraImprovements": Suggest 1-2 ways to make the code even better (e.g., naming conventions, efficiency).
- "learningTip": A final encouraging piece of advice to help the user learn.
- Keep explanations simple and avoid complex jargon.
- If no error is found, set "identifiedError" to "No error found" and provide improvements.

Input to analyze:
Language: {{{language}}}
Code:
{{{code}}}

Error:
{{{error}}}`,
});

/**
 * Defines the Genkit flow for analyzing and correcting code.
 */
const analyzeAndCorrectCodeFlow = ai.defineFlow(
  {
    name: 'analyzeAndCorrectCodeFlow',
    inputSchema: AnalyzeAndCorrectCodeInputSchema,
    outputSchema: AnalyzeAndCorrectCodeOutputSchema,
  },
  async input => {
    const {output} = await analyzeAndCorrectCodePrompt(input);
    return output!;
  }
);
