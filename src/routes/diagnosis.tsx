import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Copy, Phone, TicketCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Card, PageHeader, Stat, buttonVariants } from "@/components/fx";
import { useAppState } from "@/lib/app-state";
import { SUPPORT_CONTACT } from "@/lib/fixmyline";
import { lineTones } from "@/lib/line-view";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/diagnosis")({
  head: () => ({
    meta: [
      { title: "Smart Diagnosis — FixMyLine" },
      {
        name: "description",
        content: "Chat with the live FixMyLine AI agent about your internet, see your line status and log a complaint in one click.",
      },
      { property: "og:title", content: "Smart Diagnosis — FixMyLine" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content: "Chat with the live FixMyLine AI agent about your internet, see your line status and log a complaint in one click.",
      },
    ],
  }),
  component: Diagnosis,
});

const BOTPRESS_CHAT_URL =
  "https://vdk-viber-runtime-prod.bot.botpress.host/edge/?botId=6534c8f7-f248-4e88-a291-ccceaa31cd46";

// Build the context block the agent instructions expect.
function buildContextBlock(
  scenarioTitle: string,
  line: ReturnType<typeof useAppState>["line"],
) {
  return [
    "FIXMYLINE_LIVE_CONTEXT",
    `Scenario: ${scenarioTitle}`,
    `Line Status: ${line.line.status}`,
    `Router: ${line.line.routerStatus}`,
    `Fault Detail: ${line.line.faultDetail ?? "none"}`,
    `Quota: ${line.quota.remainingGb} GB of ${line.quota.totalGb} GB remaining, speed capped: ${line.quota.speedCapped}`,
    `Area Status: ${line.area.status}${line.area.eta ? ` (ETA ${line.area.eta})` : ""}`,
    `Subscriber: ${line.subscriber.name}, ${line.subscriber.id}, ${line.subscriber.region}`,
  ].join("\n");
}

function Diagnosis() {
  const { line, scenario, complaintDraft, logComplaint } = useAppState();
  const t = lineTones(line);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [summary, setSummary] = useState("");
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [copiedContext, setCopiedContext] = useState(false);

  const postContextToIframe = () => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: "FIXMYLINE_LIVE_CONTEXT",
        payload: buildContextBlock(scenario.title, line),
      },
      "https://vdk-viber-runtime-prod.bot.botpress.host",
    );
  };

  useEffect(() => {
    postContextToIframe();
  }, [scenario.title, line]);

  const handleCopyLineData = async () => {
    const text = buildContextBlock(scenario.title, line);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for restricted clipboard contexts.
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedContext(true);
    window.setTimeout(() => setCopiedContext(false), 2000);
  };

  const confirm = () => {
    const lines = summary.split("\n").map((l) => l.trim()).filter(Boolean);
    setTicketId(logComplaint([lines[0] ?? complaintDraft[0], lines.slice(1).join(" ") || complaintDraft[1]]));
    setConfirming(false);
  };

  return (
    <div>
      <PageHeader eyebrow="Live AI agent" title="Smart Diagnosis">
        Describe the problem to our AI agent. Your line status and complaint shortcut stay on the side.
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="h-[600px] w-full overflow-hidden rounded-xl border border-primary/30 bg-background shadow-card">
          <iframe
            ref={iframeRef}
            onLoad={postContextToIframe}
            src={BOTPRESS_CHAT_URL}
            title="FixMyLine AI agent chat"
            allow="microphone; clipboard-write"
            className="size-full border-0"
          />
        </div>

        <aside className="space-y-4">
          <Card>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">Live line status</p>
            <p className="mb-2 mt-1 text-sm text-muted-foreground">{scenario.title}</p>
            <Stat label="Line" value={line.line.status} tone={t.line} />
            <Stat label="Router" value={line.line.routerStatus} tone={t.router} />
            <Stat label="Quota left" value={`${line.quota.remainingGb} GB`} tone={t.quota} />
            <Stat label="Area" value={line.area.status} tone={t.area} />

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4 w-full"
              onClick={handleCopyLineData}
            >
              {copiedContext ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copiedContext ? "Copied — paste in chat" : "Copy line data"}
            </Button>
            <p className="mt-1.5 text-center text-xs text-muted-foreground">
              Copy and paste into the chat so the agent reads your live line data.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link to="/simulator" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Simulator
              </Link>
              <Link to="/my-line" className={buttonVariants({ variant: "outline", size: "sm" })}>
                My Line
              </Link>
            </div>
          </Card>

          <Card className="border-primary/30 bg-primary/5">
            <p className="font-semibold">Quick actions</p>
            {confirming ? (
              <div className="mt-3 animate-rise">
                <label htmlFor="complaint-summary" className="text-sm font-medium">
                  This summary will be sent to support
                </label>
                <textarea
                  id="complaint-summary"
                  rows={5}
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
              <>
                {ticketId && (
                  <div className="mt-3 animate-rise rounded-xl border border-border bg-background/50 p-3 text-sm">
                    <p className="flex items-center gap-2">
                      <TicketCheck className="size-5 shrink-0 text-success" />
                      <span>
                        Complaint logged — Ticket ID{" "}
                        <span className="font-mono font-medium text-primary">{ticketId}</span>
                      </span>
                    </p>
                    <Link
                      to="/requests"
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3 w-full")}
                    >
                      Track in My Requests
                    </Link>
                  </div>
                )}
                <Button
                  className="mt-3 w-full"
                  onClick={() => {
                    setSummary(complaintDraft.join("\n"));
                    setConfirming(true);
                  }}
                >
                  Log Complaint Instead of Calling
                </Button>
              </>
            )}
            <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
              <Phone className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>
                Hotline <span className="font-mono text-foreground">{SUPPORT_CONTACT.hotline}</span> (
                {SUPPORT_CONTACT.hours}) · WhatsApp{" "}
                <span className="font-mono text-foreground">{SUPPORT_CONTACT.whatsapp}</span>
              </span>
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
