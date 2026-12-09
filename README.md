# Natalie & Lukas: wedding website

A static site with no build step and no server. Upload this folder as it is.

```
index.html                  the whole site (styles and script included)
images/                     natalie-lukas.jpg (main photo, original file, unedited), sketches/ (the pencil drawings)
rsvp-google-apps-script.gs  free RSVP backend that saves to a Google Sheet
```

## 1. Connect RSVPs to the private tracker

Use **Natalie & Lukas — Wedding Guest Management 2027** in Google Drive. It has five tabs:
Guests, Invitations, Menu totals, Friday evening and Dashboard.

1. Open the tracker, choose Extensions → Apps Script, paste `rsvp-google-apps-script.gs` into
   the editor, save, and run **setup** as the tracker owner.
2. In Dashboard, set the website URL and RSVP deadline. The deadline runs through the end
   of the chosen day in Johannesburg. A blank deadline leaves replies open.
3. Add one row per person in Guests. Use a unique group name for each invitation and give
   people sharing an invitation exactly the same group name. Set Approved guest to Yes and
   mark Friday evening invitation individually. Use Wedding RSVP → Sync invitations to create IDs
   and links. Run it again after adding guests or changing group names.
4. Deploy the Apps Script project as a Web app, with Execute as set to Me and access set to Anyone.
   Set `RSVP_ENDPOINT` to the resulting `/exec` URL in both HTML layouts. Keep the tracker’s
   sharing restricted to the organisers. Deploy a new script version when backend code changes.
5. Verify the live connection with dummy records before sending real links. Send each group
   only its own link from Invitations. Guests can reopen the link and update their RSVP
   until the deadline. The sheet holds the latest answers and preserves the first submission date.

The website shows a confirmation after the backend reports a successful save. Keep dish names
and dietary tags in sync between both layouts and the Menu totals tab if the menu changes.

## Layout
- `index.html` (the live site): tabs across the top: Home & RSVP, Where to stay, Getting here, Guest guide
  (Guest guide also holds Places to see and Safari).
- `scroll.html`: the same content as one long scrolling page, kept as a backup.
- `tabs.html`: a copy of `index.html`, so older links to it keep working.
  The only difference between the files is `class="tabs"` on the `<html>` tag.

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

## Invitation email
`email/invitation-email.html` is the RSVP email, styled like the site. Its images are hosted in
`images/email/`, so they load in guests' inboxes. It has two placeholders per invitation:
`{{Invitation}}` (e.g. "Sarah & Michael") and `{{RSVP link}}` (that invitation's personal link from the
Invitations tab). Use a Gmail mail-merge add-on with a draft made from this page, or open
https://simplythebesters.com/email/invitation-email.html, copy everything into a new Gmail message and
replace the two placeholders by hand.
