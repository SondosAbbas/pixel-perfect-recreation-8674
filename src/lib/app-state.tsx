import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import {
  SAMPLE_ACTIVITY,
  SAMPLE_TICKETS,
  SCENARIOS,
  complaintFor,
  newTicketId,
  type Activity,
  type LineState,
  type Scenario,
  type ScenarioId,
  type Ticket,
} from "./fixmyline";

interface AppState {
  scenario: Scenario;
  line: LineState;
  tickets: Ticket[];
  activity: Activity[];
  /** Suggested complaint text for the current line data. */
  complaintDraft: [string, string];
  setScenario: (id: ScenarioId) => void;
  /** Saves a ticket to My Requests & Fixes and returns its ID. */
  logComplaint: (summary: [string, string]) => string;
}

const Ctx = createContext<AppState | null>(null);

const stamp = () =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [scenarioId, setScenarioId] = useState<ScenarioId>("offline");
  const [tickets, setTickets] = useState<Ticket[]>(SAMPLE_TICKETS);
  const [activity, setActivity] = useState<Activity[]>(SAMPLE_ACTIVITY);
  const counter = useRef(0);

  const scenario = SCENARIOS[scenarioId];
  const complaint = useMemo(() => complaintFor(scenario.state), [scenario]);

  const setScenario = useCallback((id: ScenarioId) => setScenarioId(id), []);

  const logComplaint = useCallback(
    (summary: [string, string]) => {
      const ticketId = newTicketId(tickets.map((t) => t.id));
      const date = stamp();
      setTickets((t) => [{ id: ticketId, date, status: complaint.status, summary }, ...t]);
      setActivity((a) => [
        {
          id: `a${++counter.current}`,
          date,
          text: `Confirmed support ticket submission (${ticketId})`,
          kind: "ticket",
        },
        ...a,
      ]);
      return ticketId;
    },
    [tickets, complaint],
  );

  const value = useMemo<AppState>(
    () => ({
      scenario,
      line: scenario.state,
      tickets,
      activity,
      complaintDraft: complaint.summary,
      setScenario,
      logComplaint,
    }),
    [scenario, tickets, activity, complaint, setScenario, logComplaint],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState must be used inside AppStateProvider");
  return v;
}
