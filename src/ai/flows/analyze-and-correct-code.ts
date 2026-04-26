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
  error: z.string().describe('The error message or execution result received by the user.'),
  output: z.string().optional().describe('Standard output from the execution, if any.'),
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
  }),
  execution_analysis: z.object({
    status: z.enum(['success', 'compile_error', 'runtime_error']).describe('The result of the analysis.'),
    error_type: z.string().describe('The type of error identified (e.g., SyntaxError, ZeroDivisionError).'),
    explanation: z.string().describe('A simple, beginner-friendly explanation of the error.'),
    why: z.string().describe('An explanation of why this error happened.'),
  }),
  fixed_code: z.string().describe('The full corrected version of the code.'),
  changes_made: z.array(z.string()).describe('List of specific changes made to fix the code.'),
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
  prompt: `You are an expert multi-language coding assistant and debugger.

Analyze the given code, language, and execution result.

Return your response in structured JSON format for UI rendering.

Rules:
- Keep explanations simple and beginner-friendly
- Avoid complex technical jargon
- Be clear and structured
- If no error → mark status "success" and suggest improvements
- Return ONLY valid JSON

Language: {{{language}}}
Code:
{{{code}}}

Execution Output:
{{{output}}}

Execution Error:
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
    let retries = 3;
    let delay = 2000;

    while (retries > 0) {
      try {
        const {output} = await analyzeAndCorrectCodePrompt(input);
        return output!;
      } catch (error: any) {
        const isQuotaError = error.message?.includes('429') || error.message?.includes('quota');
        if (retries > 1 && isQuotaError) {
          await new Promise(resolve => setTimeout(resolve, delay));
          retries--;
          delay *= 2; // Exponential backoff
          continue;
        }
        throw error;
      }
    }
    throw new Error('Maximum retries exceeded');
  }
);