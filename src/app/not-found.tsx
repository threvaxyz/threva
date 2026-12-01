import Link from "next/link";
import { Framed } from "@/components/site/Frame";

export default function NotFound() {
  return (
    <Framed className="sec">
      <div className="grid justify-items-center gap-4 py-16 text-center">
        <span className="feature-no">404</span>
        <h1 className="h2">This page is not on the map.</h1>
        <Link className="btn btn-cta" href="/compare">Open the bench</Link>
      </div>
    </Framed>
  );
}
