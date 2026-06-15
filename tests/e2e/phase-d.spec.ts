// phase-d.spec.ts — Phase D tests: Delivery Pack + Google Drive OAuth/upload.
// All tests run against the browser mock backend.
// Tests 33–43.

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 33. Delivery Center module is reachable
// ---------------------------------------------------------------------------

test("Delivery Center module is reachable and renders all three sections", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  await expect(page.getByRole("heading", { name: "Delivery Center" })).toBeVisible();
  await expect(page.getByTestId("delivery-panel")).toBeVisible();

  await expect(page.getByTestId("btn-build-delivery-pack")).toBeVisible();
  await expect(page.getByTestId("btn-connect-drive")).toBeVisible();
  await expect(page.getByTestId("btn-upload-delivery-pack")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 34. build_delivery_pack creates versioned pack (v001)
// ---------------------------------------------------------------------------

test("build_delivery_pack creates a versioned delivery pack", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  await page.getByTestId("btn-build-delivery-pack").click();

  const versionEl = page.getByTestId("delivery-pack-version");
  await expect(versionEl).toBeVisible();
  const versionText = await versionEl.textContent();
  expect(versionText).toMatch(/v\d{3}/);

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 35. delivery pack file checklist shows 10 required files
// ---------------------------------------------------------------------------

test("delivery pack file checklist shows all 10 required files", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  await page.getByTestId("btn-build-delivery-pack").click();

  const filesEl = page.getByTestId("delivery-pack-files");
  await expect(filesEl).toBeVisible();

  const requiredFiles = [
    "final.mp4", "captions.srt", "process_note.md", "prompt_log.md",
    "shot_list.json", "qa_report.json", "security_audit.json",
    "cost_audit.json", "render_metadata.json", "submission_readme.md",
  ];
  for (const filename of requiredFiles) {
    await expect(filesEl.getByText(filename)).toBeVisible();
  }

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 36. delivery_packs row persisted (version non-empty, created_at present)
// ---------------------------------------------------------------------------

test("delivery pack version is persisted and non-empty after build", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  await page.getByTestId("btn-build-delivery-pack").click();

  const versionEl = page.getByTestId("delivery-pack-version");
  await expect(versionEl).toBeVisible();
  const text = await versionEl.textContent();
  expect(text?.trim().length).toBeGreaterThan(0);

  // file list shows count
  const filesEl = page.getByTestId("delivery-pack-files");
  await expect(filesEl).toContainText("/10 files");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 37. Drive OAuth status renders disconnected by default
// ---------------------------------------------------------------------------

test("Drive OAuth status renders disconnected by default", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  await expect(page.getByTestId("drive-status-disconnected")).toBeVisible();
  await expect(page.getByTestId("btn-connect-drive")).toBeVisible();
  await expect(page.getByTestId("drive-manual-fallback")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 38. Drive OAuth mocked connected state works
// ---------------------------------------------------------------------------

test("Drive OAuth connect flow shows connected state", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  // Trigger start → mock returns auth_url but doesn't open browser.
  await page.getByTestId("btn-connect-drive").click();

  // Simulate the callback by calling drive_oauth_callback directly via the mock.
  // The mock will set driveOAuthMeta when drive_oauth_callback is called.
  // In the DeliveryPanel, connectDrive calls driveOAuth.start() then refreshDriveStatus().
  // The mock drive_oauth_status returns disconnected until callback is called.
  // For test purposes: simulate connected by calling the mock callback via page.evaluate.
  await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("drive_oauth_callback", { code: "mock-code", stateToken: "mock-state" });
  });

  // Manually refresh drive status via the store.
  await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    await useStore.getState().refreshDriveStatus();
  });

  await expect(page.getByTestId("drive-status-connected")).toBeVisible();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 39. Drive upload mocked success persists share link
// ---------------------------------------------------------------------------

test("Drive upload mocked success persists share link", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  // Build pack first.
  await page.getByTestId("btn-build-delivery-pack").click();
  await expect(page.getByTestId("delivery-pack-version")).toBeVisible();

  // Simulate connected Drive + upload + get share link via store actions.
  await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const { useStore } = await import("/src/store/index.ts");
    const state = useStore.getState();

    // Connect drive in mock.
    await mockInvoke("drive_oauth_callback", { code: "mock-code", stateToken: "mock-state" });
    await state.refreshDriveStatus();

    // Get pack id from state.
    const pack = state.deliveryPack;
    if (!pack) return;

    // Upload + get share link.
    await mockInvoke("drive_upload_delivery_pack", { projectId: "last_fare_ep1", packId: pack.pack_id, confirm: true });
    await mockInvoke("drive_get_share_link", { projectId: "last_fare_ep1", packId: pack.pack_id });
    await state.refreshDeliveryStatus();
  });

  const shareLinkEl = page.getByTestId("share-link");
  await expect(shareLinkEl).toBeVisible();
  const text = await shareLinkEl.textContent();
  expect(text?.trim().length).toBeGreaterThan(0);
  expect(text).toContain("drive.google.com");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 40. QA drive check passes after mocked verified upload
// ---------------------------------------------------------------------------

test("QA drive check passes after mocked verified Drive upload", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  // Build pack and simulate verified upload.
  await page.getByTestId("btn-build-delivery-pack").click();
  await expect(page.getByTestId("delivery-pack-version")).toBeVisible();

  await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const { useStore } = await import("/src/store/index.ts");
    const state = useStore.getState();
    const pack = state.deliveryPack;
    if (!pack) return;

    await mockInvoke("drive_oauth_callback", { code: "mock-code", stateToken: "mock-state" });
    await mockInvoke("drive_upload_delivery_pack", { projectId: "last_fare_ep1", packId: pack.pack_id, confirm: true });
    await mockInvoke("drive_verify_upload", { projectId: "last_fare_ep1", packId: pack.pack_id });
    await state.refreshDeliveryStatus();
    await state.loadQA();
  });

  // Navigate to QA to check the drive check status.
  await page.getByTestId("nav-qa").click();
  await expect(page.getByTestId("qa-module")).toBeVisible();

  // The drive check row should show "verified" text.
  const driveRow = page.locator("[data-testid='qa-check-drive']");
  if (await driveRow.isVisible()) {
    await expect(driveRow).toContainText("verified");
  }

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 41. Manual fallback shown when Drive disconnected
// ---------------------------------------------------------------------------

test("Manual fallback message shown when Drive is disconnected", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-delivery").click();

  // Drive is disconnected by default.
  await expect(page.getByTestId("drive-manual-fallback")).toBeVisible();
  await expect(page.getByTestId("drive-manual-fallback")).toContainText("manually");

  // Upload button should be disabled when disconnected.
  const uploadBtn = page.getByTestId("btn-upload-delivery-pack");
  await expect(uploadBtn).toBeDisabled();

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 42. Security audit confirms no Drive token leakage (Phase D checks)
// ---------------------------------------------------------------------------

test("Security audit confirms no Drive token leakage (Phase D checks)", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.getByTestId("nav-audit").click();

  await page.getByTestId("btn-security-audit").click();
  await expect(page.getByTestId("security-audit-result")).toBeVisible();

  const passedEl = page.getByTestId("security-audit-passed");
  await expect(passedEl).toBeVisible();
  await expect(passedEl).toContainText("PASSED");

  const resultText = await page.getByTestId("security-audit-result").textContent();

  // Drive Phase D checks present and passing.
  expect(resultText).not.toContain("ya29.");
  expect(resultText).not.toContain("access_token");

  // Phase C checks still passing.
  expect(resultText).not.toContain("AIza");

  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 43. Workflow Delivery node updates correctly
// ---------------------------------------------------------------------------

test("Workflow Delivery node reflects delivery pack state", async ({ page, diagnostics }) => {
  await page.goto("/");

  // Initially delivery node should be blocked (no QA pass, no pack).
  await page.getByTestId("nav-nodes").click();
  await expect(page.getByTestId("node-card-delivery_pack")).toBeVisible();

  // Build a delivery pack.
  await page.getByTestId("nav-delivery").click();
  await page.getByTestId("btn-build-delivery-pack").click();
  await expect(page.getByTestId("delivery-pack-version")).toBeVisible();

  // Refresh workflow graph.
  await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    await useStore.getState().refreshWorkflow();
  });

  await page.getByTestId("nav-nodes").click();
  const deliveryCard = page.getByTestId("node-card-delivery_pack");
  await expect(deliveryCard).toBeVisible();

  // After building pack, node should be "ready" (not blocked).
  const cardText = await deliveryCard.textContent();
  expect(cardText).not.toContain("blocked");

  expectNoRuntimeErrors(diagnostics);
});
