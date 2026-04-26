'use server';
/**
 * @fileOverview Refined Genkit flow for SyntaxSense to analyze and correct code.
 * Focused on logic analysis and high-fidelity execution simulation.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeAndCorrectCodeInputSchema = z.object({
  language: z.string().describe('The programming language of the provided code.'),
  code: z.string().describe('The code snippet provided by the user.'),
  error: z.string().describe('The error message or execution result received by the user.'),
  output: z.string().default('').describe('Standard output from the execution, if any.'),
});
export type AnalyzeAndCorrectCodeInput = z.infer<typeof AnalyzeAndCorrectCodeInputSchema>;

const AnalyzeAndCorrectCodeOutputSchema = z.object({
  language_info: z.object({
    language: z.string().describe('The name of the language.'),
    description: z.string().describe('A simple description of the language.'),
    common_errors: z.array(z.string()).describe('Common errors in this language.'),
    tips: z.array(z.string()).describe('Basic tips for beginners.'),
  }),
  execution_analysis: z.object({
    status: z.enum(['success', 'compile_error', 'runtime_error']).describe('The result of the analysis.'),
    error_type: z.string().describe('The type of error identified.'),
    explanation: z.string().describe('A simple, beginner-friendly explanation of the error.'),
    why: z.string().describe('An explanation of why this error happened.'),
    simulated_stdout: z.string().optional().describe('Predicted standard output if the code were run.'),
  }),
  fixed_code: z.string().describe('The full corrected version of the code.'),
  changes_made: z.array(z.string()).describe('List of specific changes made to fix the code.'),
  improvements: z.array(z.string()).describe('Suggested better practices.'),
  learning_tip: z.string().describe('A simple beginner-friendly advice related to this specific problem.'),
});
export type AnalyzeAndCorrectCodeOutput = z.infer<typeof AnalyzeAndCorrectCodeOutputSchema>;

export async function analyzeAndCorrectCode(
  input: AnalyzeAndCorrectCodeInput
): Promise<AnalyzeAndCorrectCodeOutput> {
  return analyzeAndCorrectCodeFlow(input);
}

const analyzeAndCorrectCodePrompt = ai.definePrompt({
  name: 'analyzeAndCorrectCodePrompt',
  input: {schema: AnalyzeAndCorrectCodeInputSchema},
  output: {schema: AnalyzeAndCorrectCodeOutputSchema},
  prompt: `You are an expert multi-language coding assistant.

Task:
1. Analyze the provided code for syntax and logic errors.
2. Simulate its execution in a safe, isolated virtual environment to predict output or failures.

Simulation Constraints:
- Timeout: Assume a maximum execution time of 5 seconds.
- Memory: Assume a limit of 128MB.
- Output: Limit standard output to 2000 characters.
- If the code contains an infinite loop, flag it as a "runtime_error" and explain why.

Output Format:
- Return valid JSON with clear, beginner-friendly explanations.
- If the user provided an error, explain its root cause.
- If no error is provided, verify logic and suggest improvements.

Language: {{{language}}}
Code:
{{{code}}}

Execution Context:
{{{error}}}`,
});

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
        if (!output) throw new Error('No output returned from AI engine');
        return output;
      } catch (error: any) {
        const isQuotaError = error.message?.includes('429') || error.message?.includes('quota');
        if (retries > 1 && isQuotaError) {
          await new Promise(resolve => setTimeout(resolve, delay));
          retries--;
          delay *= 2; 
          continue;
        }
        throw error;
      }
    }
    throw new Error('AI analysis timed out due to high traffic.');
  }
);
