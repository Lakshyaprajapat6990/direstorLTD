// The click target of one editable text in the website editor's page preview: `data-cms` holds where the text sits in the
// "pages" content (for example "about.paragraphs.0"). On the public website `edit` is false and nothing is added.
export type CmsAttrs = Record<string, string>;

export function cmsAt(edit: boolean | undefined, path: string): CmsAttrs {
  return edit ? { "data-cms": path } : {};
}
