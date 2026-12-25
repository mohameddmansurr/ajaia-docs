import StarterKit from "@tiptap/starter-kit";

/** The one definition of what a document can contain. The editor, import and validation all use it. */
export const extensions = [
  StarterKit.configure({
    // Follow links in a new tab only by choice: a click in the editor should place the cursor.
    link: { openOnClick: false },
    // It would add an empty paragraph on open, which looks like an edit and triggers a save.
    trailingNode: false,
  }),
];
