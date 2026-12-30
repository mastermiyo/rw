# Set up SEEDS email

Use rebirth.worshippers@gmail.com for both Google Sheets and Apps Script. One Google Sheet holds private subscription and delivery records. The script reads only the published website. Nobody needs to open the website for the schedule to run.

## Create the private list

1. Create a blank Google Sheet called SEEDS mailing list. Keep sharing restricted. Copy the ID between /d/ and /edit in the address.
2. At [Apps Script](https://script.google.com/), create a standalone project named SEEDS delivery. Replace Code.gs with the contents of backend/Code.gs.
3. In Project Settings, enable display of appsscript.json. Open that manifest in the editor and replace its contents with backend/appsscript.json. Save. Check that the time zone is America/Regina.
4. In Project Settings, add the following Script Properties by name. Use the exact case.

| Name | Value |
| --- | --- |
| PROJECT_ID | The same Firebase project ID used for deployment |
| DATABASE_ID | Firestore database ID (leave `(default)` if using default DB, otherwise your custom database ID) |
| FIREBASE_API_KEY | The public Firebase Web `apiKey` (enables verified admin token checks from SEEDS Publisher) |
| SITE_URL | The HTTPS site origin, such as https://PROJECT_ID.web.app, without a trailing slash |
| SHEET_ID | The private Sheet ID copied above |
| CONTACT_LINE | The approved Rebirth mailing address and contact details for the footer |
| DELIVERY | OFF |
| EXEC_URL | Set this after deploying the web app |
| PROOF_ID | Optional issue slug from the end of its web link. Leave unset for the latest issue |

5. In the Apps Script editor, select init_ in the function list and run it. Review and authorize the required access as the owner. Verify the Readers, Deliveries and Campaigns tabs appear. Keep the Sheet restricted. Never publish it to the web or upload it to Gemini.

## Connect the public form

Choose Deploy, New deployment, Web app. Execute as the deploying Rebirth account. Set access to Anyone, including people without a Google account. If this option is unavailable, keep subscriptions paused until the account can host an anonymous endpoint. Do not make the Sheet public.

Copy the production URL ending /exec into the EXEC_URL property and into newsletter in public/config.js. Redeploy Firebase Hosting. A visitor submits a normal POST and a Google-hosted receipt opens in a new tab. The reader follows the confirmation email and presses the confirmation button. Link previews alone cannot change membership. Changes to Code.gs require a new version under Manage deployments. Update the existing deployment to keep the same URL, including older unsubscribe links.

## Test with the owner

1. Keep DELIVERY set to OFF. This blocks scheduled newsletters. Confirmation messages and manual proofs still work.
2. Publish one approved web-only letter through Studio. Run proof_ in the Apps Script editor. Only the Rebirth account receives this proof. Check the title, writer, links, footer, phone layout and reply address. Email apps use available fallback fonts when brand fonts are unavailable.
3. In a signed-out browser, subscribe using a test inbox you control. Verify pending, then active after pressing Confirm subscription. Confirmation expires after 48 hours. Only one request per address is accepted in 24 hours and at most 24 per rolling day overall. Use the latest message. These limits reduce abuse but cannot prevent all automated requests.
4. For a full test, keep only the consenting test inbox active. Set the issue email date to today, publish it, set DELIVERY to ON and run sendBatch_ once. Repeat and verify only one delivery. Use Unsubscribe and confirm the row becomes stopped. Put DELIVERY back to OFF. Use a separate test project and sheet for this rehearsal if the real campaign will use the same month. The test consumes that month's slot on that sheet.
5. When ready for launch, run install_ once to create the daily trigger. Verify it in Triggers, set DELIVERY to ON, and review the first scheduled send in Executions and the Sheet. No message is created automatically when a month lacks an approved issue.

## Delivery policy and operating limits

Schedule one issue per calendar month. The daily trigger runs around 9 to 10 am Regina time. A mailing dated today after the trigger runs begins the next day. The script considers dates from today through 27 days ago. It takes an audience cutoff at the first run, so later readers start with the next letter. Each eligible address receives a separate message. Unsubscribing removes eligibility even during a multi-day send.

The Gmail consumer limit listed by Google is currently 100 Apps Script email recipients per day. Actual remaining quota controls the script. It sends up to 70 letters per scheduled run, leaves at least 10 recipients in reserve and stops after about four minutes. A list of 140 could take two or more days. Quotas can change. Review limits regularly. For large lists, stronger abuse controls, bounce reporting or guaranteed campaign timing, migrate to a dedicated mailing provider. This script does not process bounces or guarantee inbox delivery.

## Stop, correct or resume

Set DELIVERY to OFF to stop the next recipient or batch. For one campaign change its Campaigns status from open to paused. Switch back to open to resume within the 28-day window. Keep the same issue ID. The script reads the current published article for each batch, so avoid revising it halfway through a send. To cancel a queued letter, clear its email date and publish. Already delivered messages cannot be recalled.

The delivery ledger protects against repeat sends by month and email. A sending or review entry is held for manual checking. Verify with the recipient or other delivery evidence before removing only that ledger row for a known failed attempt. A sent entry means Google accepted the send request. To handle a removal request, stop the subscription and follow the fellowship's retention policy for the reader and delivery rows. Never sort or edit the Sheet during an active batch. Review and clear obsolete pending requests regularly.

[Quotas](https://developers.google.com/apps-script/guides/services/quotas) · [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable) · [Web apps](https://developers.google.com/apps-script/guides/web) · [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) · [Firestore REST](https://firebase.google.com/docs/firestore/use-rest-api)

## Blog posts and next-morning alerts

Update Code.gs and appsscript.json in the existing Apps Script project. Confirm DATABASE_ID matches public/config.js and the trigger owner has Firestore read and update access. Run install_ once and authorize the new datastore scope. Update the existing web app deployment to a new version, keeping its URL. Check the releasePosts_ and sendBatch_ triggers. DELIVERY=ON controls email independently of publication.

Under Subscriptions, tick Alert list for the readers to include. In Publisher choose Blog only, Selected list or All active subscribers. Publish now or schedule in Regina time. The five-minute check only releases newly scheduled posts. Reschedule older manual entries if needed. The daily 9 to 10 am job uses the actual release date. List membership is checked at delivery and only readers subscribed by release qualify. Older monthly subscriptions are capped at one post alert per month. A separate manual campaign for the same post supersedes automatic alerts. Quota overflow carries forward to later mornings.
