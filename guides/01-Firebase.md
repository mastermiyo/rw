# Connect the website to Firebase

Allow the Rebirth account owner to complete all Google prompts. Keep the mailbox password private. Use a new project so an existing site's rules and content stay intact. These instructions assume a computer, a current Node.js LTS release and the Firebase CLI. Run commands from the folder containing package.json.

## Preview first

Run `npm test` and `npm run dev`. Open the printed localhost address. A default checkout runs in practice mode. It uses local browser storage and cannot send email. Stop the local server with Ctrl+C. The standalone HTML preview always remains a practice copy.

## Create the project

1. Sign in to [Firebase Console](https://console.firebase.google.com/) with the owner account. Create a project on Spark. Analytics is optional and unused. Keep billing disconnected. Use classic Hosting.
2. Under Build, open Authentication. Enable Google under Sign-in method. Choose the correct support address. Disable unused providers. Under Authentication settings, confirm the authorized domains include the Firebase Hosting domain and your custom domain if using one. Add localhost only if needed for a temporary test, then remove it.
3. Create a Cloud Firestore database named (default), Standard edition, production mode. Choose the location deliberately, for example Montréal if available. Leave public access locked until you deploy the rules.
4. In Project settings, register a Web app. Copy its public configuration object. Edit public/config.js to look like this, substituting the supplied values. Leave newsletter empty for the first deployment.

```js
const CONFIG = {
  firebase: {
    apiKey: "PUBLIC_WEB_API_KEY",
    authDomain: "PROJECT_ID.firebaseapp.com",
    projectId: "PROJECT_ID",
    appId: "WEB_APP_ID",
    messagingSenderId: "SENDER_ID"
  },
  newsletter: ""
};
```

The web configuration identifies the project. Never add a service account, a private key or a password. If Firebase configuration is non-null but invalid, the site reports a connection problem and keeps Studio closed. Google sign-in uses a popup. Test it in a top-level tab on the authorized domain. The embedded AI Studio preview can restrict popup authentication.

## Deploy with the account owner

Replace PROJECT_ID with the exact project ID in every command. Confirm the target before deploying. Use a dedicated project. Deploying rules replaces the target database's rules. The existing firebase.json defines both targets, so skip firebase init.

```sh
npm install -g firebase-tools
firebase login
firebase projects:list
npm test
node tools/build.mjs --production
firebase deploy --only firestore:rules --project PROJECT_ID
firebase deploy --only hosting --project PROJECT_ID
```

The Hosting predeploy step rebuilds dist and omits practice data. It will stop if the public Firebase values are missing. The development source, the writer's desk, tests, guides and Google mail script stay outside the hosted folder. If you only change the mailing URL later, redeploy hosting alone.

## First sign-in

Open https://PROJECT_ID.web.app/#/studio and use rebirth.worshippers@gmail.com. Verify the sign-in screen does not say Local practice. The initial site starts with an empty archive, no recordings and no gatherings. Create the first real issue or import a reviewed example. Leave its email date blank. Save draft, preview it, and publish when approved. Check a fresh signed-out tab.

A visitor can read exactly edition/public by document ID. A verified Google token for the specified account is required to read edition/draft and history, or to write. Other Google users can complete Google authentication but are signed out of Studio and denied by Firestore. Session state lasts for the browser session. Enable two-step verification and keep recovery details with the account owner.

## Data and recovery

Each edition document contains a JSON string named body, a revision and a server timestamp. Publishing commits the whole draft and public document together and snapshots the previous public document in history. A stale revision is rejected. Open Backups and export unsaved changes before reloading. Studio lists eight recent cloud snapshots. Older history remains in Firestore until the owner manages it there.

The edition has a 750,000-byte safety limit. The archive, normalized email blocks and settings share that budget. Review size and Spark usage as the archive grows. Export and plan a per-issue migration before reaching the limit so old links survive. Small compressed covers share this limit. Use HTTPS image links to conserve space. No Cloud Functions or Cloud Storage are required. Keep this separate from other projects. Enforcing App Check on Firestore without adapting the server-side mail reader will block its public REST read.

## References

- [Firebase plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)
- [Hosting deployment](https://firebase.google.com/docs/hosting/quickstart)
- [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin)
- [Web modules](https://firebase.google.com/docs/web/alt-setup)
- [Security rules and authentication](https://firebase.google.com/docs/rules/rules-and-auth)
- [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions)
