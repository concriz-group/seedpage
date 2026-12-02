# Feature 079: image descriptions in the editor

Open work item 2 (`docs/next-session.md`). The author interface had no field for an
image's description (alt text), so an image picked in the editor was described by its file
name, which tells a screen reader nothing.

## Requirements

- FR-001 The image field of the component dialog has a "Description" input under the
  picture, for images of the site and images from an address.
- FR-002 The description is the text of the link the cell keeps to the image, which the
  build already publishes as the image's `alt`; it is written the same way on Drive, in a
  folder and on GitHub.
- FR-003 An image kept in a folder or GitHub file (`{ image, alt }`) shows its description
  and, once changed, is written as a link to the same file with the new text.
- FR-004 An image pasted into a Google Doc shows its description read-only, with a hint
  that it is changed in Google Docs (the Docs API cannot write it).
- FR-005 An empty description falls back to the file's name (a link needs a text in a Doc);
  replacing the picture keeps a description already typed.
