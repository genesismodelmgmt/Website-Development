const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const RAW = process.argv[2], OUT = process.argv[3];
const fontDir = path.resolve(process.argv[4]);

const fonts = `
@font-face{font-family:'Cormorant';src:url('file://${fontDir}/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2') format('woff2');font-weight:500}
@font-face{font-family:'InterV';src:url('file://${fontDir}/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2') format('woff2');font-weight:100 900}`;

function statusBar(light) {
  const c = light ? '#fff' : '#000';
  return `<div class="sb" style="color:${c}">
    <span class="time">9:41</span>
    <span class="icons">
      <svg width="19" height="12" viewBox="0 0 19 12"><rect x="0" y="8" width="3.2" height="4" rx="1" fill="${c}"/><rect x="5" y="5.5" width="3.2" height="6.5" rx="1" fill="${c}"/><rect x="10" y="3" width="3.2" height="9" rx="1" fill="${c}"/><rect x="15" y="0" width="3.2" height="12" rx="1" fill="${c}"/></svg>
      <svg width="17" height="12" viewBox="0 0 17 12"><path d="M8.5 2.3c2.4 0 4.6.9 6.3 2.5l1.2-1.2C14 1.6 11.4.6 8.5.6S3 1.6 1 3.6l1.2 1.2C3.9 3.2 6.1 2.3 8.5 2.3zm0 3.4c1.5 0 2.8.5 3.9 1.5L13.6 6c-1.4-1.3-3.2-2-5.1-2s-3.7.7-5.1 2l1.2 1.2c1.1-1 2.4-1.5 3.9-1.5zm0 3.4c.6 0 1.1.2 1.5.6L8.5 11.2 7 9.7c.4-.4.9-.6 1.5-.6z" fill="${c}"/></svg>
      <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="${c}" stroke-opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.5" fill="${c}"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="${c}" fill-opacity=".45"/></svg>
    </span></div>`;
}

function phone(file, { light = false, scale = 1, tilt = 0 } = {}) {
  return `<div class="phone" style="transform:scale(${scale}) rotate(${tilt}deg)">
    <div class="btn b1"></div><div class="btn b2"></div><div class="btn b3"></div><div class="btn b4"></div>
    <div class="screen">
      <img src="file://${path.resolve(RAW, file)}"/>
      ${statusBar(light)}
      <div class="island"></div>
      <div class="home" style="background:${light ? '#fff' : '#000'}"></div>
    </div></div>`;
}

const css = `${fonts}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:InterV,sans-serif;-webkit-font-smoothing:antialiased}
.phone{position:relative;width:418px;height:872px;border-radius:70px;padding:14px;flex:none;
  background:linear-gradient(145deg,#4a4a4d 0%,#1d1d1f 18%,#2c2c2e 50%,#161617 82%,#3d3d40 100%);
  box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.18),inset 0 0 0 5px #0b0b0c,0 60px 90px -40px rgba(0,0,0,.45),0 30px 50px -30px rgba(0,0,0,.35)}
.screen{position:relative;width:390px;height:844px;border-radius:56px;overflow:hidden;background:#000}
.screen>img{width:390px;height:844px;display:block}
.island{position:absolute;top:11px;left:50%;transform:translateX(-50%);width:124px;height:36px;border-radius:20px;background:#000}
.sb{position:absolute;top:0;left:0;right:0;height:54px;display:flex;align-items:center;justify-content:space-between;padding:4px 30px 0 52px}
.sb .time{font-weight:600;font-size:17px;letter-spacing:-.2px}
.sb .icons{display:flex;gap:6px;align-items:center}
.home{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);width:134px;height:5px;border-radius:3px}
.btn{position:absolute;width:4px;background:linear-gradient(90deg,#1a1a1b,#3a3a3c);border-radius:2px}
.b1{left:-3px;top:150px;height:30px}.b2{left:-3px;top:205px;height:62px}.b3{left:-3px;top:280px;height:62px}.b4{right:-3px;top:230px;height:98px}
`;


// ---------------------------------------------------------------------------
// The promises. Change here, then re-run, and every image follows.
// ---------------------------------------------------------------------------
const PAYMENT_DAYS = '14 days';
const REPLY_TIME = 'two working days';
const CONTACT = 'contact@genesismodelmgmt.co.uk';
const SUBJECT = 'For Steven';
const DATE_LINE = 'December 2026';
const SIGNATURE = "Steven Michael-O'Hara";
const ROLE = 'Founder and CEO, Genesis Model Management';
const COMPENSATION = '25&nbsp;per&nbsp;cent';
const LIVE_DATE = 'Monday&nbsp;4&nbsp;January';
const CARD_AMOUNT = '&pound;1,000';

