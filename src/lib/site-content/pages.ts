import { z } from "zod";
import { MEDIA_ID } from "./sections";
import { MONITORING_TEXT } from "@/components/staff/monitoring-text";
import { RESET_TOKEN_TTL_MS } from "@/lib/auth/password-reset";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/staff/sessions";
import { CONSENT_VERSION } from "@/lib/customer/consent-text";
import { DEFAULT_COMPANY, DEFAULT_COOKIE_BANNER, DEFAULT_HOME_EXTRAS, type HomeExtras, DEFAULT_CORPORATE, DEFAULT_FOOTER_LABELS, DEFAULT_HEADER_LABELS, type CompanyDetails, type CookieBannerText, type CorporateText, type FooterLabels, type HeaderLabels } from "./pages-basic";

// Editable text for everything outside the home page body: header buttons and links, the footer's bottom line, the "Corporate
// structure" section, the About us, Contact, Privacy policy and Cookie policy pages. Stored as its own content row (key "pages"),
// next to the home page content. Only TEXT is editable: link destinations, the cookie table (generated from the code that sets each
// cookie) and the live figures stay in code.
//
// Paragraphs and list items are plain text with three small, safe formats (see InlineText.tsx):
//   **bold**          [label](/path or https://...)          [[cookie-settings]] (the button that reopens the cookie choice)

export const PAGES_KEY = "pages";

export interface LegalBlock {
  kind: "p" | "ul";
  text?: string; // kind "p"
  items?: string[]; // kind "ul"
}
export interface LegalSection {
  heading: string;
  anchor?: "embedded-videos" | "change-your-choice";
  blocks: LegalBlock[];
}
export interface LegalDoc {
  title: string;
  intro: string;
  lastUpdated: string;
  sections: LegalSection[];
}

// The left panel and form heading shared by the sign-in pages.
export interface AuthPanel {
  headlineLead: string;
  headlineAccent: string;
  intro: string;
  points: string[];
  heading: string;
  subheading: string;
}
export interface AuthText {
  login: AuthPanel & { newCustomer: string; createAccount: string; staffNote: string; backHome: string };
  register: AuthPanel & { haveAccount: string; signIn: string };
  forgot: AuthPanel & { unavailable: string; remembered: string; backToSignIn: string };
  reset: AuthPanel & { backToSignIn: string };
}
export const SEO_PAGES = ["home", "about", "contact", "privacy", "cookie", "login", "register"] as const;
export type SeoPage = (typeof SEO_PAGES)[number];
export type SeoText = Record<SeoPage, { title: string; description: string }>;

export interface PagesContent {
  header: HeaderLabels;
  footer: FooterLabels;
  corporate: CorporateText;
  about: {
    eyebrow: string;
    headingLead: string;
    headingAccent: string;
    paragraphs: string[];
    offerHeading: string;
    features: { title: string; text: string }[];
    ctaHeading: string;
    ctaText: string;
    ctaPrimary: string;
    ctaSecondary: string;
    // Up to 4 photos, shown in a row under the intro. Optional.
    photos?: { mediaId: string; alt: string }[];
  };
  contact: { headline: string; intro: string; point: string; heading: string; unavailable: string; back: string };
  privacy: LegalDoc;
  cookie: LegalDoc;
  auth: AuthText;
  cookieBanner: CookieBannerText;
  seo: SeoText;
  company: CompanyDetails;
  homeExtras: HomeExtras;
}

