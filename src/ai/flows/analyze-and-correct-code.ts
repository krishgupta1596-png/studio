'use server';
/**
 * @fileOverview Refined Genkit flow for SyntaxSense to analyze and correct code.
 * Implements balanced security auditing and high-fidelity execution simulation.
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
 * A balanced cybersecurity tool that blocks dangerous operations while allowing normal code.
 */
const cybersecurityAuditTool = ai.defineTool(
  {
    name: 'cybersecurityAudit',
    description: 'Analyzes code for high-risk operations while allowing standard beginner logic.',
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

    // Targeted patterns for dangerous operations
    const unsafePatterns = [
      // Dangerous module imports (Python/JS)
      { pattern: /\b(import|from)\s+(os|sys|subprocess|shutil|socket|pty|platform|inspect|gc)\b/i, message: "Restricted module import detected (e.g., os, sys, subprocess)." },
      // Unsafe dynamic execution
      { pattern: /\b(eval|exec|__import__|compile)\b\s*\(/i, message: "Unsafe dynamic code execution (eval/exec) detected." },
      // System command injection
      { pattern: /\.(system|popen|spawn|run|call|check_call|check_output)\b\s*\(/i, message: "System command execution attempt detected." },
      // Node.js specific dangerous access
      { pattern: /\b(child_process|fs|net|cluster)\b\./i, message: "Node.js core system module access detected." },
      // Obvious destructive shell commands
      { pattern: /rm\s+-rf|chmod\s|chown\s|mkfs|dd\s+if=/i, message: "Destructive system command pattern detected." },
      // Attempting to access sensitive paths
      { pattern: /\/(etc|var|root|bin|usr\/bin|proc|dev)\//i, message: "Attempted access to restricted system paths." },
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
        ? `Identified ${findings.length} security concern(s). Normal logic like 'math' or 'random' is allowed, but system-level access is restricted.` 
        : "No high-risk security vulnerabilities detected."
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

Task:
1. Analyze the provided code for syntax, logic, and security.
2. Use the cybersecurityAudit tool to check for high-risk operations.
3. If the code is meant to be "RUN", simulate its execution in a safe, isolated virtual environment.

Simulation Constraints:
- Timeout: Assume a maximum execution time of 5 seconds.
- Memory: Assume a limit of 128MB.
- Output: Limit standard output to 2000 characters.
- If the code contains an infinite loop, flag it as a "runtime_error" and explain why.

Security Rules:
- DO NOT block standard imports like 'math', 'random', 'datetime', 'json', or 'collections'.
- ONLY block truly dangerous system-level operations identified by the audit tool.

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
