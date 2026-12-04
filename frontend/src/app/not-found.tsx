import Button from "@/components/Button";
import Container from "@/components/Container";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center py-28">
      <Container className="text-center">
        <p className="eyebrow text-bronze">404</p>
        <h1 className="display-xl mt-8">
          Out of <span className="serif-italic">frame.</span>
        </h1>
        <p className="mx-auto mt-8 max-w-md text-muted">The page you&apos;re looking for has moved, or never existed.</p>
        <div className="mt-12 flex flex-wrap justify-center gap-3">
          <Button href="/">Return home</Button>
          <Button href="/discover" variant="outline">
            Discover
          </Button>
        </div>
      </Container>
    </main>
  );
}
