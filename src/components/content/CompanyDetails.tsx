import { Mail, MapPin, Phone } from "lucide-react";
import { hasCompanyDetails, type CompanyDetails } from "@/lib/site-content/pages-basic";

// The company's address, phone and email, edited in the CMS. Shows nothing until at least one of them is filled in.
// tone "dark" is for the navy footer; "page" for the normal page colours.
export function CompanyDetailsBlock({ company, tone = "page", heading = true, className = "" }: { company: CompanyDetails; tone?: "dark" | "page"; heading?: boolean; className?: string }) {
  if (!hasCompanyDetails(company)) return null;
  const muted = tone === "dark" ? "text-blue-200" : "text-slate-600";
  const link = tone === "dark" ? "text-blue-100 hover:text-white hover:underline" : "font-medium text-indigo-600 hover:underline";
  const icon = tone === "dark" ? "text-blue-300" : "text-indigo-500";
  return (
    <div className={className}>
      {heading && <p className={`text-xs font-semibold uppercase tracking-widest ${tone === "dark" ? "text-blue-300" : "text-indigo-600"}`}>{company.heading}</p>}
      <address className={`mt-3 space-y-2 text-sm not-italic ${muted}`}>
        {company.name && <p className="font-semibold">{company.name}</p>}
        {company.address && (
          <p className="flex gap-2">
            <MapPin className={`mt-0.5 h-4 w-4 shrink-0 ${icon}`} aria-hidden />
            <span>{company.address}</span>
          </p>
        )}
        {company.phone && (
          <p className="flex gap-2">
            <Phone className={`mt-0.5 h-4 w-4 shrink-0 ${icon}`} aria-hidden />
            <a href={`tel:${company.phone.replace(/[^\d+]/g, "")}`} className={link}>{company.phone}</a>
          </p>
        )}
        {company.email && (
          <p className="flex gap-2">
            <Mail className={`mt-0.5 h-4 w-4 shrink-0 ${icon}`} aria-hidden />
            <a href={`mailto:${company.email}`} className={link}>{company.email}</a>
          </p>
        )}
      </address>
    </div>
  );
}
