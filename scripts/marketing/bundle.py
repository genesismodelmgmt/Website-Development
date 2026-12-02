import os, shutil, zipfile, textwrap
from PIL import Image

SRC = '/tmp/claude-0/social'
NOBANK = '/tmp/claude-0/social-nobank'
OUT = '/home/user/Website-Development/docs/social-pack/ready-to-post'
if os.path.exists(OUT):
    shutil.rmtree(OUT)

def cp(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy(src, dst)

def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(textwrap.dedent(text).lstrip('\n'))

def pdf_from_images(files, dst, width=1620):
    ims = []
    for f in files:
        im = Image.open(f).convert('RGB')
        im = im.resize((width, int(im.height * width / im.width)), Image.LANCZOS)
        ims.append(im)
    ims[0].save(dst, save_all=True, append_images=ims[1:], resolution=150, quality=92)

# ---------------------------------------------------------------- images
ig = f'{OUT}/1-instagram'
for i in range(1, 3):
    cp(f'{SRC}/letter-0{i}.png', f'{ig}/post-1-open-letter/slide-{i}.png')
for i in range(1, 10):
    cp(f'{SRC}/changes-0{i}.png', f'{ig}/post-2-putting-it-right/slide-{i}.png')
for i in range(1, 5):
    cp(f'{SRC}/story-0{i}.png', f'{ig}/stories/story-{i}.png')

li = f'{OUT}/2-linkedin'
cp(f'{SRC}/open-letter.pdf', f'{li}/open-letter.pdf')
pdf_from_images([f'{SRC}/changes-0{i}.png' for i in range(1, 10)], f'{li}/putting-it-right.pdf')
cp(f'{SRC}/landscape-1600x900.png', f'{li}/link-image-1600x900.png')

x = f'{OUT}/3-x-and-threads'
cp(f'{SRC}/landscape-1600x900.png', f'{x}/image-1-1600x900.png')
cp(f'{SRC}/letter-02.png', f'{x}/image-2-letter.png')

web = f'{OUT}/4-website'
cp(f'{SRC}/open-letter.pdf', f'{web}/open-letter.pdf')
cp(f'{SRC}/landscape-1600x900.png', f'{web}/share-image-1600x900.png')

fb = f'{OUT}/6-if-lloyds-has-not-approved'
cp(f'{NOBANK}/changes-08.png', f'{fb}/instagram-post-2-slide-8.png')
cp(f'{NOBANK}/story-04.png', f'{fb}/instagram-story-4.png')
pdf_from_images([f'{NOBANK}/changes-0{i}.png' for i in range(1, 10)], f'{fb}/linkedin-putting-it-right.pdf')

# ---------------------------------------------------------------- copy
LETTER = """
1 December 2026

To the models, bookers, clients and everyone who has been part of Genesis,

I started Genesis in 2020, at twenty-three, in the middle of a pandemic, when the industry had all but stopped. For six years I have given it everything: taking chances on new faces when no one else would, opening doors that were closed to them, and building careers that began with nothing but potential. I am proud of what we built, and of every person who built it with me.

Over the past few months, I let that standard slip. After a year of severe personal circumstances and unexpected events, including a robbery at our office and becoming the victims of fraud, I stepped back to start other ventures, and Genesis paid for my absence. Messages and emails went unanswered. Payments arrived late. Changes that affected you were not explained to you. That is on me, and I am sorry.

I will also be honest about how the past few weeks have felt. Some of the hardest words have come from people I gave a platform and opportunities to when few others would. That has hurt. But a failure of absence is not a failure of character, and it can be put right. It will be.

Every outstanding payment, paid. All outstanding payments have now been paid in full, with an additional 25 per cent on top as compensation for the delay.

An answer, every time. If you believe anything is still owed to you, or anything else is wrong, email contact@genesismodelmgmt.co.uk with "Payments" in the subject line, and you will have a reply within two working days.

£500, from Monday 4 January 2027. Every Genesis model, and every model who joins, will have a separate expenses card loaded with £500, which you can add to Apple Pay, with a weekly allowance on top.

No more chasing. From the same day, every Genesis model will have First Option, a new app that shows your bookings, balance, documents and statements, live, in one place.

Six years of work should not be measured by a few months, and nor should the promises in this letter. Judge us on whether they are kept.

To everyone who has stood with Genesis, and to everyone who spoke up when we fell short: thank you.

With gratitude,

Steven Michael-O'Hara
Founder and CEO, Genesis Model Management
"""
write(f'{web}/open-letter.txt', LETTER)

write(f'{web}/open-letter.html', '<!doctype html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n<title>An open letter from Steven Michael-O\'Hara</title>\n</head>\n<body>\n<article>\n<h1>An open letter</h1>\n' +
      '\n'.join(
          ('<p><strong>' + para.split('. ', 1)[0] + '.</strong> ' + para.split('. ', 1)[1] + '</p>')
          if para.startswith(('Every outstanding payment, paid.', 'An answer, every time.', '£500, from Monday', 'No more chasing.'))
          else '<p>' + para.replace('\n', '<br>') + '</p>'
          for para in LETTER.strip().split('\n\n')
      ) + '\n</article>\n</body>\n</html>\n')

write(f'{ig}/post-1-open-letter/caption.txt', """
An open letter from our founder, Steven Michael-O'Hara.

In recent months we let people down: messages unanswered, payments late. We did not want to answer that with words alone. Every outstanding payment has now been paid in full, with 25 per cent on top, and on Monday 4 January every Genesis model gets First Option, a new app with their bookings, balance, documents and statements, live.

If you think anything is still owed, email contact@genesismodelmgmt.co.uk with "Payments" in the subject line.
""")
write(f'{ig}/post-2-putting-it-right/caption.txt', """
What happens next at Genesis.

Every outstanding payment paid in full, plus 25 per cent. A reply to every message within two working days. From Monday 4 January, every Genesis model gets a £500 expenses card, and First Option, the new app with every booking, your balance within 24 hours of a job, and your statements and documents, live.
""")
write(f'{ig}/stories/what-to-add.txt', """
Story 1: add a link sticker to the open letter post.
Story 2: no sticker needed.
Story 3: no sticker needed.
Story 4: no sticker needed.

Post stories 1 and 2 on the day of the letter. Post 3 and 4 on the day of the "Putting it right" carousel.
""")
write(f'{li}/post.txt', """
Post from Steven's own LinkedIn profile, as a document post: upload open-letter.pdf and paste the text below. Then share it from the Genesis company page.

Two or three days later, post putting-it-right.pdf the same way, using the short text at the bottom.

---- Post 1 (with open-letter.pdf) ----

I started Genesis Model Management in 2020, at 23, in the middle of a pandemic. In recent months I was not present when the people who rely on Genesis needed me: messages went unanswered and payments were late. I apologise to everyone I let down.

We did not want to answer that with words alone. On Monday 4 January every Genesis model gets First Option, a new app with every booking, fee, payment, document and statement, live. No more emailing to ask what you are owed.

Every outstanding payment has now been paid in full with 25 per cent on top, and from 4 January every Genesis model will have a £500 expenses card.

Six years of work should not be measured by a few months. Judge us on whether these promises are kept.

---- Post 2 (with putting-it-right.pdf, two or three days later) ----

What happens next at Genesis: every outstanding payment paid in full, plus 25 per cent; a reply to every message within two working days; and from Monday 4 January, a £500 expenses card and First Option, the new app, for every Genesis model.
""")
write(f'{x}/post.txt', """
Post as a thread from the Genesis account, the same hour as Instagram.

---- Post 1 (attach image-1-1600x900.png) ----

An open letter. In recent months we let people down, and I apologise. Every outstanding payment has been paid in full with 25 per cent on top, and from 4 January every Genesis model gets First Option, a new app with their bookings, balance and statements, live. Full letter below.

---- Reply (attach image-2-letter.png) ----

The full letter. If you think anything is still owed, email contact@genesismodelmgmt.co.uk with "Payments" in the subject line.
""")
write(f'{web}/how-to-publish.txt', """
Add the letter as a page on genesismodelmgmt.co.uk, for example /open-letter, using the text in open-letter.txt (or open-letter.html), with open-letter.pdf as a download and share-image-1600x900.png as the social sharing image. Link to that page from the Instagram bio and from the LinkedIn and X posts.
""")

cp('/tmp/claude-0/raw2/01-sign-in.png', f'{OUT}/5-messages-and-video/1-models-login-screen.png')
write(f'{OUT}/5-messages-and-video/1-models-and-bookers.txt', """
Send BEFORE anything is public, from Steven, by email and WhatsApp, one at a time where you can. Fill in the parts in square brackets for each person. Attach 1-models-login-screen.png: models see the app privately before anyone else does.

Hi [first name],

Before anything goes public, I wanted you to hear this from me.

I have not been there over the last few months, and you have felt it: slow replies, late payments, and not being able to reach me. I am sorry.

[If they were owed money:] Genesis owed you [amount] for [jobs]. With 25 per cent on top for the delay, we have paid you [total], which reached your account on [date]. If anything about that figure looks wrong, reply to this and I will look at it myself.

From Monday 4 January you will have First Option, a new app with your bookings, balance, documents and statements, live (the login screen is attached), and a separate expenses card loaded with £500. You will get your invitation directly.

Tomorrow I am posting an open letter about all of this.

Steven
""")
write(f'{OUT}/5-messages-and-video/2-brandon-andre.txt', """
Send privately, BEFORE the public post. Do not go through the video point by point and do not ask him to take it down.

Brandon,

I have watched your video. I am not writing to argue with it. Some of what was said needed saying, and I should have been there to hear it directly.

Tomorrow I am posting an open letter. Every outstanding payment has been paid in full, with 25 per cent on top, and from 4 January every model gets a new app, First Option, so no one has to chase us again. I wanted you to see it from me first.

If you are open to it, I would be glad to sit down with you, privately or on the record, whichever you prefer.

Steven
""")
write(f'{OUT}/5-messages-and-video/3-clients.txt', """
Send by email the morning the letter posts.

Subject: A note from Steven Michael-O'Hara

Dear [name],

You may have seen comments about Genesis recently. I want you to hear from me directly that I was not as present as I should have been over the last few months, and that our models and bookers felt it.

I have published an open letter setting out what we are putting right: every outstanding payment settled in full with compensation, and from 4 January First Option, a new app that gives our models their bookings, earnings and documents live.

Your bookings and your contacts at Genesis are unchanged.

With thanks for your support,

Steven Michael-O'Hara
Founder and CEO
""")
write(f'{OUT}/5-messages-and-video/4-founder-video-script.txt', """
60 to 90 seconds, to camera, no music, one take is fine. Film vertically for Reels, TikTok and Stories; crop square for LinkedIn. Post the same day as the letter if you can.

I'm Steven, and I founded Genesis.

I started Genesis in 2020, when I was twenty-three. I'm proud of what we've built and the careers that started here.

But over the last few months, I stepped back to start other ventures, and Genesis paid for it. Messages and emails went unanswered. Payments were late. Changes that affected you weren't explained to you. That's on me, and I'm sorry.

Some of what's been said has hurt, especially from people I gave a platform to. But a failure of absence isn't a failure of character, and it can be put right.

So, first: every outstanding payment has now been paid in full, with twenty-five per cent on top. If you think anything's still owed, email us with "Payments" in the subject, and you'll get an answer within two working days.

From the fourth of January, every Genesis model gets a separate expenses card with five hundred pounds on it, and First Option, a new app with your bookings, balance, documents and statements, live, so nobody has to chase us again.

A video doesn't rebuild trust. Keeping promises does. Hold us to it.
""")
write(f'{OUT}/5-messages-and-video/5-replying-to-comments.txt', """
For the first 48 hours, Steven replies himself. Short, calm, never defensive. Never delete critical comments that are not abusive. Never reply with legal language.

"You still owe me money"
  I'm sorry. Email contact@genesismodelmgmt.co.uk with Payments in the subject, or DM us your details. I'll look at it myself today.
  (Then do.)

"This is just PR"
  Fair to say. Judge it on whether the payments land.

"An app doesn't fix anything"
  You're right that it doesn't on its own. Paying what's owed comes first, and that's done. The app is so nobody has to chase us again.

Anything about the robbery, the fraud or your private life
  I'd rather not go into it. What matters is putting things right.

Anything about a specific person or dispute
  I'd rather talk to you directly. Email contact@genesismodelmgmt.co.uk, Payments in the subject.

Abuse, threats, or attacks on staff
  Do not reply. Hide or report.
""")

write(f'{OUT}/00-READ-FIRST.txt', """
GENESIS: OPEN LETTER AND SOCIAL PACK, READY TO POST
===================================================

BEFORE YOU POST: every line below must be true on the day.

[ ] Every outstanding payment, plus 25 per cent, has LANDED in every account.
    The letter says it has. One "I still haven't been paid" undoes it.
    Keep a record of each payment and its date.
[ ] Someone named owns contact@genesismodelmgmt.co.uk and replies to every
    "Payments" email within two working days.
[ ] First Option and the £500 cards will genuinely be live on Monday
    4 January 2027 (card programme, a card for every model, Apple Pay).
    If not, change the date before posting.
[ ] Lloyds Bank has agreed IN WRITING to the card programme and to its name in
    Genesis marketing. If not, use the images in folder 6 instead of
    Instagram post 2 slide 8, story 4 and the LinkedIn putting-it-right.pdf.
[ ] The fraud has been reported (Action Fraud or police, and the bank), with
    the crime reference to hand. Ready answer: "It has been reported and is
    being dealt with. It does not change what anyone is owed, and everyone has
    been paid." If personal data was exposed, the ICO has been told.
[ ] The accountant has agreed what the £500 and the weekly allowance are
    (expenses, payment or advance) and how they are funded.

ORDER OF RELEASE

Day 0 (the day before)
  1. Send folder 5 / 1-models-and-bookers.txt to every model and booker,
     one at a time, with their own figures.
  2. Send folder 5 / 2-brandon-andre.txt to Brandon privately.

Day 1 (letter day), all within the same hour
  3. Morning: email clients (folder 5 / 3-clients.txt).
  4. Instagram: post 1 (the open letter: cover and letter, 2 slides) with its
     caption.
     Stories 1 and 2.
  5. LinkedIn: open-letter.pdf as a document post from Steven's profile,
     then share from the company page.
  6. X and Threads: the thread in folder 3.
  7. Website: publish the letter page (folder 4).
  8. If filmed: the founder video (folder 5 / 4-founder-video-script.txt).

Day 1 and 2
  9. Steven replies to comments himself (folder 5 / 5-replying-to-comments.txt).

Day 3 or 4
  10. Instagram: post 2 (Putting it right, 9 slides: First Option and the
      login screen first) with its caption. Stories 3 and 4.
  11. LinkedIn: putting-it-right.pdf with post 2 text.

FOLDERS

1-instagram           Post 1 (the letter), post 2 (First Option, the login
                      screen, the app, payments, contact, the card), 4 stories,
                      each with a caption file. Images are 3240 x 4050
                      (stories 3240 x 5760), Instagram resizes them itself.
2-linkedin            The letter as a PDF document post, the carousel as a
                      PDF, a link image, and both post texts.
3-x-and-threads       Two images and the thread text.
4-website             The letter as text, HTML and PDF, and a share image.
5-messages-and-video  Messages to models and bookers, Brandon and clients,
                      the founder video script, and the comment replies.
6-if-lloyds-has-not-approved
                      The card slide, card story and LinkedIn carousel with
                      no bank named on the card.

Do not use hashtags on these posts, and do not boost or advertise them. An
apology that looks promoted reads as PR.
""")

# ---------------------------------------------------------------- zip
zpath = '/home/user/Website-Development/docs/social-pack/genesis-open-letter-ready-to-post.zip'
with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk(OUT):
        for f in sorted(files):
            full = os.path.join(root, f)
            z.write(full, os.path.join('genesis-open-letter', os.path.relpath(full, OUT)))
print('zip', os.path.getsize(zpath))
