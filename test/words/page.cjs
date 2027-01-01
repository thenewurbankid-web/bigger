// A browser check of the built word-shapes page, on a phone and a desktop: the well flow with yes and with no,
// "Bigger has written", a word the dictionary knows, and that the page fetches nothing from anywhere else.
// Not part of npm run check (it needs Playwright and a browser). Run it after npm run build:
//   (cd page/out && python3 -m http.server 8765) &   then   node test/words/page.cjs [page URL]
const { chromium, devices } = require("playwright");
const PAGE = process.argv[2] || "http://127.0.0.1:8765/words/";
const lines = ["Feeling is a property", "Well is a feeling", "Program is a thing", "Bigger is a program", "Bigger has a well"];
const want = {
  yes: ["ok", "What did Bigger write?", "What is dog?"],
  no: ["Which step is wrong: a well is an excavation or an excavation is a thing?", "What did Bigger write?", "What is dog?"],
};
(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  for (const [name, options, pick] of [["phone", devices["iPhone 13"], "yes"], ["desktop", { viewport: { width: 1280, height: 900 } }, "no"]]) {
    const page = await (await browser.newContext(options)).newPage();
    const problems = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("request", (r) => { if (!r.url().startsWith(new URL(PAGE).origin)) problems.push("sent out: " + r.url()); });
    await page.goto(PAGE);
    await page.waitForFunction(() => !document.querySelector("#dictionary").textContent.startsWith("Loading"));
    const sayLine = async (line) => {
      const before = await page.locator("#log li").count();
      await page.fill("#line", line);
      await page.press("#line", "Enter");
      await page.waitForFunction((n) => document.querySelectorAll("#log li").length >= n + 2, before);
    };
    for (const line of lines) await sayLine(line);
    await page.click(`.answers button:has-text("${pick === "yes" ? "Yes" : "No"}")`);
    for (const line of ["Bigger has written", "Bigger is a dog"]) await sayLine(line);
    const said = await page.$$eval("#log li.bigger", (ls) => ls.slice(5).map((l) => l.firstChild.textContent));
    const pass = JSON.stringify(said) === JSON.stringify(want[pick]) && problems.length === 0;
    if (!pass) failed++;
    console.log(`${pass ? "ok  " : "FAIL"} ${name}, answered ${pick}: ${said.join(" | ")}${problems.length ? " " + problems.join("; ") : ""}`);
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