export const DEFAULT_AUTH: AuthText = {
  login: {
    headlineLead: "Companies House intelligence,",
    headlineAccent: "built for professionals.",
    intro: "Search the full UK company register, build custom reports and manage leads, all in one platform.",
    points: ["Build any permutation of Companies House filters", "Save reports that refresh automatically every day", "Manage leads with a built-in CRM and follow-ups", "Role-based access with full Super Admin oversight"],
    heading: "Welcome back",
    subheading: "Sign in to access your dashboard.",
    newCustomer: "New customer?",
    createAccount: "Create a free account",
    staffNote: "Staff: contact your Super Admin for access.",
    backHome: "Back to home",
  },
  register: {
    headlineLead: "Create your free",
    headlineAccent: "DIRECTOR.LTD account.",
    intro: "Register in under a minute, then sign in with the email and password you choose.",
    points: ["Free to join. No payment details needed", "Companies House intelligence for professionals", "Your account is separate from staff and administrator access"],
    heading: "Create your free account",
    subheading: "Tell us who you are and choose a password.",
    haveAccount: "Already have an account?",
    signIn: "Sign in",
  },
  forgot: {
    headlineLead: "Forgot your password?",
    headlineAccent: "We will email you a link.",
    intro: "Enter the email address you registered with. If an account exists for it, you will receive a link to choose a new password.",
    points: ["We email a one-time link to your registered address", "The link works once and expires in 30 minutes", "We never email passwords and never ask for your current one"],
    heading: "Reset your password",
    subheading: "Enter your registered email address.",
    unavailable: "Password recovery by email is not set up on this system yet. Please contact your administrator to reset your password.",
    remembered: "Remembered it?",
    backToSignIn: "Back to sign in",
  },
  reset: {
    headlineLead: "Choose a new password",
    headlineAccent: "for your account.",
    intro: "Set a strong password. Once it is changed, the old one stops working.",
    points: ["Pick a password you do not use anywhere else", "Other devices are signed out once it is changed", "Your role and access stay exactly as they were"],
    heading: "Choose a new password",
    subheading: "This link works once.",
    backToSignIn: "Back to sign in",
  },
};

const SITE_TITLE = "Director.Ltd UK Company Data Information and Solutions, Updated Daily";
export const DEFAULT_SEO: SeoText = {
  home: { title: SITE_TITLE, description: "Search, filter and monitor Companies House company data. Build custom reports, track leads and manage follow-ups in one platform." },
  about: { title: "About us — DIRECTOR.LTD", description: "DIRECTOR.LTD is a UK company data platform built on official Companies House data, and a sister company of UK.company." },
  contact: { title: "Contact us — DIRECTOR.LTD", description: "Send DIRECTOR.LTD a message and we will reply by email." },
  privacy: { title: "Privacy policy — DIRECTOR.LTD", description: "What personal information DIRECTOR.LTD holds about the people who use it, and why." },
  cookie: { title: "Cookie policy — DIRECTOR.LTD", description: "The cookies and similar technologies DIRECTOR.LTD uses, why, and how to change your choices." },
  login: { title: "Sign in — DIRECTOR.LTD", description: "Sign in to DIRECTOR.LTD to search UK companies, run reports and manage follow-ups." },
  register: { title: "Create a free account — DIRECTOR.LTD", description: "Create a free DIRECTOR.LTD account. No payment details needed." },
};

const p = (text: string): LegalBlock => ({ kind: "p", text });
const ul = (...items: string[]): LegalBlock => ({ kind: "ul", items });
const days = (s: number) => `${Math.round(s / 86400)} days`;

