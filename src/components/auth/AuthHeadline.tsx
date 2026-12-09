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

export function AuthHeadline({ lead, accent }: { lead: string; accent: string }) {
  return (
    <>
      {withBrand(lead)} <span className="text-sky-300">{withBrand(accent)}</span>
    </>
  );
}
