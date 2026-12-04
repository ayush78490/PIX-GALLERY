import type { Metadata } from "next";
import EditorialPage from "@/components/EditorialPage";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <EditorialPage
      eyebrow="Terms"
      title={
        <>
          The <span className="serif-italic">fine</span> print.
        </>
      }
      intro="The ground rules for using PixGallery."
    >
      <h2>Ownership</h2>
      <p>
        Photographs remain the property of the photographers who made them. Publishing a gallery grants PixGallery permission to
        display it according to the visibility you choose — nothing more.
      </p>
      <h2>Downloads</h2>
      <p>
        Downloads are available to signed-in viewers of galleries a photographer has shared. Downloaded images may not be resold or
        republished without the photographer&apos;s permission.
      </p>
      <h2>Bookings</h2>
      <p>
        A booking request is an enquiry, not a contract. Terms, fees and deliverables are agreed directly between the client and the
        photographer.
      </p>
      <h2>Conduct</h2>
      <p>Only publish work you have the right to share, and treat clients and photographers with respect.</p>
    </EditorialPage>
  );
}