export const DEFAULT_PAGES: PagesContent = {
  auth: DEFAULT_AUTH,
  cookieBanner: DEFAULT_COOKIE_BANNER,
  seo: DEFAULT_SEO,
  company: DEFAULT_COMPANY,
  homeExtras: DEFAULT_HOME_EXTRAS,
  header: DEFAULT_HEADER_LABELS,
  footer: DEFAULT_FOOTER_LABELS,
  corporate: DEFAULT_CORPORATE,
  about: {
    eyebrow: "About us",
    headingLead: "UK company data,",
    headingAccent: "made simple",
    paragraphs: [
      "DIRECTOR.LTD helps businesses, researchers and professionals search, check and follow UK companies. All company data comes from Companies House, the official UK register, and is kept up to date automatically.",
      "We are a sister company of [UK.company](https://uk.company), which helps people form and run UK limited companies. Together we cover a company's whole life: from forming it to researching and following it.",
    ],
    offerHeading: "What we offer",
    features: [
      { title: "Search the register", text: "Find any UK company by name, company number or postcode, and open its full record." },
      { title: "Powerful filters", text: "Combine status, industry (SIC code), location, dates and filing deadlines to build exactly the list you need." },
      { title: "Reports that stay fresh", text: "Save a search as a report. It refreshes automatically every day and exports to Excel or PDF." },
      { title: "Built-in CRM", text: "Follow companies, save and flag them, keep notes and contacts, and set follow-up reminders." },
      { title: "Directors and officers", text: "See who runs a company, with officer data fetched from Companies House." },
      { title: "Safe and controlled", text: "Role-based access, activity history and Super Admin oversight for teams." },
    ],
    ctaHeading: "Ready to explore UK company data?",
    ctaText: "Create a free account. No payment details needed.",
    ctaPrimary: "Create your free account",
    ctaSecondary: "Contact us",
  },
  contact: {
    headline: "Contact us",
    intro: "Send us a message and we will reply by email.",
    point: "We reply to the email address you give us",
    heading: "Contact us",
    unavailable: "The contact form is not available right now.",
    back: "Back to the home page",
  },
  privacy: {
    title: "Privacy policy",
    intro: "This page explains what personal information the DIRECTOR.LTD software holds about the people who use it, and why.",
    lastUpdated: "14 December 2026",
    sections: [
      { heading: "What the site is", blocks: [p("DIRECTOR.LTD is a platform for searching and reporting on UK company information published by Companies House. The company information itself is public register data about companies and their officers; this policy is about information about the **people who use the platform**.")] },
      {
        heading: "Information we hold about users",
        blocks: [
          ul(
            "**Account details:** your name and email address, your role and permissions, whether the account is active, when it was created and when you last signed in. Your password is never stored; only a one-way hash of it is kept.",
            `**Sign-in sessions:** the time each session started, was last active and ended, and the browser description (user-agent text) it came from. A session cookie lasts at most ${days(SESSION_MAX_AGE_SECONDS)}.`,
            `**Activity records:** ${MONITORING_TEXT}`,
            "**Free accounts:** which companies a free account has opened, so the free allowance can be applied.",
            "**Optional details (free accounts):** if you choose to add them in Settings, your title, first, middle and last name, business name, address, country, postcode and phone number. None is required. You can change or clear them at any time, and only you (not other customers) can see them in the application.",
            "**Marketing choices:** whether you have allowed marketing emails and/or marketing text messages, and a dated record of each time you changed a choice (what you chose, the wording and version you saw, and when). Both are off unless you turn them on.",
            "**Work you create:** reports, saved companies and flags, notes, follow-ups and contacts you enter, timesheets where used, and a profile picture if you upload one.",
            "**Connected calendar:** if you connect Google Calendar, the account email shown by Google and access tokens, which are stored encrypted.",
            `**Password recovery:** when you ask for a reset link, a one-way hash of the single-use link secret and its expiry time (${Math.round(RESET_TOKEN_TTL_MS / 60000)} minutes) are stored. The link is sent to your registered email address.`,
            "**Security records:** short-lived records of sign-in, registration and recovery attempts (including the email address entered and, where the server can see it, the network address) are used to slow down guessing and abuse and are cleared automatically soon after."
          ),
        ],
      },
      { heading: "What we use it for", blocks: [p("To provide and secure your account, show you your own work, let supervisors see work that was done, apply the free-account allowance, and send the password-reset email you request. If you allow it, Google Analytics also shows us how the public pages are used. We do not use advertising technologies; see the [Cookie policy](/cookie-policy) for the cookies and similar storage it does use.")] },
      {
        heading: "Marketing",
        blocks: [
          p("Marketing emails and marketing text messages are **optional and separate** from running your account. You are never asked to allow them in order to register or to use the account, no box is ticked for you, email and text messages are chosen separately, and you can withdraw either at any time in Settings. Withdrawing does not affect sign-in or anything else on your account. Removing your phone number switches text-message marketing off. The software records your choices; it does not currently send marketing messages itself."),
          p(`The wording of these marketing choices is a **draft (version ${CONSENT_VERSION}) that has not yet been reviewed or approved by a legal adviser**; each choice you make is recorded together with the exact wording and version you saw. Allowing marketing texts never counts as verifying your number for anything, and has no effect on how you sign in.`),
        ],
      },
      {
        heading: "Who it is shared with",
        blocks: [
          ul(
            "The **email provider** configured by the site operator handles password-reset emails (it receives your email address and the message).",
            "**Google**, only if you allow analytics cookies (Google Analytics) or choose to connect Google Calendar.",
            "**YouTube or Vimeo**, only if you allow embedded videos on a page that has one."
          ),
        ],
      },
      { heading: "Your rights", blocks: [p("UK data protection law gives people rights over their personal information, including to see it, correct it, and in some cases have it deleted or restricted, and to complain to the Information Commissioner's Office (ico.org.uk). To use these rights you will need to contact the organisation that runs the site; its details are listed below as not yet provided.")] },
      {
        heading: "Not yet provided",
        blocks: [
          p("The following are not established by the software and have deliberately not been written in. The site owner needs to supply them and have the whole policy reviewed:"),
          ul(
            "The legal name, address and contact details of the organisation responsible for this site, and any data protection contact.",
            "The legal basis for each use of information (including how marketing permission wording should be finalised for UK GDPR and PECR).",
            "How long account, activity and work records are kept, and how deletion requests are handled.",
            "Which email provider sends password-reset emails, and where information is stored."
          ),
        ],
      },
    ],
  },
  cookie: {
    title: "Cookie policy",
    intro: "This page explains the cookies and similar technologies DIRECTOR.LTD uses, why, and how to change your choices.",
    lastUpdated: "14 December 2026",
    sections: [
      { heading: "What cookies and similar technologies are", blocks: [p("Cookies are small text files a website stores in your browser. Similar technologies, such as the browser's session storage and local storage, also keep small pieces of information on your device. Some are essential for a site to work; others are optional. Every one the application uses is listed below.")] },
      {
        heading: "Optional: embedded videos",
        anchor: "embedded-videos",
        blocks: [
          p("A page on this site can contain a YouTube or Vimeo video if an editor adds one. These videos are optional. Their players come from **youtube-nocookie.com** (YouTube, a Google service) and **player.vimeo.com** (Vimeo), and those companies may set their own cookies or read information from your device when a player loads, under their own policies."),
          ul(
            "Until you allow embedded videos, the player is **not loaded**: your browser makes no request to YouTube or Vimeo, and a placeholder is shown instead.",
            "If you allow them and later change your mind, the player is removed from the page straight away. Cookies a provider has already stored on its own domain can only be removed through your browser's settings.",
            "Most pages have no video at all, in which case this setting has no effect."
          ),
        ],
      },
      { heading: "What we do not use", blocks: [p("Apart from Google Analytics, which runs only if you allow it and never on the pages after sign-in, the site does not load any tracking scripts. It does not load advertising scripts, tracking pixels or social-media widgets, and the fonts are served from the site itself rather than from a font provider.")] },
      {
        heading: "Things you start yourself",
        blocks: [
          ul(
            "If a signed-in user chooses to connect Google Calendar, they are taken to Google's own sign-in page. Google's cookies and policies apply there.",
            "If a signed-in user chooses to share a report by WhatsApp or LinkedIn, that site opens in a new tab only after they click.",
            "If you choose “Take a photo” for a profile picture, your browser asks permission to use the camera. This is a browser permission, not a cookie, and the camera switches off as soon as you finish."
          ),
        ],
      },
      { heading: "Changing or withdrawing your choice", anchor: "change-your-choice", blocks: [p("You can review or change your choice at any time with [[cookie-settings]] here, or from the link at the bottom of the home page. Rejecting optional technologies does not affect signing in or any other part of the site. You can also delete or block cookies in your browser's settings; blocking the strictly necessary cookies will stop sign-in from working.")] },
      { heading: "Contact and more information", blocks: [p("Contact details for the organisation that runs this site have not been added to this page yet. How we handle personal information is described in the [Privacy policy](/privacy-policy). General guidance on cookies is published by the UK Information Commissioner's Office at ico.org.uk.")] },
    ],
  },
};