const LOGO = 'file://' + path.resolve(RAW, 'logo.png');
const ASSETS = path.resolve(__dirname, '..', '..', 'client', 'src', 'assets');
const FO_WHITE = 'file://' + path.join(ASSETS, 'firstoption-logo-white.png');
const FO_DARK = 'file://' + path.join(ASSETS, 'firstoption-logo.png');
const FO_MARK_WHITE = 'file://' + path.join(ASSETS, 'firstoption-wordmark-white.png');
const FO_MARK_DARK = 'file://' + path.join(ASSETS, 'firstoption-wordmark.png');
const SIGNATURE_IMG = 'file://' + path.join(ASSETS, 'signature-steven.png');
const LETTER_DATE = '1 December 2026';

function poweredBy(dark, height = 26) {
  const c = dark ? 'rgba(244,243,240,.5)' : '#9a9a96';
  return `<span style="display:inline-flex;align-items:center;gap:14px"><span style="font-size:15px;letter-spacing:4px;text-transform:uppercase;color:${c}">Powered by</span><img src="${dark ? FO_MARK_WHITE : FO_MARK_DARK}" style="height:${height}px"/></span>`;
}
const BONE = '#f4f3f0', INK = '#0d0d0d';

const social = `
.slide, .slide p, .slide span, .slide div, .slide b{font-family:'Times New Roman','Liberation Serif',Times,serif !important}
.serif{font-weight:400 !important;letter-spacing:-0.01em !important}
.label{letter-spacing:4px !important}
.slide{position:relative;overflow:hidden}
.serif{font-family:Cormorant;font-weight:500;letter-spacing:-0.012em;font-variant-numeric:lining-nums}
.label{font-size:17px;letter-spacing:5px;text-transform:uppercase;font-weight:500}
.logo-dark{filter:none}.logo-light{filter:invert(1)}
.letter p{font-size:25px;line-height:1.46;color:#111;margin:0 0 15px;text-align:justify;text-justify:inter-word;hyphens:none}
.letter b{font-weight:700}
.letter .date{text-align:right;margin-bottom:30px;color:#333}
.letter .salute{text-align:left;margin-bottom:20px}
.letter .close{text-align:left;margin:18px 0 0}
.letter .sigimg{display:block;width:270px;margin:2px 0 0 -8px}
.letter .name{text-align:left;font-size:27px;margin:0}
.letter .role{text-align:left;font-size:21px;color:#555;margin:2px 0 0}
.foot{position:absolute;left:96px;right:96px;bottom:64px;display:flex;justify-content:space-between;align-items:center;font-size:16px;letter-spacing:4px;text-transform:uppercase}
`;

function frame(w, h, bg, inner) {
  return `<div class="slide" style="width:${w}px;height:${h}px;background:${bg}">${inner}</div>`;
}

let FOOT_LABEL = 'An open letter';
// No footers on any slide.
function foot() {
  return '';
}

