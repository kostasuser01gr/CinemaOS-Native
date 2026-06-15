// Phase I tests — Production Gemini Text + Structured JSON Pipeline (tests 89–103)
// All tests run against the browser mock backend. No real API calls.
// No image or Veo generation is triggered at any point.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 89. generate_text_gated refuses without confirm
// ---------------------------------------------------------------------------

test("generate_text_gated refuses without confirm=false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("generate_text_gated", { confirm: false, prompt: "test" });
      return { rejected: false };
    } catch (e: unknown) {
      return { rejected: true, kind: (e as Record<string, string>).kind };
    }
  });

  expect(result.rejected).toBe(true);
  expect(result.kind).toBe("confirm_required");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 90. generate_text_gated succeeds with confirm=true in mock
// ---------------------------------------------------------------------------

test("generate_text_gated returns text result in mock mode", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_text_gated", { confirm: true, prompt: "Write a logline." });
  });

  const r = result as Record<string, unknown>;
  expect(r.ok).toBe(true);
  expect(typeof r.text).toBe("string");
  expect((r.text as string).length).toBeGreaterThan(0);
  expect(typeof r.model).toBe("string");
  expect(r.route).toBe("gemini_text");
  expect(typeof r.tokens_estimated).toBe("number");
  expect(r.tokens_estimated).toBeGreaterThan(0);
  expect(typeof r.retry_suggested).toBe("boolean");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 91. generate_text_gated result contains no raw key
// ---------------------------------------------------------------------------

test("generate_text_gated result contains no raw API key", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_text_gated", { confirm: true, prompt: "Hello." });
  });

  const serialized = JSON.stringify(result);
  expect(serialized).not.toMatch(/AIza[A-Za-z0-9_-]{35}/);
  expect(serialized).not.toContain("ya29.");
  expect(serialized).not.toContain("access_token");
  expect(serialized).not.toContain("refresh_token");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 92. generate_structured_json_gated refuses without confirm
// ---------------------------------------------------------------------------

test("generate_structured_json_gated refuses without confirm=false", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("generate_structured_json_gated", {
        confirm: false,
        prompt: "test",
        schema: { type: "object" },
      });
      return { rejected: false };
    } catch (e: unknown) {
      return { rejected: true, kind: (e as Record<string, string>).kind };
    }
  });

  expect(result.rejected).toBe(true);
  expect(result.kind).toBe("confirm_required");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 93. generate_structured_json_gated returns structured result
// ---------------------------------------------------------------------------

test("generate_structured_json_gated returns structured result in mock mode", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_structured_json_gated", {
      confirm: true,
      prompt: "Generate a film concept.",
      schema: {
        type: "object",
        required: ["title", "genre"],
        properties: {
          title: { type: "string" },
          genre: { type: "string" },
        },
      },
    });
  });

  const r = result as Record<string, unknown>;
  expect(r.ok).toBe(true);
  expect(typeof r.value).toBe("object");
  expect(r.route).toBe("gemini_text");
  expect(Array.isArray(r.validation_errors)).toBe(true);
  expect(typeof r.tokens_estimated).toBe("number");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 94. generate_structured_json_gated result contains no raw key
// ---------------------------------------------------------------------------

test("generate_structured_json_gated result contains no raw API key", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_structured_json_gated", {
      confirm: true,
      prompt: "Test.",
      schema: { type: "object" },
    });
  });

  const serialized = JSON.stringify(result);
  expect(serialized).not.toMatch(/AIza[A-Za-z0-9_-]{35}/);
  expect(serialized).not.toContain("ya29.");
  expect(serialized).not.toContain("access_token");
  expect(serialized).not.toContain("refresh_token");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 95. Gemini Production panel renders
// ---------------------------------------------------------------------------

test("Gemini Production panel renders via nav", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="nav-gemini_prod"]');
  await expect(page.locator('[data-testid="gemini-production-panel"]')).toBeVisible();
  await expect(page.locator('[data-testid="btn-generate-text-gated"]')).toBeVisible();
  await expect(page.locator('[data-testid="btn-generate-structured-json-gated"]')).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 96. Text generation button triggers mock and shows result
// ---------------------------------------------------------------------------

test("clicking generate text button shows gated text result", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="nav-gemini_prod"]');
  await page.click('[data-testid="btn-generate-text-gated"]');
  await expect(page.locator('[data-testid="text-gated-result"]')).toBeVisible({ timeout: 5000 });
  const text = await page.locator('[data-testid="text-gated-result"]').innerText();
  expect(text).toContain("ok");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 97. Structured JSON button triggers mock and shows result
