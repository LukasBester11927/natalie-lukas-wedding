# Natalie & Lukas: wedding website

A static site with no build step and no server. Upload this folder as it is.

```
index.html                  the whole site (styles and script included)
images/                     natalie-lukas.jpg (main photo, original file, unedited), sketches/ (the pencil drawings)
rsvp-google-apps-script.gs  free RSVP backend that saves to a Google Sheet
```

## 1. Connect RSVPs (Google Sheet)
**You control who is invited. Guests only control whether they attend.** Each invitation lists named
people (an individual, a couple or a household). Guests can't add a plus-one, change a name or add
anyone. The backend ignores anything not on the invitation.

1. Create a Google Sheet, open Extensions → Apps Script, paste `rsvp-google-apps-script.gs`, and run
   **setupSheet**. This creates the **Dashboard**, **Guest list** and **RSVP log** tabs.
2. Fill in the Guest list, one row per person: Invitation (e.g. "Sarah & Michael"), Friday drinks
   ("Yes" if they're invited to The Night Before), First name, Surname. `guest-list-template.csv`
   shows the layout.
3. Put your website address in Dashboard cell B2, then run **generateCodes**. Every invitation gets a
   private code (e.g. NL-7K3QPX), and the **Personal RSVP link** column fills in. Send each household
   its link. It opens their invitation directly, so they don't need to type anything.
4. Deploy as a Web app (Execute as: Me, Access: Anyone). Then paste the `/exec` URL into
   `const RSVP_ENDPOINT = ""` near the bottom of `index.html`. Until then the form runs in preview mode.

Guests can also find their invitation by typing their code or their full name. Set
`ALLOW_NAME_LOOKUP = false` to allow codes and links only. Only an exact match opens an invitation,
so nobody can browse the list. Guests can come back with the same link and update their answers.

**Dashboard:** total invited, confirmed, declined and outstanding guests; Friday invited and attending;
everyone's dietary requirements; the invitations that still have to reply; and the Friday attendees.
Every RSVP is also emailed to lmbester@yahoo.com. To export, use Guest list → File → Download → CSV.

## Two layouts
- `index.html`: one long scrolling page with a MENU button.
- `tabs.html`: the same content in four tabs: Home & RSVP, Where to stay, Getting here, Guest guide (which also holds Places to see and Safari).
  Both are generated from the same code; `tabs.html` only adds `class="tabs"` to the `<html>` tag.
  To make the tabbed version the main site, rename `tabs.html` to `index.html`.

## 2. Put it on your domain (free options)
- **Netlify:** go to app.netlify.com/drop and drag this folder in. Then open Domain settings → Add custom domain and follow the DNS steps.
- **Cloudflare Pages:** Workers & Pages → Create → Pages → Upload assets. Then go to Custom domains.
- **GitHub Pages:** push the folder to a repo, then Settings → Pages → Deploy from branch, and add your domain under Custom domain.

All three provide HTTPS automatically.

## 3. Things to fill in later (search index.html)
- Ceremony time: `WEDDING_START` in the script (drives the countdown)
- Dress code (Guest guide → "What to wear")
- Childminding details, once the nanny is arranged (Guest guide → "Little ones")
- RSVP deadline
- The Night Before venue and time, if you want to show them

## 4. Turning on the wedding menu
The menu with starter and main choices is built in but hidden for now. To show it in the RSVP form,
open `index.html`, find `const SHOW_MENU = false;` near the bottom and change it to `true`.
Guests' choices then appear in the Starter and Main meal columns of your RSVP sheet and in the RSVP emails.
