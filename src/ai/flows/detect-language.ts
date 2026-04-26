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

/**
 * A heuristic tool to detect common programming languages based on code patterns.
 */
const detectLanguageSmartTool = ai.defineTool(
  {
    name: 'detectLanguageSmart',
    description: 'A heuristic tool to detect common programming languages based on code patterns.',
    inputSchema: z.object({ code: z.string() }),
    outputSchema: z.string(),
  },
  async (input) => {
    const code = input.code.toLowerCase();

    // Python
    if (code.includes("def ") || code.includes("print(") || code.includes("import ")) {
      return "Python";
    }

    // C++
    if (code.includes("#include") || code.includes("cout") || code.includes("std::")) {
      return "C++";
    }

    // Java
    if (code.includes("public static void main") || code.includes("system.out.println")) {
      return "Java";
    }

    // JavaScript
    if (code.includes("console.log") || code.includes("function") || code.includes("=>")) {
      return "JavaScript";
    }

    // HTML
    if (code.includes("<html") || code.includes("<div") || code.includes("<body")) {
      return "HTML";
    }

    // CSS
    if (code.includes("{") && code.includes("}") && code.includes(":") && code.includes(";")) {
      return "CSS";
    }

    // SQL
    if (code.includes("select ") || code.includes("from ") || code.includes("where ")) {
      return "SQL";
    }

    // C
    if (code.includes("printf(") && code.includes("#include")) {
      return "C";
    }

    // Go
    if (code.includes("package main") || code.includes("fmt.println")) {
      return "Go";
    }

    // Rust
    if (code.includes("fn main") || code.includes("println!")) {
      return "Rust";
    }

    return "Unknown";
  }
);

export async function detectLanguage(input: DetectLanguageInput): Promise<DetectLanguageOutput> {
  return detectLanguageFlow(input);
}

const detectLanguagePrompt = ai.definePrompt({
  name: 'detectLanguagePrompt',
  tools: [detectLanguageSmartTool],
  input: {schema: DetectLanguageInputSchema},
  output: {schema: DetectLanguageOutputSchema},
  prompt: `You are a programming language detector.

First, use the detectLanguageSmart tool to check for common signatures and keyword patterns. If the tool identifies a specific language, use that result to inform your final identification. If the tool returns "Unknown", perform a deep analysis of the syntax, brackets, and library patterns in the code to make your best determination.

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
    let retries = 3;
    let delay = 2000;

    while (retries > 0) {
      try {
        const {output} = await detectLanguagePrompt(input);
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