// The letter. Each entry is one slide; the text is centred on the page.
const letterPages = [
  `<p class="date">${LETTER_DATE}</p>
   <p class="salute">To the models, bookers, clients and everyone who has been part of Genesis,</p>
   <p>I started Genesis in 2020, at twenty-three, in the middle of a pandemic, when the industry had all but stopped. There were no shows, no castings and very few reasons to believe a new agency could survive. I built it anyway, with models who trusted a new name, bookers who gave it everything and clients who took a chance on us. For six years it has been the work of my life.</p>
   <p>It has also taken most of my twenties. I have carried a great deal of pressure and responsibility for a long time, and the past year tested me more than any other. There were five break-ins and robberies, at the office and at home, and in the end we had to leave our office to keep our team and our belongings safe.</p>
   <p>In the months that followed, I was not present when I should have been, and the consequences were real. Messages went unanswered. Payments arrived late, and some of you waited for money you had earned with no explanation. Some of you tried to reach me and could not. To everyone I let down in that time, I apologise. You deserved better from me.</p>
   <p>I have read and heard what has been said, including in public. Much of it is fair, and some of it has been hard to hear from people whose journeys I have been proud to be part of. Words, once public, are not easily taken back. Late payments and broken promises can be put right, and they will be.</p>
   <p>I did not want to answer criticism with words alone. So we took the hardest things that were said about us, and built the answer to them.</p>`,
  `<p><b>First Option.</b> Genesis now runs on First Option, the agency operating system we have built ourselves. Every booking, every fee and every payment lives there, live, and it connects directly to the people it matters to most.</p>
   <p><b>The Genesis bookings portal, live on ${LIVE_DATE}.</b> Powered by First Option, and built over the past weeks with our developers and engineers. Every booking, option and call time in one place. Your fee in your balance within 24 hours of a job being signed off, ready to withdraw whenever you choose. Your documents straight to your agent, and your earnings and statements there, live, whenever you want them. You should never again have to email anyone to ask what you are owed.</p>
   <p><b>Every late payment, in full, with ${COMPENSATION} on top.</b> Every outstanding payment is being settled, with an additional ${COMPENSATION} as compensation for the delay. If Genesis owes you money, we will contact you directly within ${PAYMENT_DAYS} with the amount and the date it will land.</p>
   <p><b>${CARD_AMOUNT} from day one.</b> Every model on the Genesis board, and every model who joins from now on, will have an expenses card loaded with ${CARD_AMOUNT}, which you can add to Apple Pay, with a weekly allowance on top.</p>
   <p>I hope the last few months will not be what defines me, or what defines Genesis. I would like us to be remembered for the six years before them, for the agency we built from nothing and the careers that began here, and for what we built out of the hardest year.</p>
   <p>Thank you, for all of it, and for holding us to account.</p>
   <p class="close">With gratitude,</p>
   <img class="sigimg" src="${SIGNATURE_IMG}"/>
   <p class="name">${SIGNATURE}</p>
   <p class="role">${ROLE}</p>`,
];

function letterCover() {
  return frame(1080, 1350, INK, `
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#f4f3f0;padding:0 110px">
      <img src="${LOGO}" class="logo-light" style="width:300px"/>
      <p class="serif" style="font-size:112px;line-height:1;margin-top:120px">An open letter</p>
      <p class="serif" style="font-size:44px;line-height:1.3;color:rgba(244,243,240,.82);margin-top:46px">From ${SIGNATURE},<br/>Founder and CEO</p>
      <p class="serif" style="font-size:34px;color:rgba(244,243,240,.5);margin-top:70px">${DATE_LINE}</p>
    </div>`);
}

function letterPage(html) {
  return frame(1080, 1350, BONE, `
    <div style="position:absolute;left:96px;right:96px;top:64px;display:flex;align-items:flex-end;justify-content:space-between;padding-bottom:18px;border-bottom:1px solid #cfcdc7">
      <img src="${LOGO}" style="width:150px"/>
      <span style="font-size:17px;color:#6b6b68;letter-spacing:.3px">genesismodelmgmt.co.uk</span>
    </div>
    <div class="letter" id="text" style="position:absolute;left:96px;right:96px;top:168px;bottom:56px;display:flex;flex-direction:column;justify-content:flex-start">${html}</div>`);
}

// "What changes" carousel
function textSlide(n, total, num, title, body, { dark = false } = {}) {
  const fg = dark ? '#f4f3f0' : INK, sub = dark ? 'rgba(244,243,240,.7)' : '#4a4a47';
  return frame(1080, 1350, dark ? INK : BONE, `
    <img src="${LOGO}" class="${dark ? 'logo-light' : ''}" style="position:absolute;left:96px;top:80px;width:150px"/>
    <div style="position:absolute;left:96px;right:96px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center">
      ${num ? `<p class="label" style="color:${dark ? 'rgba(244,243,240,.45)' : '#9a9a96'}">${num}</p>` : ''}
      <p class="serif" style="font-size:92px;line-height:1.02;color:${fg};margin-top:28px">${title}</p>
      <p style="font-size:30px;line-height:1.5;color:${sub};margin-top:44px;max-width:840px">${body}</p>
    </div>
    ${foot(n, total, dark)}`);
}

