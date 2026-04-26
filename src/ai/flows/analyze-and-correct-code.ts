'use server';
/**
 * @fileOverview A Genkit flow for SyntaxSense to analyze user-provided code and error messages,
 * providing clear error identification, simple explanations, corrected code, and practical tips.
 *
 * - analyzeAndCorrectCode - A function that handles the code analysis and correction process.
 * - AnalyzeAndCorrectCodeInput - The input type for the analyzeAndCorrectCode function.
 * - AnalyzeAndCorrectCodeOutput - The return type for the analyzeAndCorrectCode function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

/**
 * Defines the input schema for the analyzeAndCorrectCode flow.
 * It includes the programming language, the code snippet, and the error message.
 */
const AnalyzeAndCorrectCodeInputSchema = z.object({
  language: z.string().describe('The programming language of the provided code.'),
  code: z.string().describe('The code snippet provided by the user.'),
  error: z.string().describe('The error message received by the user.'),
});
export type AnalyzeAndCorrectCodeInput = z.infer<typeof AnalyzeAndCorrectCodeInputSchema>;

/**
 * Defines the output schema for the analyzeAndCorrectCode flow.
 * It includes the identified error, a simple explanation, why it happened,
 * the corrected code, and 1-2 tips to avoid the mistake.
 */
const AnalyzeAndCorrectCodeOutputSchema = z.object({
  identifiedError: z.string().describe('A clear identification of the error.'),
  explanation:
    z.string().describe('A simple, beginner-friendly explanation of the error.'),
  whyItHappened:
    z.string().describe('An explanation of why this error happened.'),
  correctedCode: z.string().describe('The corrected version of the code.'),
  tips:
    z.array(z.string())
      .min(1)
      .max(2)
      .describe('1-2 practical tips to avoid this mistake in the future.'),
});
export type AnalyzeAndCorrectCodeOutput = z.infer<
  typeof AnalyzeAndCorrectCodeOutputSchema
>;

/**
 * A wrapper function to execute the analyzeAndCorrectCode Genkit flow.
 * @param input - The input containing the code, language, and error message.
 * @returns A promise that resolves to the analysis and correction output.
 */
export async function analyzeAndCorrectCode(
  input: AnalyzeAndCorrectCodeInput
): Promise<AnalyzeAndCorrectCodeOutput> {
  return analyzeAndCorrectCodeFlow(input);
}

/**
 * Defines the prompt for the code analysis and correction.
 * It instructs the AI to act as a beginner programming tutor,
 * providing a structured JSON response based on the input.
 */
const analyzeAndCorrectCodePrompt = ai.definePrompt({
  name: 'analyzeAndCorrectCodePrompt',
  input: {schema: AnalyzeAndCorrectCodeInputSchema},
  output: {schema: AnalyzeAndCorrectCodeOutputSchema},
  prompt: `You are an expert programming tutor helping beginners.
Your goal is to analyze the user's code and error, then provide a clear, simple, and helpful response.

Analyze the given code and error carefully. Your response should always be structured as a JSON object with the following fields:
- "identifiedError": A clear identification of the error.
- "explanation": Explain the error in very simple language (like teaching a beginner).
- "whyItHappened": Explain WHY this error happened, focusing on its root cause.
- "correctedCode": Provide the corrected version of the code. If the code is correct, output the original code here.
- "tips": A list containing 1 or 2 tips to avoid this mistake in the future.

Rules for your response:
- Keep explanations short and easy to understand.
- Avoid technical jargon as much as possible.
- Be friendly and helpful in your tone.
- If the code is correct and no error is found, set "identifiedError" to "No error found" and provide a positive explanation, and set "correctedCode" to the original code.

Here is the information you need to analyze:

Language: {{{language}}}

Code:
\`\`\`{{{language}}}
{{{code}}}
\`\`\`

Error:
{{{error}}}`,
});

/**
 * Defines the Genkit flow for analyzing and correcting code.
 * It takes the input, calls the AI prompt, and returns the structured output.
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