// ---- validation: the only shape stored content may have -----------------------------------------------------------------------

const FORBIDDEN = new RegExp("[\\u0000-\\u001F\\u007F-\\u009F\\u200B-\\u200F\\u2028-\\u202E\\u2060-\\u206F\\uFEFF<>]");
const t = (max: number) =>
  z
    .string()
    .max(max * 4)
    .transform((s) => s.normalize("NFC").trim())
    .pipe(z.string().min(1, "Cannot be empty.").max(max, `Too long (at most ${max} characters).`).refine((s) => !FORBIDDEN.test(s), "Plain text only: no line breaks or < > characters."));
const obj = <S extends z.ZodRawShape>(shape: S) => z.object(shape).strict();
const label = t(60);
// Text that may be left empty (the line is then not shown).
const optional = (max: number) =>
  z
    .string()
    .max(max * 4)
    .transform((s) => s.normalize("NFC").trim())
    .pipe(z.string().max(max, `Too long (at most ${max} characters).`).refine((s) => !FORBIDDEN.test(s), "Plain text only: no line breaks or < > characters."));

const legalBlock = z.discriminatedUnion("kind", [obj({ kind: z.literal("p"), text: t(2000) }), obj({ kind: z.literal("ul"), items: z.array(t(800)).min(1).max(20) })]);
const legalDoc = obj({
  title: t(80),
  intro: t(400),
  lastUpdated: t(40),
  sections: z.array(obj({ heading: t(120), anchor: z.enum(["embedded-videos", "change-your-choice"]).optional(), blocks: z.array(legalBlock).min(1).max(12) })).min(1).max(30),
});

