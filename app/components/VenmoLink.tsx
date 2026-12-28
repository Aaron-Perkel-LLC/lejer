import { venmoPayUrl } from "@/lib/venmo";

/** "Pay on Venmo" for one open share; nothing when the bill's owner hasn't saved a username. */
export default function VenmoLink({ bill }: { bill: { ownerVenmo: string | null; ownerName: string | null; typeName: string; dueDate: string; perPersonCost: number } }) {
  if (!bill.ownerVenmo) return null;
  return (
    <a
      href={venmoPayUrl(bill.ownerVenmo, bill)}
      target="_blank"
      rel="noopener noreferrer"
      className="btn btn-sm"
      aria-label={`Pay on Venmo: ${bill.ownerName}, $${bill.perPersonCost.toFixed(2)} for ${bill.typeName}`}
    >
      Pay on Venmo
    </a>
  );
}
