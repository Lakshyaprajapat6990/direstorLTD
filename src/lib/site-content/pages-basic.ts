// The built-in header, footer and Corporate structure text. Kept apart from pages.ts (which needs server-only constants for the
// policy pages) so components that also run in the browser, such as the home page inside the website editor, can use it.
export const DEFAULT_HEADER_LABELS = {
  home: "Home",
  about: "About us",
  signIn: "Sign in",
  freeAccount: "Free account",
  explore: "Explore UK data",
  // Shown under the logo: the phone number (tap to call) and a WhatsApp link. Leave one empty to hide it.
  phone: "0333 222 4444",
  whatsappLabel: "WhatsApp",
  whatsappNumber: "447773446666",
};
export const DEFAULT_FOOTER_LABELS = {
  copyright: "DIRECTOR.LTD. Contains public sector information from Companies House, licensed under the Open Government Licence.",
  about: "About us",
  contact: "Contact us",
  cookiePolicy: "Cookie policy",
  privacyPolicy: "Privacy policy",
  signIn: "Sign in →",
};
export const DEFAULT_CORPORATE = {
  eyebrow: "Ownership data · planned",
  heading: "Corporate structure",
  text: "Parent companies, subsidiaries and beneficial ownership are not part of the data DIRECTOR.LTD holds today, so none is shown or implied. Each company record has a Corporate structure section that will light up if verified data is added.",
  items: ["Parent company · planned", "Subsidiaries · planned", "Beneficial owners · planned"] as [string, string, string],
};
export type HeaderLabels = typeof DEFAULT_HEADER_LABELS;
export type FooterLabels = typeof DEFAULT_FOOTER_LABELS;
export type CorporateText = typeof DEFAULT_CORPORATE;

// The cookie banner shown at the bottom of public pages. The banner runs in the browser, so its built-in text lives here too.
export const DEFAULT_COOKIE_BANNER = {
  title: "Cookies on DIRECTOR.LTD.",
  text: "We use strictly necessary cookies to keep you signed in and the site secure. With your permission we also use Google Analytics to see how the site is used, and load YouTube or Vimeo videos. We do not use advertising cookies.",
  policyLink: "Cookie policy",
  settings: "Cookie settings",
  reject: "Reject non-essential",
  accept: "Accept all",
};
export type CookieBannerText = typeof DEFAULT_COOKIE_BANNER;

// Company details (footer, Contact and About us). Empty until the site owner fills them in; an empty line is simply not shown.
export const DEFAULT_COMPANY = { heading: "Contact details", name: "DIRECTOR.LTD", address: "", phone: "", email: "" };
export type CompanyDetails = typeof DEFAULT_COMPANY;
export const hasCompanyDetails = (c: CompanyDetails) => Boolean(c.address || c.phone || c.email);

// Small home page texts that sit next to live figures or fixed buttons (the figures and the notes about them stay in code).
export const DEFAULT_HOME_EXTRAS = {
  signupButton: "Create Your Free Account",
  signupNote: "Free to join. No payment details needed.",
  region: "United Kingdom",
  companiesCaption: "companies · Companies House",
  sourceLabel: "Source:",
  sourceName: "Companies House",
  allFiltersLink: "See all filter fields →",
  openLink: "Open",
  statCompanies: "UK companies",
  statActive: "Active companies",
  statDirectors: "Companies with confirmed directors",
  statFilters: "Filter fields",
  statStrikeOff: "Strike-off filings supported",
};
export type HomeExtras = typeof DEFAULT_HOME_EXTRAS;