const panel = (points: number) => ({
  headlineLead: t(80),
  headlineAccent: t(80),
  intro: t(300),
  points: z.array(t(120)).length(points),
  heading: t(80),
  subheading: t(160),
});

export const pagesSchema = obj({
  header: obj({
    home: label,
    about: label,
    signIn: label,
    freeAccount: label,
    explore: label,
    // Added later: content saved before these existed gets the built-in value.
    phone: optional(40).default(DEFAULT_HEADER_LABELS.phone),
    whatsappLabel: optional(40).default(DEFAULT_HEADER_LABELS.whatsappLabel),
    // International format, digits only (44 for the UK, no leading 0), as WhatsApp's wa.me links need.
    whatsappNumber: z.union([z.literal(""), z.string().trim().regex(/^\d{8,15}$/, "Digits only, with the country code (e.g. 447700900123).")]).default(DEFAULT_HEADER_LABELS.whatsappNumber),
  }),
  footer: obj({ copyright: t(300), about: label, contact: label, cookiePolicy: label, privacyPolicy: label, signIn: label }),
  corporate: obj({ eyebrow: t(80), heading: t(120), text: t(600), items: z.tuple([t(80), t(80), t(80)]) }),
  about: obj({
    eyebrow: t(80),
    headingLead: t(80),
    headingAccent: t(60),
    paragraphs: z.array(t(1200)).min(1).max(8),
    offerHeading: t(120),
    features: z.array(obj({ title: t(80), text: t(300) })).min(1).max(9),
    ctaHeading: t(120),
    ctaText: t(300),
    ctaPrimary: label,
    ctaSecondary: label,
    photos: z.array(obj({ mediaId: z.string().regex(MEDIA_ID, "Choose an image."), alt: t(160) })).max(4).optional(),
  }),
  contact: obj({ headline: t(80), intro: t(300), point: t(160), heading: t(80), unavailable: t(200), back: label }),
  privacy: legalDoc,
  cookie: legalDoc,
  // Added later: content saved before these existed has no such keys and gets the built-in text.
  auth: obj({
    login: obj({ ...panel(4), newCustomer: t(80), createAccount: label, staffNote: t(160), backHome: label }),
    register: obj({ ...panel(3), haveAccount: t(80), signIn: label }),
    forgot: obj({ ...panel(3), unavailable: t(300), remembered: t(80), backToSignIn: label }),
    reset: obj({ ...panel(3), backToSignIn: label }),
  }).default(DEFAULT_AUTH),
  cookieBanner: obj({ title: t(80), text: t(400), policyLink: label, settings: label, reject: label, accept: label }).default(DEFAULT_COOKIE_BANNER),
  company: obj({ heading: t(80), name: optional(120), address: optional(300), phone: optional(40), email: z.union([z.literal(""), z.string().trim().email("Not a valid email address.").max(120)]) }).default(DEFAULT_COMPANY),
  homeExtras: obj(Object.fromEntries(Object.keys(DEFAULT_HOME_EXTRAS).map((k) => [k, t(120)])) as Record<keyof HomeExtras, ReturnType<typeof t>>).default(DEFAULT_HOME_EXTRAS),
  seo: obj(Object.fromEntries(SEO_PAGES.map((k) => [k, obj({ title: t(70), description: t(160) })])) as Record<SeoPage, z.ZodObject<{ title: ReturnType<typeof t>; description: ReturnType<typeof t> }>>).default(DEFAULT_SEO),
});

