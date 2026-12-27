# Mercy College of Nursing website

Public website, student portal and admin panel. Plain HTML, CSS and JavaScript with no build step.

## Run it

```
npx serve -l 3000 .
```

Open http://localhost:3000

## Show it to a client

Open `http://localhost:3000/index.html?demo=1`. The yellow bar switches between the website, the student portal and the admin panel. Demo mode uses invented people, keeps everything in that browser tab, and sends nothing to the server. "Start over" restores the sample data and "Leave demo" goes back to the real site.

To switch demo mode off on a live site, set `demoAllowed: false` in `js/config.js`.

## Change things

| What | Where |
|---|---|
| Name, phone, email, social links, programmes, admissions open or closed | `js/config.js` |
| Server address | `API_BASE` in `js/config.js` |
| Colours and type | the variables at the top of `css/base.css` |
| Page text and photos | `index.html`, `img/site/` |
| Starter news posts | `js/posts.js` |

The college name also appears in the text of each HTML page and in the gate drawing in `index.html`.

## News posts

Choose the type Event to give a post a date, start time and place. Events appear under "Coming up" until their day is over, then move into the list with the other posts.

The admin post editor works in demo mode. On the live site it needs post routes on the server (listed in `js/config.js`). Once they exist, set `postsApi: true`.
