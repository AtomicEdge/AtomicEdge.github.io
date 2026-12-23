# Various Geekery

This is the one-page site for Various Geekery. It is a set of plain files: a browser can open `index.html` directly. There is no build step.

The home page lists four sections. Each section opens its own details page. Projects on GitHub opens a list, and each project opens its own details page.

## Change a section

1. Open `index.html` in a text editor.
2. Find the commented block for that section. Each block starts with `SECTION:` and the name.
3. Change the name inside `<span class="link-name">...</span>` and the short line inside `<span class="link-desc">...</span>`.
4. Open the details file named in that block, for example `instagram.html`.
5. Change the same name in the heading, and edit the description, keywords, image, or visit address there.
6. Save both files.

The visit address is the `href="..."` on the link with `class="visit"`. Keep the quotation marks, and include `https://`.

The Twitch section is named **Atomic Edge on Twitch**. If that stream is renamed, change the name in `index.html` and in `twitch.html`.

## Change the projects list

Open `projects.html`. The introduction is the paragraph under the heading. Each project has its own commented `PROJECT:` block.

## Add a project

1. Copy `omnigrid.html` to a new file, for example `new-project.html`.
2. In the new file, change the page title, heading, description, keywords, and images.
3. Open `projects.html`.
4. Copy one whole `PROJECT:` block, including its comment.
5. Paste the copy just above the comment that says `TO ADD ANOTHER PROJECT`.
6. Point `href="..."` at the new file, and change the name and short line.
7. Save the files.

Leave the empty `<span class="link-index">` as it is. The page numbers the rows automatically.

## Switch on a project's visit link

Some projects have no public address yet. OmniGrid: Idle is one of those: the page shows “The code isn't public yet.” and the visit link is commented out.

When there is a public address:

1. Open the project file, for example `omnigrid.html`.
2. Find the comment that starts with `VISIT LINK`.
3. Delete the line that says the code isn't public yet.
4. Remove the comment markers `<!--` and `-->` around the visit link.
5. Replace the placeholder address in `href="..."` with the real address.
6. Save the file.

## Remove a section or a project

Delete the whole commented block for that row. If it was a project, you can also delete its details file. The remaining rows will close up and renumber themselves.

## Files

- `index.html` — the home page
- `instagram.html`, `youtube.html`, `twitch.html` — section details
- `projects.html` — the projects list
- `omnigrid.html` — OmniGrid: Idle
- `styles.css` — colours, layout, and type
- `site.js` — the expanding view; the pages still work if this file is missing
- `assets/` — favicon, share image, fonts, and pictures
- `CNAME` — tells GitHub to use variousgeekery.com; leave it in place
- `.nojekyll` — tells a static host to serve the files as they are

The fonts are Syne and Familjen Grotesk. Both are under the SIL Open Font License. The licence files are in `assets/fonts/`.
