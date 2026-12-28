import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { launchGated, launchHeading } from "@/lib/gate";
import { publicPage } from "@/app/metadata";
import { HOME_DESCRIPTION } from "@/lib/site";
import ComingSoon from "./ComingSoon";
import Signup, { Arrow } from "./Signup";
import StructuredData from "./StructuredData";

export async function generateMetadata(): Promise<Metadata> {
  if (launchGated()) return publicPage("/", { title: { absolute: `${BRAND.name}: coming soon` }, description: launchHeading() });
  return publicPage("/", {
    title: {
      absolute: `${BRAND.name}: shared bills for the people you live with`,
    },
    description: HOME_DESCRIPTION,
  });
}

// "/" for everyone, signed in or not (lib/site.ts). Households live at /{slug}.
// Top to bottom: the pitch and the way in beside what you'd see once you're in, then three facts.
// While the launch gate is on (lib/gate.ts) it is the coming-soon page instead.
export default function Home() {
  if (launchGated())
    return (
      <>
        <StructuredData />
        <ComingSoon />
      </>
    );
  // Sample due dates, relative to today so the sample never looks stale.
  const due = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  return (
    <main>
      <StructuredData />
      <section className="s-hero" aria-labelledby="hero-title">
        <div className="s-wrap s-hero-row">
          <div>
            <h1 className="s-h1" id="hero-title">
              Every house bill, split and on the record.
            </h1>
            <p className="s-lede">
              Post a bill and everyone sees their share, gets a reminder before it&apos;s due, and
              gets checked off once they&apos;ve paid you back. Free, no ads, no card.
            </p>
            <Signup id="hero-email" />
          </div>
          {/* The demo household's overview in miniature (Robin's, lib/demo.ts), so the names and
              amounts here are the ones behind "Try the demo". */}
          <section className="s-sample" aria-label="What a sample household's overview shows">
            <h2 className="s-sample-label">You owe</h2>
            <p className="s-sample-total">$26.39</p>
            <ul>
              <li>
                <span>
                  <b>Gas</b> to Casey, due {due(5)}
                </span>
                <strong>$15.60</strong>
              </li>
              <li>
                <span>
                  <b>Water</b> to Morgan, due {due(19)}
                </span>
                <strong>$10.79</strong>
              </li>
            </ul>
            <h2 className="s-sample-label">Owed to you</h2>
            <ul>
              <li>
                <span>
                  <b>Wifi</b> Jordan paid. Casey and Morgan haven&apos;t.
                </span>
                <strong>$40.00</strong>
              </li>
            </ul>
          </section>
        </div>
      </section>

      <section className="s-section" aria-labelledby="facts-title">
        <div className="s-wrap">
          <h2 className="sr-only" id="facts-title">
            Three things to know
          </h2>
          <ul className="s-facts">
            <li>
              <h3 className="s-h3">It never touches the money.</h3>
              <p>
                Pay each other however you already do: Venmo, cash, a bank transfer.{" "}
                {BRAND.name} records that it happened.
              </p>
            </li>
            <li>
              <h3 className="s-h3">Attach the statement to any bill.</h3>
              <p>Anyone in the house can open the provider&apos;s PDF and check the math later.</p>
            </li>
            <li>
              <h3 className="s-h3">Who splits a bill is set when it&apos;s posted.</h3>
              <p>Roommates who move in later never owe on it.</p>
            </li>
          </ul>
          <p className="s-prose s-facts-more">
            Reminders go out on the house&apos;s schedule, and every due date lands in your own
            calendar.{" "}
            <Link className="s-link s-link-arrow" href="/how-it-works">
              See how a whole month goes
              <Arrow />
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
