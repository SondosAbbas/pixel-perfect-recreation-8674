import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUp, Check, CheckCircle2, CircleAlert, Loader2, Phone, Sparkles, TicketCheck } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge, Button, Card, PageHeader, Stat, buttonVariants, toneText } from "@/components/fx";
import { useAppState, type ChatMessage } from "@/lib/app-state";
import { QUICK_PROMPTS, SUPPORT_CONTACT, tools, type ToolCheck } from "@/lib/fixmyline";
import { lineTones } from "@/lib/line-view";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/diagnosis")({
  head: () => ({
    meta: [
      { title: "Smart Diagnosis — FixMyLine" },
      {
        name: "description",
        content: "Ask what's wrong with your internet and get a cause grounded in live line checks, with a one-click complaint.",
      },
      { property: "og:title", content: "Smart Diagnosis — FixMyLine" },
      {
        property: "og:description",
        content: "Ask what's wrong with your internet and get a cause grounded in live line checks, with a one-click complaint.",
      },
    ],
  }),
  component: Diagnosis,
});

function Diagnosis() {
  const { messages, sendMessage, line, scenario } = useAppState();
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const t = lineTones(line);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(draft);
    setDraft("");
  };

  return (
    <div>
      <PageHeader eyebrow="Fact-grounded assistant" title="Smart Diagnosis">
        Describe the problem. Every answer shows the checks it ran on your line.
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="flex min-h-[560px] flex-col p-0 sm:p-0">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6 lg:max-h-[640px]">
            {messages.length === 0 && (
              <div className="grid h-full place-items-center py-10 text-center">
                <div className="max-w-sm">
                  <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/15 text-primary">
                    <Sparkles className="size-6" />
                  </span>
                  <h2 className="mt-4 text-xl font-semibold">What's happening with your internet?</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Pick a common issue below or type your own. I'll check {line.subscriber.name}'s
                    line and only tell you what the data shows.
                  </p>
                </div>
              </div>
            )}
            {messages.map((m) => (
              <Message key={m.id} m={m} />
            ))}
            <div ref={endRef} />
          </div>

          <div className="border-t border-border p-4 sm:p-5">
            <div className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1">
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendMessage(p)}
                  className="shrink-0 rounded-full border border-border bg-secondary/60 px-3.5 py-1.5 text-sm text-foreground/90 transition-colors hover:border-primary hover:text-primary"
                >
                  {p}
                </button>
              ))}
            </div>
            <form onSubmit={submit} className="flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Describe your issue…"
                aria-label="Describe your issue"
                className="h-11 flex-1 rounded-xl border border-input bg-background/60 px-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
              />
              <Button type="submit" disabled={!draft.trim()} aria-label="Send" className="px-4">
                <ArrowUp />
              </Button>
            </form>
          </div>
        </Card>

        <aside className="space-y-4">
          <Card>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">Live data in use</p>
            <p className="mb-2 mt-1 text-sm text-muted-foreground">{scenario.title}</p>
            <Stat label="Line" value={line.line.status} tone={t.line} />
            <Stat label="Router" value={line.line.routerStatus} tone={t.router} />
            <Stat label="Quota left" value={`${line.quota.remainingGb} GB`} tone={t.quota} />
            <Stat label="Area" value={line.area.status} tone={t.area} />
            <Link
              to="/simulator"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-4 w-full")}
            >
              Change scenario
            </Link>
          </Card>
          <Card className="border-primary/30 bg-primary/5 text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">No guessing</p>
            <p className="mt-1.5">
              Answers come only from the checks shown. Anything else is handed to support with your
              ticket.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function ToolRow({ check, pending }: { check: ToolCheck; pending: boolean }) {
  return (
    <li className="flex items-start gap-2.5 py-1.5">
      {pending ? (
        <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-primary" />
      ) : check.tone === "ok" || check.tone === "info" ? (
        <CheckCircle2 className={cn("mt-0.5 size-4 shrink-0", toneText[check.tone])} />
      ) : (
        <CircleAlert className={cn("mt-0.5 size-4 shrink-0", toneText[check.tone])} />
      )}
      <div className="min-w-0">
        <p className="font-mono text-xs text-foreground/90">{check.name}</p>
        <p className="text-xs text-muted-foreground">{pending ? "Running…" : check.result}</p>
      </div>
    </li>
  );
}