export const MAX_PAGES_BYTES = 96 * 1024;

// Built-in texts that were replaced in December 2026 (mostly sentences that stopped being true when Google Analytics was added). A saved copy of these pages keeps its own
// text, so a sentence that is still exactly the old built-in one is replaced when it is read; anything reworded by a person is left alone.
const RETIRED = new Map<string, string>([
  ["DIRECTOR.LTD — Companies House Intelligence Platform", SITE_TITLE], // the first home page title
  ["We use strictly necessary cookies to keep you signed in and the site secure. YouTube or Vimeo videos only load if you allow them. We do not use advertising or analytics cookies.", "We use strictly necessary cookies to keep you signed in and the site secure. With your permission we also use Google Analytics to see how the site is used, and load YouTube or Vimeo videos. We do not use advertising cookies."],
  ["To provide and secure your account, show you your own work, let supervisors see work that was done, apply the free-account allowance, and send the password-reset email you request. We do not use analytics or advertising technologies on this site; see the [Cookie policy](/cookie-policy) for the cookies and similar storage it does use.", "To provide and secure your account, show you your own work, let supervisors see work that was done, apply the free-account allowance, and send the password-reset email you request. If you allow it, Google Analytics also shows us how the public pages are used. We do not use advertising technologies; see the [Cookie policy](/cookie-policy) for the cookies and similar storage it does use."],
  ["We checked the site's code and its content security policy, which only lets pages load scripts, images, fonts and data connections from the site itself. The site does not load analytics, advertising or tracking scripts, tracking pixels or social-media widgets, and the fonts are served from the site itself rather than from a font provider.", "Apart from Google Analytics, which runs only if you allow it and never on the pages after sign-in, the site does not load any tracking scripts. It does not load advertising scripts, tracking pixels or social-media widgets, and the fonts are served from the site itself rather than from a font provider."],
  ["A page on this site can contain a YouTube or Vimeo video if an editor adds one. These are the only optional technologies the site has. Their players come from **youtube-nocookie.com** (YouTube, a Google service) and **player.vimeo.com** (Vimeo), and those companies may set their own cookies or read information from your device when a player loads, under their own policies.", "A page on this site can contain a YouTube or Vimeo video if an editor adds one. These videos are optional. Their players come from **youtube-nocookie.com** (YouTube, a Google service) and **player.vimeo.com** (Vimeo), and those companies may set their own cookies or read information from your device when a player loads, under their own policies."],
  ["**Google**, only if you choose to connect Google Calendar.", "**Google**, only if you allow analytics cookies (Google Analytics) or choose to connect Google Calendar."],
  ["26 October 2026", "14 December 2026"],
]);
function withoutRetired(v: unknown): unknown {
  if (typeof v === "string") return RETIRED.get(v) ?? v;
  if (Array.isArray(v)) return v.map(withoutRetired);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, withoutRetired(x)]));
  return v;
}

export type PagesResult = { ok: true; content: PagesContent } | { ok: false; issues: { path: string; message: string }[] };

export function parsePagesContent(input: unknown): PagesResult {
  let bytes = 0;
  try {
    bytes = Buffer.byteLength(JSON.stringify(input) ?? "", "utf8");
  } catch {
    return { ok: false, issues: [{ path: "", message: "Content is not valid JSON." }] };
  }
  if (bytes > MAX_PAGES_BYTES) return { ok: false, issues: [{ path: "", message: `Content is too large (${bytes} bytes; the limit is ${MAX_PAGES_BYTES}).` }] };
  const r = pagesSchema.safeParse(withoutRetired(input));
  if (r.success) return { ok: true, content: r.data as PagesContent };
  return { ok: false, issues: r.error.issues.slice(0, 25).map((i) => ({ path: i.path.join("."), message: i.message })) };
}
