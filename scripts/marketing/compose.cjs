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

const screens = [
  ['01-sign-in', true], ['02-home'], ['03-bookings'], ['04-booking'], ['05-wallet'],
  ['06-withdraw'], ['07-sent'], ['08-card'], ['09-statement'], ['10-documents'],
];

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 3, viewport: { width: 478, height: 932 } });
  const render = async (html, file, opts = {}) => {
    const f = path.join(OUT, '_tmp.html');
    fs.writeFileSync(f, `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${html}</body></html>`);
    await p.goto('file://' + f);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(OUT, file), omitBackground: !!opts.transparent });
  };

  // One phone per screen, transparent background.
  for (const [name, light] of screens) {
    await render(`<div style="width:478px;height:932px;display:flex;align-items:center;justify-content:center">${phone(name + '.png', { light })}</div>`,
      `${name}.png`, { transparent: true });
  }

  // Wide banner, 1920 x 1080.
  await p.setViewportSize({ width: 1920, height: 1080 });
  await p.goto('about:blank');
  await render(`
  <div style="width:1920px;height:1080px;background:#f4f3f0;position:relative;overflow:hidden;display:flex;align-items:center">
    <div style="position:absolute;left:150px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;width:600px">
      <img src="file://${path.resolve(RAW, 'logo.png')}" style="width:300px"/>
      <p style="font-family:Cormorant;font-size:76px;line-height:1.02;letter-spacing:-1.2px;margin-top:70px;color:#0d0d0d">Your bookings,<br/>your earnings,<br/>your card.</p>
      <p style="font-size:21px;line-height:1.55;color:#555;margin-top:30px;max-width:470px">Fees in your balance within 24 hours of the job. Withdraw to your bank instantly. A Lloyds Bank expenses card, live to the penny.</p>
      <p style="font-size:13px;letter-spacing:4px;color:#8b8b8b;margin-top:44px;font-weight:500">THE GENESIS MODEL APP</p>
    </div>
    <div style="position:absolute;left:880px;top:118px">${phone('08-card.png', { scale: 0.92 })}</div>
    <div style="position:absolute;left:1270px;top:40px">${phone('02-home.png', { scale: 1.08 })}</div>
  </div>`, 'banner-1920x1080.png');

  // Social post, 1080 x 1350.
  await p.setViewportSize({ width: 1080, height: 1350 });
  await render(`
  <div style="width:1080px;height:1350px;background:#0b0b0b;position:relative;overflow:hidden">
    <div style="position:absolute;top:96px;left:0;right:0;text-align:center">
      <img src="file://${path.resolve(RAW, 'logo.png')}" style="width:250px;filter:invert(1)"/>
      <p style="font-family:Cormorant;font-size:62px;line-height:1.05;color:#f4f3f0;margin-top:44px;letter-spacing:-.8px">Paid within 24 hours.<br/>Withdraw in seconds.</p>
    </div>
    <div style="position:absolute;left:92px;top:560px">${phone('05-wallet.png', { scale: 1.0 })}</div>
    <div style="position:absolute;left:570px;top:500px">${phone('08-card.png', { scale: 1.0 })}</div>
  </div>`, 'social-1080x1350.png');

  fs.unlinkSync(path.join(OUT, '_tmp.html'));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
