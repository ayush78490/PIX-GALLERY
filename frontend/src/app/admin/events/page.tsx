import PageHeader from "@/components/PageHeader";

const oversight = [
  {
    title: "Metropolitan Gala",
    status: "Public",
    owner: "Sienna Aris",
    lastSync: "12m ago",
  },
  {
    title: "Maison Editorial",
    status: "Review",
    owner: "Julian East",
    lastSync: "1h ago",
  },
  {
    title: "Blue Note Sessions",
    status: "Private",
    owner: "Lila Vance",
    lastSync: "3h ago",
  },
];

export default function AdminEventsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Operations"
        title="Event oversight"
        description="Monitor event activity, gallery sharing, and access status."
      />
      <div className="space-y-4">
        {oversight.map((event) => (
          <article
            key={event.title}
            className="border-t border-ink/15 pt-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl">{event.title}</h2>
                <p className="mt-2 text-sm text-ink/75">
                  Owner: {event.owner}
                </p>
              </div>
              <div className="text-right text-xs uppercase tracking-widest text-muted">
                <p>{event.status}</p>
                <p className="mt-2">Sync {event.lastSync}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
