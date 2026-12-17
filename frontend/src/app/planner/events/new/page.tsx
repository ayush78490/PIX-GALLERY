"use client";

import { useRouter } from "next/navigation";
import Button from "@/components/Button";
import Loader from "@/components/Loader";
import DashboardShell, { Panel } from "@/components/dashboard/DashboardShell";
import EventForm, { eventPayload, formValuesFrom } from "@/components/planner/EventForm";
import { PLANNER_LINKS } from "@/components/planner/nav";
import { authFetch } from "@/lib/auth-client";
import { useRoleGuard } from "@/lib/use-role-guard";

export default function NewManagedEventPage() {
  const router = useRouter();
  const { state } = useRoleGuard("organization");

  if (state !== "ready") {
    return (
      <main className="flex flex-1 items-center justify-center py-32">
        {state === "signed-out" ? <Button href="/auth/login">Sign in to add events</Button> : <Loader label="Loading" />}
      </main>
    );
  }

  return (
    <DashboardShell
      eyebrow="Managed events"
      title={
        <>
          New <span className="serif-italic">event</span>
        </>
      }
      subtitle="Add the event, then put photographers and assistants on it. Each of them pastes their Drive link once it's over."
      sections={[]}
      links={PLANNER_LINKS}
    >
      <Panel title="Event details">
        <EventForm
          initial={formValuesFrom(null)}
          submitLabel="Create event"
          onCancel={() => router.push("/planner/events")}
          onSubmit={async (values) => {
            const response = await authFetch("/api/planner/events", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(eventPayload(values)),
            });
            const payload = (await response.json().catch(() => ({}))) as { data?: { id: string }; message?: string };
            if (!response.ok || !payload.data) return payload.message || "Couldn't create the event. Please try again.";
            router.push(`/planner/events/${payload.data.id}#crew`);
            return null;
          }}
        />
      </Panel>
    </DashboardShell>
  );
}