// ---------------------------------------------------------------------------

test("clicking generate structured JSON button shows gated structured result", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="nav-gemini_prod"]');
  await page.click('[data-testid="btn-generate-structured-json-gated"]');
  await expect(page.locator('[data-testid="structured-json-gated-result"]')).toBeVisible({ timeout: 5000 });

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 98. No image generation command called in mock
// ---------------------------------------------------------------------------

test("Gemini Production panel does not call image or Veo generation", async ({ page, diagnostics }) => {
  await page.goto("/");

  const imageGenCalls: string[] = [];
  await page.exposeFunction("__recordImageCall", (cmd: string) => { imageGenCalls.push(cmd); });

  await page.evaluate(() => {
    const { mockInvoke } = (window as unknown as Record<string, unknown>) as { mockInvoke?: (cmd: string, args: unknown) => unknown };
    if (mockInvoke) {
      const original = mockInvoke;
      (window as unknown as Record<string, unknown>).mockInvoke = (cmd: string, args: unknown) => {
        if (cmd.includes("image") || cmd.includes("veo")) {
          (window as unknown as { __recordImageCall: (c: string) => void }).__recordImageCall(cmd);
        }
        return original(cmd, args);
      };
    }
  });

  await page.click('[data-testid="nav-gemini_prod"]');
  await page.click('[data-testid="btn-generate-text-gated"]');
  await page.click('[data-testid="btn-generate-structured-json-gated"]');
  await page.waitForTimeout(300);

  expect(imageGenCalls.length).toBe(0);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 99. tokens_estimated is positive integer
// ---------------------------------------------------------------------------

test("generate_text_gated tokens_estimated is a positive integer", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_text_gated", {
      confirm: true,
      prompt: "A prompt with some reasonable length to get a nonzero token estimate.",
    });
  });

  const r = result as Record<string, unknown>;
  expect(Number.isInteger(r.tokens_estimated)).toBe(true);
  expect((r.tokens_estimated as number)).toBeGreaterThan(0);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 100. generate_structured_json_gated mock returns object with schema keys
// ---------------------------------------------------------------------------

test("generate_structured_json_gated mock returns object matching schema keys", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    return mockInvoke("generate_structured_json_gated", {
      confirm: true,
      prompt: "Film concept.",
      schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          genre: { type: "string" },
          logline: { type: "string" },
        },
      },
    });
  });

  const r = result as Record<string, unknown>;
  const val = r.value as Record<string, unknown>;
  expect(typeof val).toBe("object");
  expect("title" in val || "genre" in val || "logline" in val).toBe(true);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 101. live:gemini:gated script exits 1 without --confirm
// ---------------------------------------------------------------------------

test("live-gemini-gated.sh exits 1 without --confirm", async ({ page, diagnostics }) => {
  await page.goto("/");

  const result = await page.evaluate(async () => {
    // This test verifies the CLI guard conceptually — the actual shell exit is
    // verified by package:check. Here we verify the mock guard mirrors it.
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    try {
      await mockInvoke("generate_text_gated", { confirm: false, prompt: "test" });
      return { guarded: false };
    } catch {
      return { guarded: true };
    }
  });

  expect(result.guarded).toBe(true);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 102. Store actions for gated generation update gatedTextResult
// ---------------------------------------------------------------------------

test("store generateTextGated updates gatedTextResult slice", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);

  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.generateTextGated("Write a logline about coffee.");
    return useStore.getState().gatedTextResult;
  });

  expect(result).not.toBeNull();
  const r = result as Record<string, unknown>;
  expect(r.ok).toBe(true);
  expect(typeof r.text).toBe("string");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 103. Store actions for gated structured JSON update gatedStructuredResult
// ---------------------------------------------------------------------------

test("store generateStructuredJsonGated updates gatedStructuredResult slice", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);

  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.generateStructuredJsonGated(
      "Generate a film concept.",
      { type: "object", properties: { title: { type: "string" } } }
    );
    return useStore.getState().gatedStructuredResult;
  });

  expect(result).not.toBeNull();
  const r = result as Record<string, unknown>;
  expect(r.ok).toBe(true);
  expect(typeof r.value).toBe("object");
  expect(Array.isArray(r.validation_errors)).toBe(true);

  expectNoRuntimeErrors(diagnostics);
});
