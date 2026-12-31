const puppeteer = require('puppeteer');

(async () => {
  const url = process.env.CRON_URL;
  if (!url) {
    console.error('CRON_URL secret belum diatur');
    process.exit(1);
  }

  console.log('Membuka URL:', url);

  const browser = await puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
    ],
  });

  try {
    const page = await browser.newPage();

    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: 60000,
    });

    for (let i = 0; i < 3; i++) {
      const body = await page.content();
      if (body.includes('aes.js') || body.includes('__test')) {
        console.log(`JS challenge terdeteksi, tunggu redirect (percobaan ${i + 1})...`);
        await new Promise(r => setTimeout(r, 3000));
        await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {});
      } else {
        break;
      }
    }

    const finalContent = await page.content();
    const finalUrl = page.url();

    console.log('URL final:', finalUrl);
    console.log('Panjang respons:', finalContent.length);
    console.log('Preview:', finalContent.substring(0, 500));

    if (finalContent.includes('"ok":true')) {
      console.log('✅ Berhasil — cron dieksekusi');
    } else {
      console.log('⚠️ Respons tidak mengandung "ok":true');
    }
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    await browser.close();
  }
})();