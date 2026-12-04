import Loader from "@/components/Loader";

/** Shown by Next while a route segment is loading. */
export default function Loading() {
  return <Loader fullPage showLabel label="Loading" size={72} />;
}
