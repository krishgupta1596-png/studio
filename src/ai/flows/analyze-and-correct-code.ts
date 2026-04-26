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
 * Defines the detailed output schema for the analyzeAndCorrectCode flow using snake_case.
 */
const AnalyzeAndCorrectCodeOutputSchema = z.object({
  language_info: z.object({
    language: z.string().describe('The name of the language.'),
    description: z.string().describe('A simple description of the language.'),
    common_errors: z.array(z.string()).describe('Common errors in this language.'),
    tips: z.array(z.string()).describe('Basic tips for beginners.'),
    example: z.string().describe('A correct example snippet.'),
  }),
  debug: z.object({
    error: z.string().describe('A clear identification of the error.'),
    explanation: z.string().describe('A simple, beginner-friendly explanation.'),
    why: z.string().describe('An explanation of why this error happened.'),
  }),
  fixed_code: z.string().describe('The full corrected version of the code.'),
  changes: z.array(z.string()).describe('List of specific changes made to fix the code.'),
  improvements: z.array(z.string()).describe('Suggested better practices.'),
  learning_tip: z.string().describe('A simple beginner-friendly advice related to this specific problem.'),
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
  prompt: `You are an AI coding debugger and assistant.

Analyze the given code and error.

Return your response in JSON format so it can be saved into separate files.

Format:
{
  "language_info": {
    "language": "",
    "description": "",
    "common_errors": [],
    "tips": [],
    "example": ""
  },
  "debug": {
    "error": "",
    "explanation": "",
    "why": ""
  },
  "fixed_code": "",
  "changes": [],
  "improvements": [],
  "learning_tip": ""
}

Rules:
- Keep explanations simple and beginner-friendly
- Do not add extra text outside JSON
- Make sure JSON is valid
- If no error, write "No error found"

Language: {{{language}}}
Code: {{{code}}}
Error: {{{error}}}`,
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
