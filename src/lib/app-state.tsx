import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import {
  SAMPLE_ACTIVITY,
  SAMPLE_TICKETS,
  SCENARIOS,
  detectIntent,
  diagnose,
  newTicketId,
  ticketStatusFor,
  type Activity,
  type Diagnosis,
  type LineState,
  type Scenario,
  type ScenarioId,
  type Ticket,
} from "./fixmyline";

export type ChatMessage =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "note"; text: string }
  | {
      id: string;
      role: "assistant";
      status: "running" | "done";
      diagnosis: Diagnosis;
      ticketId?: string;
    };

interface AppState {
  scenario: Scenario;
  line: LineState;
  tickets: Ticket[];
  activity: Activity[];
  messages: ChatMessage[];
  setScenario: (id: ScenarioId) => void;
  sendMessage: (text: string) => void;
  submitTicket: (messageId: string, summary: [string, string]) => void;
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
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const counter = useRef(0);
  const uid = () => `m${++counter.current}`;

  const scenario = SCENARIOS[scenarioId];

  const setScenario = useCallback(
    (id: ScenarioId) => {
      if (id === scenarioId) return;
      setScenarioId(id);
      setMessages((m) =>
        m.length === 0
          ? m
          : [
              ...m,
              {
                id: uid(),
                role: "note",
                text: `Line data changed: ${SCENARIOS[id].title}. New checks use the updated data.`,
              },
            ],
      );
    },
    [scenarioId],
  );

  const sendMessage = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const diagnosis = diagnose(SCENARIOS[scenarioId].state, detectIntent(clean));
      const id = uid();
      setMessages((m) => [
        ...m,
        { id: uid(), role: "user", text: clean },
        { id, role: "assistant", status: "running", diagnosis },
      ]);
      setActivity((a) => [
        { id: uid(), date: stamp(), text: diagnosis.checksLabel, kind: "check" },
        ...a,
      ]);
      setTimeout(() => {
        setMessages((m) =>
          m.map((x) => (x.id === id && x.role === "assistant" ? { ...x, status: "done" } : x)),
        );
      }, 1200);
    },
    [scenarioId],
  );

  const submitTicket = useCallback(
    (messageId: string, summary: [string, string]) => {
      const msg = messages.find((m) => m.id === messageId);
      if (!msg || msg.role !== "assistant" || msg.ticketId) return;
      const ticketId = newTicketId(tickets.map((t) => t.id));
      const date = stamp();
      setTickets((t) => [
        { id: ticketId, date, status: ticketStatusFor(msg.diagnosis), summary },
        ...t,
      ]);
      setActivity((a) => [
        { id: uid(), date, text: `Confirmed support ticket submission (${ticketId})`, kind: "ticket" },
        ...a,
      ]);
      setMessages((m) =>
        m.map((x) => (x.id === messageId && x.role === "assistant" ? { ...x, ticketId } : x)),
      );
    },
    [messages, tickets],
  );

  const value = useMemo<AppState>(
    () => ({
      scenario,
      line: scenario.state,
      tickets,
      activity,
      messages,
      setScenario,
      sendMessage,
      submitTicket,
    }),
    [scenario, tickets, activity, messages, setScenario, sendMessage, submitTicket],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState must be used inside AppStateProvider");
  return v;
}
