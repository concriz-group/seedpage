# Quickstart: Talk to an AI in the console

1. `npm test` - the chat loop runs against a scripted provider over the demo site.
2. `npm run cms`, open a site's console, **AI**.
3. With no key: the steps show; paste a wrong key → **Test** says the key did not work.
4. Paste a real Anthropic key → the chat opens; the key shows as its last 4 characters.
5. Ask "which pages are not translated into Spanish?" → an answer, no plan.
6. Ask "create a FAQ page under About with an accordion of three booking questions" →
   a plan with steps in plain words; check in Drive that nothing changed.
7. **Apply** → each step ✓, the AI reports with links; the console shows the page, the
   preview renders it.
8. Ask "add a tag Hiking, titled Trilhas in Portuguese" → plan → Apply → Tags shows it.
9. **New conversation** → empty. Remove the key → the steps show again.
10. `grep -r` the key's last 8 characters in the site's Drive export, the repo and the
    CMS logs → nothing.