function phoneSlide(n, total, num, title, body, shot) {
  return frame(1080, 1350, BONE, `
    <img src="${LOGO}" style="position:absolute;left:96px;top:80px;width:150px"/>
    <div style="position:absolute;right:96px;top:94px">${poweredBy(false, 22)}</div>
    <div style="position:absolute;left:96px;right:96px;top:190px">
      <p class="label" style="color:#9a9a96">${num}</p>
      <p class="serif" style="font-size:72px;line-height:1.04;color:${INK};margin-top:22px">${title}</p>
      <p style="font-size:26px;line-height:1.5;color:#4a4a47;margin-top:24px;max-width:860px">${body}</p>
    </div>
    <div style="position:absolute;left:50%;top:600px;transform:translateX(-50%) scale(1.22);transform-origin:top center">${phone(shot)}</div>
    <div style="position:absolute;left:0;right:0;bottom:0;height:150px;background:linear-gradient(to bottom, rgba(244,243,240,0), ${BONE} 70%)"></div>
    ${foot(n, total, false)}`);
}

const T = 9;
const buildChanges = () => [
  frame(1080, 1350, INK, `
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#f4f3f0;padding:0 100px">
      <img src="${LOGO}" class="logo-light" style="width:300px"/>
      <p class="serif" style="font-size:118px;line-height:1;margin-top:130px">Putting it right.</p>
      <p class="serif" style="font-size:40px;line-height:1.3;color:rgba(244,243,240,.75);margin-top:40px">What we built from what you told us.</p>
    </div>${foot(1, T, true)}`),
  textSlide(2, T, '01', 'I was absent<br/>when it mattered.',
    'Messages went unanswered and payments were late. To everyone I let down, I apologise. Then we built the answer.<br/><br/><span style="font-family:Cormorant;font-size:36px;color:#161616">Steven Michael-O&rsquo;Hara</span>'),
  frame(1080, 1350, INK, `
    <img src="${LOGO}" class="logo-light" style="position:absolute;left:96px;top:80px;width:150px"/>
    <div style="position:absolute;left:96px;right:96px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center">
      <p class="label" style="color:rgba(244,243,240,.45)">02</p>
      <img src="${FO_WHITE}" style="width:560px;margin-top:40px"/>
      <p style="font-size:30px;line-height:1.5;color:rgba(244,243,240,.72);margin-top:56px;max-width:840px">Genesis now runs on First Option, the agency operating system we built ourselves. Every booking, fee and payment, live, connected straight to the people it matters to most.</p>
    </div>${foot(3, T, true)}`),
  phoneSlide(4, T, '03', `The bookings portal.<br/>Live ${LIVE_DATE}.`, 'Every booking, option and call time in one place. Powered by First Option.', '02-home.png'),
  phoneSlide(5, T, '04', 'Paid within 24 hours.<br/>Withdraw when you choose.', 'Your fee lands in your balance within a day of the job being signed off.', '05-wallet.png'),
  textSlide(6, T, '05', `Paid in full,<br/>plus ${COMPENSATION}.`,
    `Every late payment settled, with ${COMPENSATION} on top as compensation for the delay. If Genesis owes you money, we will contact you directly within ${PAYMENT_DAYS}.`),
  phoneSlide(7, T, '06', `${CARD_AMOUNT} on your card<br/>from day one.`, 'An expenses card for every Genesis model, ready for Apple Pay, with a weekly allowance on top.', '08-card.png'),
  phoneSlide(8, T, '07', 'No more chasing<br/>statements.', 'Earnings, statements and documents, live, whenever you want them.', '09-statement.png'),
  frame(1080, 1350, INK, `
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#f4f3f0;padding:0 110px">
      <p class="serif" style="font-size:96px;line-height:1.04">Built from<br/>the hardest year.</p>
      <p class="serif" style="font-size:52px;line-height:1.1;color:rgba(244,243,240,.75);margin-top:34px">Thank you for holding us to account.</p>
      <p class="serif" style="font-size:44px;margin-top:100px">${SIGNATURE}</p>
      <p style="font-size:20px;color:rgba(244,243,240,.55);margin-top:8px">${ROLE}</p>
      <img src="${LOGO}" class="logo-light" style="width:200px;margin-top:80px"/>
      <div style="margin-top:34px">${poweredBy(true, 24)}</div>
    </div>${foot(T, T, true)}`),
];

