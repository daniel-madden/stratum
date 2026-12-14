import { chromium } from "playwright-core";
import { preview } from "vite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const server = await preview({
  preview: { host: "127.0.0.1", port: 0, open: false },
});
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  for (const fallback of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 850 },
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    if (fallback)
      await page.addInitScript(() => {
        Object.defineProperty(window, "Worker", { value: undefined });
      });
    await page.goto(server.resolvedUrls.local[0]);
    await page.waitForSelector(".node");
    assert.equal(page.workers().length, fallback ? 0 : 1);
    assert.equal(await page.locator("table").isVisible(), false);
    assert.equal(await page.locator(".art").count(), 7);
    assert.equal(await page.locator(".packet animateMotion").count(), 7);
    await page.click("#pause");
    assert.ok(
      await page.locator(".lines").evaluate((svg) => svg.animationsPaused()),
    );
    await page.click('[data-node="0"]');
    assert.equal(await page.getByRole("switch").count(), 9);
    assert.equal(
      await page.getByRole("switch", { name: "Hardware Attestation" }).count(),
      1,
    );
    await page.click("#activity");
    assert.match(await page.innerText("#metrics"), /provenance/i);
    assert.match(await page.innerText("thead"), /controls verified/i);
    await page.click("#dismissActivity");
    await page.click("#probe");
    await page.waitForSelector("dialog h2");
    assert.equal(await page.innerText("dialog h2"), "PASS");
    await page.click("#close");
    await page.click("#layers");
    await page.click('[data-scale="3"]');
    await page.click('[data-group="3"]');
    await page.click("#fit");
    await page.click('[data-node="1"]');
    await page.click('[data-slot="2"]');
    await page.waitForSelector('[data-slot="2"][aria-checked="false"]');
    await page.click("#dismissDetails");
    await page.click("#forward");
    await page.click("#more");
    await page.click("#save");
    await page.click("#close");
    await page.click("#reset");
    await page.click("#more");
    await page.click("#load");
    await page.click("#activity");
    await page.click("tbody tr:first-child");
    assert.equal(await page.locator("pre").count(), 2);
    await page.click("#close");
    await page.click("#dismissActivity");
    await page.click("#add");
    await page.click('[data-tool="1"]');
    await page.click("#world", { position: { x: 100, y: 110 } });
    await page.waitForSelector('[data-node="7"]');
    await page.click("#links");
    await page.click('[data-tool="1"]');
    await page.click('[data-node="7"]');
    await page.click('[data-node="1"]');
    await page.click('[data-node="1"]');
    await page.waitForSelector(".ports >> text=unverified api");
    for (const ext of ["json", "csv"]) {
      await page.click("#more");
      await page.click("#export");
      const pending = page.waitForEvent("download");
      await page.click("#" + ext);
      const data = await readFile(await (await pending).path(), "utf8");
      if (ext === "json") {
        const saved = JSON.parse(data);
        assert.equal(saved.graph.nodes.length, 8);
        const first = saved.events[0];
        assert.equal(first.outbound.origin_control, "policy_authorization");
        assert.ok(first.verified.includes("access_control"));
        assert.ok(first.outbound.payload_ref.consent_record);
        assert.equal(saved.events.at(-1).event, "Border violation");
        assert.ok(saved.stats.maturityLevel < 4);
        assert.equal(saved.graph.nodes[1].slots[2], false);
      } else
        assert.match(
          data,
          /^tick,event,src,dst,border,verified_controls,status,hash/,
        );
    }

    for (const [id, event] of [
      "Flood quarantined",
      "Coverage gap",
      "Shadow bypass",
      "Offline attestation",
    ].entries()) {
      await page.selectOption("#scenario", String(id + 1));
      await page.click("#activity");
      await page.waitForSelector("tbody >> text=" + event);
      if (!id) {
        await page.click("#guard");
        await page.waitForSelector("tbody >> text=Federal disconnect");
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(fallback ? "Main-thread fallback passed" : "Worker passed");
  }
} finally {
  await browser?.close();
  server.httpServer.close();
}
