/**
 * Pure status → progress-stepper mappings for the account dashboard's
 * non-school tabs, so a customer sees where their order / mechanic job /
 * listing / host application sits in the pipeline (the same "what's next"
 * feel as the student School tab).
 */

export type StepState = "done" | "current" | "todo";
export type FlowStep = { label: string; state: StepState };

function flowSteps(status: string, flow: [string, string][]): FlowStep[] {
  const idx = flow.findIndex(([key]) => key === status);
  if (idx < 0) return []; // terminal (cancelled / rejected / unpublished) → badge handles it
  return flow.map(([, label], i) => ({
    label,
    state: i < idx ? "done" : i === idx ? "current" : "todo",
  }));
}

export function orderSteps(status: string): FlowStep[] {
  return flowSteps(status, [
    ["requested", "Requested"],
    ["confirmed", "Confirmed"],
    ["ready", "Ready"],
    ["completed", "Completed"],
  ]);
}

export function mechanicSteps(status: string): FlowStep[] {
  return flowSteps(status, [
    ["pending", "Pending"],
    ["confirmed", "Confirmed"],
    ["in_progress", "In progress"],
    ["completed", "Completed"],
  ]);
}

export function sellSteps(status: string): FlowStep[] {
  return flowSteps(status, [
    ["pending", "Submitted"],
    ["published", "Published"],
  ]);
}

export function hostSteps(status: string): FlowStep[] {
  return flowSteps(status, [
    ["pending", "Submitted"],
    ["approved", "Approved"],
  ]);
}