function story(bg, inner) {
  return frame(1080, 1920, bg, inner);
}
const stories = [
  story(INK, `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#f4f3f0;padding:0 120px">
      <img src="${LOGO}" class="logo-light" style="width:340px"/>
      <p class="serif" style="font-size:120px;line-height:1;margin-top:150px">An open letter</p>
      <p class="serif" style="font-size:46px;line-height:1.3;color:rgba(244,243,240,.8);margin-top:44px">From our founder,<br/>${SIGNATURE}</p>
      <p class="label" style="color:rgba(244,243,240,.45);margin-top:200px">Read it on our grid</p></div>`),
  story(BONE, `<img src="${LOGO}" style="position:absolute;left:50%;transform:translateX(-50%);top:200px;width:240px"/>
    <div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;padding:0 110px">
      <p class="label" style="color:#9a9a96">Money owed, first</p>
      <p class="serif" style="font-size:104px;line-height:1.02;color:${INK};margin-top:30px">Every late payment, in full, plus ${COMPENSATION}.</p>
      <p style="font-size:32px;line-height:1.5;color:#4a4a47;margin-top:48px">If Genesis owes you money, you will hear from us within ${PAYMENT_DAYS}.</p></div>`),
  story(BONE, `<div style="position:absolute;left:110px;right:110px;top:230px">
      <p class="label" style="color:#9a9a96">The Genesis bookings portal</p>
      <p class="serif" style="font-size:96px;line-height:1.02;color:${INK};margin-top:26px">Live ${LIVE_DATE}.</p>
      <p style="font-size:30px;line-height:1.5;color:#4a4a47;margin-top:30px">Your bookings, balance and documents, in one place.</p>
      <div style="margin-top:34px">${poweredBy(false, 30)}</div></div>
    <div style="position:absolute;left:50%;top:820px;transform:translateX(-50%)">${phone('02-home.png', { scale: 1.22 })}</div>`),
  story(BONE, `<div style="position:absolute;left:110px;right:110px;top:230px">
      <p class="label" style="color:#9a9a96">For every Genesis model</p>
      <p class="serif" style="font-size:96px;line-height:1.02;color:${INK};margin-top:26px">${CARD_AMOUNT} on your card from day one.</p>
      <p style="font-size:30px;line-height:1.5;color:#4a4a47;margin-top:30px">Ready for Apple Pay, with a weekly allowance on top.</p></div>
    <div style="position:absolute;left:50%;top:920px;transform:translateX(-50%)">${phone('08-card.png', { scale: 1.22 })}</div>`),
];

const landscape = frame(1600, 900, BONE, `
  <img src="${LOGO}" style="position:absolute;left:110px;top:100px;width:220px"/>
  <div style="position:absolute;left:110px;right:110px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center">
    <p class="label" style="color:#9a9a96;margin-top:60px">An open letter</p>
    <p class="serif" style="font-size:96px;line-height:1.02;color:${INK};margin-top:26px;max-width:1250px">&ldquo;We took the hardest things said about us, and built the answer to them.&rdquo;</p>
    <p style="font-size:26px;line-height:1.5;color:#4a4a47;margin-top:40px">${SIGNATURE}, ${ROLE}</p>
  </div>
  <div style="position:absolute;right:110px;top:112px">${poweredBy(false, 26)}</div>`);

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 3, viewport: { width: 1080, height: 1350 } });
  const render = async (html, file, size) => {
    await p.setViewportSize(size);
    const f = path.join(OUT, '_tmp.html');
    fs.writeFileSync(f, `<!doctype html><html><head><meta charset="utf-8"><style>${css}${social}</style></head><body>${html}</body></html>`);
    await p.goto('file://' + f);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    const overflow = await p.evaluate(() => {
      const t = document.getElementById('text');
      if (!t) return 0;
      const kids = [...t.children];
      const used = kids.length ? kids[kids.length - 1].getBoundingClientRect().bottom - kids[0].getBoundingClientRect().top : 0;
      return Math.ceil(used - t.clientHeight);
    });
    if (overflow > 0) console.warn(`OVERFLOW ${file}: ${overflow}px`);
    await p.screenshot({ path: path.join(OUT, file) });
  };

  await render(letterCover(), 'letter-01.png', { width: 1080, height: 1350 });
  for (let i = 0; i < letterPages.length; i++) {
    await render(letterPage(letterPages[i]), `letter-0${i + 2}.png`, { width: 1080, height: 1350 });
  }
  FOOT_LABEL = 'What changes';
  const changes = buildChanges();
  for (let i = 0; i < changes.length; i++) {
    await render(changes[i], `changes-0${i + 1}.png`, { width: 1080, height: 1350 });
  }
  for (let i = 0; i < stories.length; i++) {
    await render(stories[i], `story-0${i + 1}.png`, { width: 1080, height: 1920 });
  }
  await render(landscape, 'landscape-1600x900.png', { width: 1600, height: 900 });
  fs.unlinkSync(path.join(OUT, '_tmp.html'));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
