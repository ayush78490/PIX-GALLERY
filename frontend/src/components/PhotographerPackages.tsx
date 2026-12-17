import Button from "@/components/Button";
import Container from "@/components/Container";
import HideForOwner from "@/components/HideForOwner";
import Icon from "@/components/Icon";
import Reveal from "@/components/Reveal";
import { TIER_LABEL, deliverableLines, formatInr, type PlansData } from "@/lib/plans";

type PhotographerPackagesProps = {
  data: PlansData;
  photographerSlug: string;
  photographerUserId?: string | null;
  firstName: string;
};

// Literal class names so Tailwind generates them. Cards = plans + the custom card.
const COLUMNS: Record<number, string> = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" };

/** Public "Packages" section on a photographer's profile: their tiers plus a custom-booking card. */
export default function PhotographerPackages({ data, photographerSlug, photographerUserId, firstName }: PhotographerPackagesProps) {
  const plans = data.plans.filter((plan) => plan.enabled && plan.priceInr);
  const bookHref = (plan: string) => `/bookings?photographer=${encodeURIComponent(photographerSlug)}&plan=${plan}`;
  // The middle tier is the one most clients pick; highlight it when there are three.
  const featured = plans.length === 3 ? "advanced" : null;

  return (
    <section id="packages" aria-labelledby="packages-title" className="scroll-mt-24 border-t border-ink/10 py-20 md:py-28">
      <Container>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow text-bronze">Packages</p>
            <h2 id="packages-title" className="display-md mt-5">
              Plans & <span className="serif-italic">pricing</span>
            </h2>
          </div>
          <HideForOwner
            ownerUserId={photographerUserId}
            ownerFallback={
              <Button href="/plans" variant="outline" size="sm">
                Edit your plans
              </Button>
            }
          >
            <p className="text-sm text-muted">Prices in Indian rupees (₹), per booking.</p>
          </HideForOwner>
        </div>

        <div className={`mt-14 grid gap-6 md:grid-cols-2 ${COLUMNS[plans.length + 1] ?? ""}`}>
          {plans.map((plan, index) => {
            const highlighted = plan.tier === featured;
            const lines = deliverableLines(plan);
            return (
              <Reveal
                key={plan.tier}
                delay={index * 100}
                className={`flex flex-col border p-8 ${highlighted ? "border-ink bg-ink text-ivory" : "border-ink/15 bg-ivory"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-3xl">{TIER_LABEL[plan.tier]}</h3>
                  {highlighted ? <span className="eyebrow shrink-0 text-bronze-soft">Most booked</span> : null}
                </div>
                <p className="tabular mt-5 font-display text-4xl">{formatInr(plan.priceInr)}</p>
                {plan.description ? (
                  <p className={`mt-4 whitespace-pre-line text-sm leading-relaxed ${highlighted ? "text-ivory/75" : "text-ink/75"}`}>{plan.description}</p>
                ) : null}
                {lines.length > 0 || plan.extras.length > 0 || plan.deliveryDays ? (
                  <ul className={`mt-6 grid gap-2.5 border-t pt-6 text-sm ${highlighted ? "border-ivory/15" : "border-ink/10"}`}>
                    {lines.map((line) => (
                      <li key={line.key} className="flex items-start gap-3">
                        <Icon name="check" size={16} className={`mt-0.5 shrink-0 ${highlighted ? "text-bronze-soft" : "text-bronze"}`} />
                        {line.text}
                      </li>
                    ))}
                    {plan.extras.map((extra) => (
                      <li key={extra} className="flex items-start gap-3">
                        <Icon name="check" size={16} className={`mt-0.5 shrink-0 ${highlighted ? "text-bronze-soft" : "text-bronze"}`} />
                        {extra}
                      </li>
                    ))}
                    {plan.deliveryDays ? (
                      <li className={`flex items-start gap-3 ${highlighted ? "text-ivory/70" : "text-muted"}`}>
                        <Icon name="clock" size={16} className="mt-0.5 shrink-0" />
                        Delivered in {plan.deliveryDays} days
                      </li>
                    ) : null}
                  </ul>
                ) : null}
                <HideForOwner ownerUserId={photographerUserId}>
                  <div className="mt-auto pt-8">
                    <Button href={bookHref(plan.tier)} variant={highlighted ? "inverse" : "outline"} className="w-full">
                      Book {TIER_LABEL[plan.tier]}
                    </Button>
                  </div>
                </HideForOwner>
              </Reveal>
            );
          })}

          <Reveal delay={plans.length * 100} className="flex flex-col border border-dashed border-ink/25 p-8">
            <h3 className="font-display text-3xl">Custom</h3>
            <p className="tabular mt-5 font-display text-2xl">
              {data.custom.minPriceInr ? `From ${formatInr(data.custom.minPriceInr)}` : "Your budget"}
            </p>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-ink/75">
              {data.custom.note || `Need something different? Propose your own budget and tell ${firstName} exactly how many photos and videos you need.`}
            </p>
            <HideForOwner ownerUserId={photographerUserId}>
              <div className="mt-auto pt-8">
                <Button href={bookHref("custom")} variant="outline" className="w-full">
                  Request custom booking
                </Button>
              </div>
            </HideForOwner>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