function Message({ m }: { m: ChatMessage }) {
  if (m.role === "user") {
    return (
      <div className="flex animate-rise justify-end">
        <p className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">
          {m.text}
        </p>
      </div>
    );
  }
  if (m.role === "note") {
    return (
      <p className="animate-rise text-center text-xs text-muted-foreground">
        <span className="rounded-full border border-border px-3 py-1">{m.text}</span>
      </p>
    );
  }
  return <AssistantMessage m={m} />;
}

function AssistantMessage({ m }: { m: Extract<ChatMessage, { role: "assistant" }> }) {
  const { submitTicket } = useAppState();
  const d = m.diagnosis;
  const running = m.status === "running";
  const [confirming, setConfirming] = useState(false);
  const [summary, setSummary] = useState(d.ticketSummary.join("\n"));
  const checks = m.ticketId ? [...d.tools, tools.create_support_ticket(m.ticketId)] : d.tools;

  const confirm = () => {
    const lines = summary.split("\n").map((l) => l.trim()).filter(Boolean);
    submitTicket(m.id, [lines[0] ?? d.ticketSummary[0], lines.slice(1).join(" ") || d.ticketSummary[1]]);
    setConfirming(false);
  };

  return (
    <div className="max-w-[95%] animate-rise space-y-3 sm:max-w-[88%]">
      <div className="rounded-2xl rounded-bl-md border border-border bg-background/50 px-4 py-3">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {running ? "Running checks on your line…" : `${checks.length} grounded checks executed`}
        </p>
        <ul className="divide-y divide-border">
          {checks.map((c) => (
            <ToolRow key={c.name} check={c} pending={running} />
          ))}
        </ul>
      </div>

      {!running && (
        <div className="animate-rise overflow-hidden rounded-2xl border border-border bg-secondary/40">
          <div className="space-y-4 p-4 sm:p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">Direct Cause</p>
                <Badge tone={d.tone}>
                  {d.tone === "ok" ? "No fault found" : d.needsHuman ? "Needs human support" : "Cause identified"}
                </Badge>
              </div>
              <p className="mt-1.5 text-sm font-medium leading-relaxed">{d.cause}</p>
            </div>
            <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">Recommended Step</p>
                <p className="mt-1.5 text-sm text-foreground/90">{d.step}</p>
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">Expected Outcome</p>
                <p className="mt-1.5 text-sm text-foreground/90">{d.outcome}</p>
              </div>
            </div>
            {d.needsHuman && (
              <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
                <Phone className="mt-0.5 size-4 shrink-0 text-primary" />
                <p className="text-muted-foreground">
                  Customer support: hotline{" "}
                  <span className="font-mono font-medium text-foreground">{SUPPORT_CONTACT.hotline}</span> (
                  {SUPPORT_CONTACT.hours}) · WhatsApp{" "}
                  <span className="font-mono font-medium text-foreground">{SUPPORT_CONTACT.whatsapp}</span>
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-border bg-background/40 p-4 sm:p-5">
            {m.ticketId ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm">
                  <TicketCheck className="size-5 text-success" />
                  Complaint logged — Ticket ID{" "}
                  <span className="font-mono font-medium text-primary">{m.ticketId}</span>
                </p>
                <Link to="/requests" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Track in My Requests
                </Link>
              </div>
            ) : confirming ? (
              <div className="animate-rise">
                <label htmlFor={`sum-${m.id}`} className="text-sm font-semibold">
                  This summary will be sent to support
                </label>
                <textarea
                  id={`sum-${m.id}`}
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="mt-2 w-full resize-none rounded-xl border border-input bg-background/60 p-3 text-sm leading-relaxed outline-none focus:border-primary"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={confirm}>
                    <Check /> Confirm & Submit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant={d.needsHuman ? "primary" : "glass"} onClick={() => setConfirming(true)}>
                Log Complaint Instead of Calling
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
