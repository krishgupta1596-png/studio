'use server';
/**
 * @fileOverview A Genkit flow for SyntaxSense to detect the programming language of a code snippet.
 *
 * - detectLanguage - A function that handles the language detection process.
 * - DetectLanguageInput - The input type for the detectLanguage function.
 * - DetectLanguageOutput - The return type for the detectLanguage function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DetectLanguageInputSchema = z.object({
  code: z.string().describe('The code snippet to identify.'),
});
export type DetectLanguageInput = z.infer<typeof DetectLanguageInputSchema>;

const DetectLanguageOutputSchema = z.object({
  language: z.string().describe('The identified programming language.'),
  confidence: z.string().describe('The confidence level as a percentage string.'),
});
export type DetectLanguageOutput = z.infer<typeof DetectLanguageOutputSchema>;

export async function detectLanguage(input: DetectLanguageInput): Promise<DetectLanguageOutput> {
  return detectLanguageFlow(input);
}

const detectLanguagePrompt = ai.definePrompt({
  name: 'detectLanguagePrompt',
  input: {schema: DetectLanguageInputSchema},
  output: {schema: DetectLanguageOutputSchema},
  prompt: `You are a programming language detector.

Identify the programming language of the given code.

Return ONLY JSON in this format:
{
  "language": "",
  "confidence": ""
}

Rules:
- Only return JSON
- Do not explain anything
- If unsure, give best guess
- Confidence should be percentage (e.g., 95%)

Code:
{{{code}}}`,
});

const detectLanguageFlow = ai.defineFlow(
  {
    name: 'detectLanguageFlow',
    inputSchema: DetectLanguageInputSchema,
    outputSchema: DetectLanguageOutputSchema,
  },
  async input => {
    const {output} = await detectLanguagePrompt(input);
    return output!;
  }
);
