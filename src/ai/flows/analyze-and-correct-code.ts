'use server';
/**
 * @fileOverview A robust Genkit flow for SyntaxSense to analyze and correct code.
 * Includes security audits and classification of error types.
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
  }),
  security_assessment: z.object({
    is_safe: z.boolean().describe('Whether the code follows safe coding practices.'),
    risk_level: z.enum(['low', 'medium', 'high']).describe('The security risk level.'),
    issues: z.array(z.string()).describe('List of potential security concerns identified.'),
    recommendation: z.string().describe('Security-focused advice for the user.'),
  }),
  fixed_code: z.string().describe('The full corrected version of the code.'),
  changes_made: z.array(z.string()).describe('List of specific changes made to fix the code.'),
  improvements: z.array(z.string()).describe('Suggested better practices.'),
  learning_tip: z.string().describe('A simple beginner-friendly advice related to this specific problem.'),
});
export type AnalyzeAndCorrectCodeOutput = z.infer<typeof AnalyzeAndCorrectCodeOutputSchema>;

/**
 * A specialized tool for deep cybersecurity analysis of code snippets.
 */
const cybersecurityAuditTool = ai.defineTool(
  {
    name: 'cybersecurityAudit',
    description: 'Analyzes code for file access, system commands, and unsafe imports.',
    inputSchema: z.object({ code: z.string(), language: z.string() }),
    outputSchema: z.object({
      safe: z.boolean(),
      findings: z.array(z.string()),
      reason: z.string()
    }),
  },
  async (input) => {
    const findings: string[] = [];
    const code = input.code;
    const lang = input.language.toLowerCase();

    // Basic heuristic checks for common unsafe patterns
    const unsafePatterns = [
      { pattern: /rm\s+-rf/i, message: "Dangerous system command 'rm -rf' detected." },
      { pattern: /child_process|spawn|exec/i, message: "Node.js process execution detected." },
      { pattern: /os\.system|subprocess/i, message: "Python system command execution detected." },
      { pattern: /__import__|importlib/i, message: "Dynamic import detected." },
      { pattern: /eval\(|exec\(/i, message: "Dangerous dynamic code execution (eval/exec) detected." },
      { pattern: /fs\.readFile|fs\.writeFile/i, message: "Direct file system access detected." },
      { pattern: /open\(|read\(|write\(/i, message: "Potential file I/O operations detected." },
      { pattern: /chmod|chown/i, message: "System permission modification detected." },
    ];

    unsafePatterns.forEach(({ pattern, message }) => {
      if (pattern.test(code)) {
        findings.push(message);
      }
    });

    return {
      safe: findings.length === 0,
      findings,
      reason: findings.length > 0 
        ? `Found ${findings.length} security concern(s).` 
        : "No immediate security vulnerabilities detected by heuristic scan."
    };
  }
);

export async function analyzeAndCorrectCode(
  input: AnalyzeAndCorrectCodeInput
): Promise<AnalyzeAndCorrectCodeOutput> {
  return analyzeAndCorrectCodeFlow(input);
}

const analyzeAndCorrectCodePrompt = ai.definePrompt({
  name: 'analyzeAndCorrectCodePrompt',
  tools: [cybersecurityAuditTool],
  input: {schema: AnalyzeAndCorrectCodeInputSchema},
  output: {schema: AnalyzeAndCorrectCodeOutputSchema},
  prompt: `You are an expert multi-language coding assistant and cybersecurity analyzer.

Analyze the given code for syntax errors, runtime issues, and security vulnerabilities.

Security Audit Protocol:
1. Use the cybersecurityAudit tool to check for immediate dangerous patterns (file access, system commands, unsafe imports).
2. Incorporate the tool's findings into your final security_assessment.
3. Flag unsafe system calls, dangerous imports, or hardcoded secrets.
4. Check for common security pitfalls like unsanitized input or SQL patterns.

Output Classification:
- Mark as "compile_error" if the code won't run due to syntax.
- Mark as "runtime_error" if it crashes during execution.
- Mark as "success" if logic is sound but can be improved.

Rules:
- Keep explanations simple and structured.
- Return ONLY valid JSON.

Language: {{{language}}}
Code:
{{{code}}}

Execution Output:
{{{output}}}

Execution Error:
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