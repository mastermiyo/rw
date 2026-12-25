# Rebirth Worship | 1224

Run npm test and npm run dev from this directory with Node 20 or later. No package installation is needed for local testing. Open http://localhost:5173. The standalone Rebirth-Worship.html is an offline copy you can regenerate with npm run pack:preview. Never deploy the practice copy.

## Launch
1. Follow guides/01-Firebase.md to connect Google sign-in, Firestore and Hosting in a dedicated project. Deploy only the generated dist directory via firebase.json. No credentials are supplied.
2. Set up the separate mailing service with guides/02-Email.md. Keep delivery off until the account owner checks a proof and tests opt-in and unsubscribe.
3. Open Menu, then Studio. Follow guides/03-Manager.md for editing, backups and publication. Local practice data stays in that browser. To transfer work, export JSON and restore it as a draft in the connected Studio. Review mailing dates again.

## Letters
Give contributors contributors/SEEDS-Writer.html and guides/05-Writer.md. Writers return exported HTML to the editor. In Studio select SEEDS, New letter, import the file, check the byline, apply, save and preview. Follow guides/04-Publish-HTML.md. The site renders the approved text from Firestore under /#/seeds/issue-slug. The upload is never served as executable code.

## Identity
The source of truth is public/identity/Rebirth-Visual-Manual.pdf. Page 3 supplies the 1224 mark. Original SVGs live under public/marks and the inline versions in public/art.js use currentColor. The two SEEDS marks are artwork. The Visual identity page provides downloads. To update static assets or the manual replace the corresponding files and redeploy. Studio handles content and design options, not the deployment files.

## Google AI Studio handoff
Use handoff/01-Design.txt, then 02-Studio.txt, then 03-SEEDS-Launch.txt in the same project. Start from the complete source. The offline reference can be regenerated with npm run pack:preview.
