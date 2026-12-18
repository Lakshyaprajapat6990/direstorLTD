import { Fragment } from "react";
import { BrandDot } from "@/components/brand/BrandDot";

// The sign-in pages' big headline: a white part and a light-blue part, both editable in the CMS. "DIRECTOR.LTD" anywhere in the
// text is drawn with the brand's red dot and kept on one line.
function withBrand(text: string) {
  return text.split("DIRECTOR.LTD").map((part, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <span className="whitespace-nowrap">
          DIRECTOR<BrandDot />LTD
        </span>
      )}
      {part}
    </Fragment>
  ));
}

// leadAttrs / accentAttrs: the website editor's click targets (data-cms), absent on the public page.
export function AuthHeadline({ lead, accent, leadAttrs = {}, accentAttrs = {} }: { lead: string; accent: string; leadAttrs?: Record<string, string>; accentAttrs?: Record<string, string> }) {
  return (
    <>
      <span {...leadAttrs}>{withBrand(lead)}</span> <span className="text-sky-300" {...accentAttrs}>{withBrand(accent)}</span>
    </>
  );
}
