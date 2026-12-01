import type {
  CellEvaluationResult,
  KernelSnapshot,
  KernelSymbolEntry,
  WolframValue,
} from '../types/notebook';
import {
  evaluateWolframProgram,
  WolframError,
  type EvalEnvironment,
  type StoredFunction,
} from './wolframTranspiler';
import { buildErrorDiagnostic } from './errorDiagnostics';

export class WolframKernel {
  private variables = new Map<string, WolframValue>();
  private functions = new Map<string, StoredFunction>();
  private history = new Map<number, WolframValue>();
  private orderedOutputs: WolframValue[] = [];
  private executionCount = 0;

  private createEnvironment(prints: string[]): EvalEnvironment {
    return {
      variables: this.variables,
      functions: this.functions,
      getOutputByIndex: (index: number) => this.history.get(index) ?? null,
      getRelativeOutput: (depth: number) => {
        const idx = this.orderedOutputs.length - depth;
        return idx >= 0 ? this.orderedOutputs[idx] : null;
      },
      prints,
    };
  }

  public evaluateCell(source: string): CellEvaluationResult {
    const trimmed = source.trim();
    if (!trimmed) {
      return {
        executionNumber: this.executionCount,
        suppressed: true,
        value: null,
        error: null,
        diagnostic: null,
        printOutputs: [],
      };
    }

    this.executionCount += 1;
    const inputExec = this.executionCount;
    const prints: string[] = [];

    try {
      const { value, outputs, suppressed } = evaluateWolframProgram(
        source,
        this.createEnvironment(prints)
      );

      if (outputs.length > 1) {
        const entries = outputs.map((outVal, idx) => {
          const outNum = idx === 0 ? inputExec : ++this.executionCount;
          this.history.set(outNum, outVal);
          this.orderedOutputs.push(outVal);
          return { executionNumber: outNum, value: outVal };
        });
        return {
          executionNumber: inputExec,
          suppressed: false,
          value: entries[entries.length - 1].value,
          outputs: entries,
          error: null,
          diagnostic: null,
          printOutputs: prints,
        };
      }

      // Single-output or suppressed cell
      if (value && value.kind !== 'null') {
        this.history.set(inputExec, value);
        this.orderedOutputs.push(value);
      }

      const visibleValue = suppressed ? null : value;
      return {
        executionNumber: inputExec,
        suppressed,
        value: visibleValue,
        outputs: visibleValue ? [{ executionNumber: inputExec, value: visibleValue }] : [],
        error: null,
        diagnostic: null,
        printOutputs: prints,
      };
    } catch (err) {
      const message =
        err instanceof WolframError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Evaluation failed.';
      const diagnostic = buildErrorDiagnostic(source, err);
      return {
        executionNumber: inputExec,
        suppressed: false,
        value: null,
        outputs: [],
        error: message,
        diagnostic,
        printOutputs: prints,
      };
    }
  }

  public reset(): void {
    this.variables.clear();
    this.functions.clear();
    this.history.clear();
    this.orderedOutputs = [];
    this.executionCount = 0;
  }

  public getSnapshot(): KernelSnapshot {
    const symbols: KernelSymbolEntry[] = [];

    for (const [name, fn] of this.functions.entries()) {
      const paramsSig = fn.params.map((p) => `${p}_`).join(', ');
      symbols.push({
        name,
        kind: 'function',
        signature: `${name}[${paramsSig}]`,
        definition: fn.bodyWolfram,
      });
    }

    for (const [name, val] of this.variables.entries()) {
      symbols.push({
        name,
        kind: 'variable',
        signature: name,
        definition: val.wolfram,
      });
    }

    const lastOut =
      this.orderedOutputs.length > 0
        ? this.orderedOutputs[this.orderedOutputs.length - 1].wolfram
        : null;

    return {
      executionCount: this.executionCount,
      symbols,
      lastOutputWolfram: lastOut,
    };
  }
}
