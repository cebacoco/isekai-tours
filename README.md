# Cébaco tours website

A static website. No server, no build step, no secret keys.

## Put it online (GitHub Pages)
1. Make a new public repository and put all these files in it.
2. Settings > Pages > Deploy from a branch > main > / (root) > Save.
3. After about a minute the website is live.

## Change texts
**Prices and discount codes: [PRICES.md](PRICES.md).** All texts, the email and the booking rules are in `texts.txt`. English is `.en`, Spanish is `.es`.
To keep the texts in another repository, paste its raw link in `config.js`.
GitHub can need about 5 minutes to show a changed raw file.

## Booking emails
Three ways, the website takes the first one that is filled in `texts.txt`:
1. `script`: your Google script, see below. Saves bookings in a sheet and sends the follow-up email.
2. `web3forms`: a free access key from web3forms.com. Write your email there, get the key by email, paste it. Bookings arrive in that email.
3. Nothing: the guest's own email app opens with the request, and the guest presses Send.
If 1 or 2 is down, the guest gets a button for way 3, so no request is lost.

## Booking emails + automatic follow-up email (free, about 10 minutes, one time)
This uses a small script in your own Google account. Bookings are saved in a Google Sheet, both sides get an email,
and one day after the last day of the tour the guest gets the questions by itself.
1. Open sheets.new and give the sheet a name, for example Cebaco bookings.
2. Extensions > Apps Script. Delete what is there and paste all of `google-script.gs`.
3. In the first lines, write the address of your website in `WEBSITE`. Save.
4. Choose the function `setup` at the top, press Run and allow access.
5. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Deploy, and copy the link that ends in /exec.
6. Paste the link in `texts.txt`: `script = https://script.google.com/macros/s/.../exec`
7. Make one test booking with your own email.

Somebody did not travel? Write `no` in the column Follow-up of the sheet.
Texts and questions of the follow-up email: `[followup]` and `[feedback.1]`, `[feedback.2]`... in `texts.txt`.
A normal Gmail account sends to about 100 addresses a day.

## Extras
The paid options of the one day tour are the blocks `[extra.1]`, `[extra.2]`... in `texts.txt`. Delete a block to hide it. Real photos: `extra-sup-1.jpeg`, see the line `photo =`.

## Prices and discount codes
Everything is in `PRICES.md`: tours, extras, and one column for each code. `0` shows FREE. The words for a code are in `texts.txt`, blocks `[code]` and `[code.hakuna]`.
Guests type the code in the booking form or in the extras. The code and the price they saw come with the booking email. An unknown code is sent too, marked "not known".
Everybody can read the codes on GitHub, so check that the guest really comes from your partner.

## Moon calendar
The website counts the half, new and full moons by itself, for the day a guest opens it. Texts and number of good days: `[moon]` in `texts.txt`.
To show the calendar in another window, write `moon = half` (or `new`, `full`, `new full`) in its block.

## Real photos
The website looks in `photos_repo` (texts.txt). Name a photo like the legend, a minus and a number: `hammocks-1.jpeg`, `hammocks-2.jpeg`.
jpeg, jpg, png and webp all work. No photo = the moving drawing is shown. New photos can need 10 minutes to appear.
Every legend has its name in `texts.txt`, in the line `photo =`. **Photo raft behind the boat:** it shows every photo with `-gal-` in the name, like `beach-gal-1.jpeg`. `hammocks-gal-1.jpeg` is shown in both places: in Hammocks and on the raft.
**Animals and fruits** have no label, tap the drawing with the strong black line: `bird-1`, `land-1` (iguana), `marine-1` (whale shark next to the boat), `fruit-1` (fruit trees).
A photo that starts with `-gal-` is only on the raft. The raft starts with lagoon and pool (`gallery_first` in texts.txt), the others are mixed.
Keep photos under about 500 KB, so they load fast on the phone.

## Files
- `PRICES.md` all prices and discount codes
- `texts.txt` all texts
- `config.js` link to the texts
- `google-script.gs` bookings and follow-up email, goes into Google, not needed on the website
- `scenes.js` where the figures and tap areas are
- `app.js`, `style.css`, `index.html` the page
- `img/` drawings, `fonts/` Luckiest Guy and Rubik (Open Font License)
