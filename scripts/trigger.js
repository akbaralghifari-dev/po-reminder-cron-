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
      '--disable-blink-features=AutomationControlled',
    ],
  });

  try {
    const page = await browser.newPage();

    // Sembunyikan tanda-tanda automation
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });

    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: 60000,
    });

    // Tunggu challenge dan redirect selesai (maks 5 percobaan)
    let berhasil = false;

    for (let i = 0; i < 5; i++) {
      const body = await page.content();
      const finalUrl = page.url();

      console.log(`Percobaan ${i + 1}: URL=${finalUrl}, panjang=${body.length}`);

      if (body.includes('"ok":true')) {
        console.log('✅ Berhasil — cron dieksekusi');
        console.log('Preview:', body.substring(0, 300));
        berhasil = true;
        break;
      }

      if (body.includes('aes.js') || body.includes('__test')) {
        console.log('Masih di challenge, tunggu redirect...');
        await new Promise(r => setTimeout(r, 3000));
        await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }).catch(() => {});
      } else {
        console.log('Respons tidak dikenal:', body.substring(0, 300));
        break;
      }
    }

    if (!berhasil) {
      const finalContent = await page.content();
      console.log('❌ Gagal melewati challenge');
      console.log('URL final:', page.url());
      console.log('Preview akhir:', finalContent.substring(0, 500));
      await browser.close();
      process.exit(1);
    }
  } catch (err) {
    console.error('❌ Error:', err.message);
    await browser.close();
    process.exit(1);
  } finally {
    await browser.close();
  }
})();