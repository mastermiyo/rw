# Publish one issue of SEEDS

## Before you begin

Collect the writer’s final HTML, approved display name and permission to publish. Record which month the letter belongs to, the passage reference, a short introduction and the approved send date. Keep one final file per writer in a private editorial folder. An issue can credit several people on one byline.

## Bring the article into Studio

1. Sign into the live Studio. Choose SEEDS and New letter. To correct an existing issue, choose Edit beside that exact letter. Editing keeps the shared URL.
2. Select Import a contributor’s final HTML and choose the file. Use the importer directly for unfamiliar files. You do not need to execute or open their HTML first.
3. Review title, author, issue date, reference, cover and archive introduction. Writer exports carry these fields. Other documents may require manual entry. An import clears the send date.
4. Inspect Article HTML. Remove duplicate headings, signatures or navigation left by external editors. The importer reads the article element first, then main, then the fragment. It rebuilds the text using the site's own formatting. Headings, quotations, italics, paragraphs and HTTPS links survive. Lists become bullet paragraphs. Images, embeds, trackers, styles, scripts and active controls are removed.
5. Choose Read preview. Check the byline, paragraph breaks, links, pull quote and prayer. Close the preview. Download HTML to keep an archival copy. Select Apply to draft, then Save draft.
6. Use Preview site. Open SEEDS, search for the title and read the letter on your phone. Ask the writer to review the exported file if there are substantive edits.

## Publish and send

For a web-only letter leave Email on empty. Publish site when the letter should become public. The issue date is a display and sorting date. Publishing makes it immediately readable, even if the issue date is in the future.

To check the real email formatting, first publish the approved issue with no email date. Give the mailing operator its URL slug. They can run proof_ as described in 02-Email.md. After approval, edit that same letter, set Email on, apply it, save and publish again. Only a published issue with a send date enters the queue.

Use a single scheduled issue per month. For a first-of-month rhythm, set the first day of the intended month. Other contributors can have web-only letters that month. The email contains the full selected letter and a link to its public page. Publishing a change does not resend a letter already marked as sent.

## When a correction is urgent

Ask the mailing operator to pause delivery first. Correct the existing article, review, publish and confirm its original link still works. Check the delivery sheet before resuming. If some copies were already sent, decide whether to publish an editor’s note. Do not delete delivery records to force another send.

## HTML fragment example

```html
<article>
  <p>There was one chair left beside the door.</p>
  <h2>Room for one more</h2>
  <p>Someone moved a coat and made space.</p>
  <blockquote>Whom could we make room for this week?</blockquote>
  <p><em>Lord, help us notice the person at the door. Amen.</em></p>
</article>
```

Keep the article under 32,000 HTML characters. When copying HTML by hand, place the title and byline in the form fields rather than repeating them in the body.
