import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Copy, Phone, TicketCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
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
        content:
          "Chat with the live FixMyLine AI agent about your internet, see your line status and log a complaint in one click.",
      },
      { property: "og:title", content: "Smart Diagnosis — FixMyLine" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content:
          "Chat with the live FixMyLine AI agent about your internet, see your line status and log a complaint in one click.",
      },
    ],
  }),
  component: Diagnosis,
});

const BOTPRESS_CHAT_URL =
  "https://vdk-viber-runtime-prod.bot.botpress.host/edge/?botId=6534c8f7-f248-4e88-a291-ccceaa31cd46";

function Diagnosis() {
  const { line, scenario, complaintDraft, logComplaint } = useAppState();
  const t = lineTones(line);
  const [confirming, setConfirming] = useState(false);
  const [summary, setSummary] = useState("");
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [copiedContext, setCopiedContext] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastScenarioKeyRef = useRef<string | undefined>(scenario?.id ?? scenario?.title);

  // Build a deterministic, structured telemetry payload from the active scenario and LineState.
  const liveTelemetry = useMemo(
    () => ({
      scenario: {
        id: scenario.id,
        title: scenario.title,
        blurb: scenario.blurb,
      },
      subscriber: line.subscriber,
      line: line.line,
      quota: line.quota,
      area: line.area,
    }),
    [line, scenario],
  );

  // Build a compact plain-text context block for direct paste or fallback prompt injection.
  const formattedContextSummary = useMemo(() => {
    const areaInfo =
      line.area.status === "Normal"
        ? "Normal (No maintenance or outage)"
        : `${line.area.status} - ${line.area.detail}${line.area.eta ? ` (ETA: ${line.area.eta})` : ""}`;

    return [
      `[LIVE LINE CONTEXT]`,
      `Scenario: ${scenario.title} (${scenario.id})`,
      `Subscriber: ${line.subscriber.name} | ${line.subscriber.id} | ${line.subscriber.connectionType} | ${line.subscriber.region}`,
      `Line Status: ${line.line.status} | Router: ${line.line.routerStatus} (${line.line.routerModel}) | Session: ${line.line.session}`,
      `Metrics: Download ${line.line.downloadMbps} Mbps, Upload ${line.line.uploadMbps} Mbps, Latency ${line.line.latencyMs ?? "N/A"} ms, Packet Loss ${line.line.packetLossPct ?? "N/A"}%`,
      line.line.faultDetail ? `Fault Detail: ${line.line.faultDetail}` : null,
      `Quota: ${line.quota.remainingGb}/${line.quota.totalGb} GB remaining | Speed Capped: ${line.quota.speedCapped ? `Yes (${line.quota.cappedSpeedMbps} Mbps)` : "No"} | Renews: ${line.quota.renewsOn}`,
      `Area Status: ${areaInfo}`,
    ]
      .filter(Boolean)
      .join("\n");
  }, [line, scenario]);

  const sendLiveContextToFrame = () => {
    // Broadcast structured telemetry and formatted summary to the embedded Botpress iframe.
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow) return;

    targetWindow.postMessage(
      {
        type: "FIXMYLINE_LIVE_CONTEXT",
        payload: liveTelemetry,
        textSummary: formattedContextSummary,
      },
      "*",
    );
  };

  useEffect(() => {
    const currentScenarioKey = scenario?.id ?? scenario?.title;
    const scenarioChanged =
      lastScenarioKeyRef.current !== undefined && lastScenarioKeyRef.current !== currentScenarioKey;

    lastScenarioKeyRef.current = currentScenarioKey;

    if (scenarioChanged && iframeRef.current) {
      // Reload the iframe when the scenario changes so the chat starts fresh with the new state.
      iframeRef.current.src = BOTPRESS_CHAT_URL;
      return;
    }

    sendLiveContextToFrame();
  }, [liveTelemetry, formattedContextSummary, scenario]);

  const handleCopyContext = async () => {
    try {
      await navigator.clipboard.writeText(`${formattedContextSummary}\n\n${scenario.testPrompt}`);
      setCopiedContext(true);
      setTimeout(() => setCopiedContext(false), 2000);
    } catch {
      setCopiedContext(false);
    }
  };

  const confirm = () => {
    const lines = summary
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    setTicketId(
      logComplaint([lines[0] ?? complaintDraft[0], lines.slice(1).join(" ") || complaintDraft[1]]),
    );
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
            src={BOTPRESS_CHAT_URL}
            onLoad={sendLiveContextToFrame}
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
              className="mt-3 w-full"
              onClick={handleCopyContext}
            >
              {copiedContext ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copiedContext ? "Copied Line Context + Prompt" : "Copy Line Context for Chat"}
            </Button>

            <div className="mt-2 grid grid-cols-2 gap-2">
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
