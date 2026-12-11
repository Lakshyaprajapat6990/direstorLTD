import { Phone } from "lucide-react";
import type { HeaderLabels } from "@/lib/site-content/pages-basic";

// The phone number (tap to call) and WhatsApp link shown under the logo in the red header. Both are edited in the CMS
// (Edit other pages > Header buttons and links); an empty value hides that link.
function WhatsAppIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88m8.41-18.29A11.81 11.81 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41" />
    </svg>
  );
}

export function HeaderContact({ labels, className = "" }: { labels: HeaderLabels; className?: string }) {
  const tel = labels.phone.replace(/[^\d+]/g, "");
  if (!labels.phone && !labels.whatsappNumber) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold text-white ${className}`}>
      {labels.phone && (
        <a href={`tel:${tel}`} className="inline-flex items-center gap-1.5 rounded-sm hover:underline focus-ring">
          <Phone className="h-3.5 w-3.5" aria-hidden />
          {labels.phone}
        </a>
      )}
      {labels.whatsappNumber && (
        <a href={`https://wa.me/${labels.whatsappNumber}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-sm hover:underline focus-ring">
          <WhatsAppIcon className="h-3.5 w-3.5" />
          {labels.whatsappLabel || "WhatsApp"}
        </a>
      )}
    </div>
  );
}
