import { expect, test } from "@playwright/test";
import protocol from "../data/protocol-map.json";

const simd = protocol.proposals.find(
  (proposal) => proposal.id === "SIMD-0723",
)!;
const agave = simd.implementations.find(
  (implementation) => implementation.client === "Agave",
)!;

test("the custody roadmap card links to the live SIMD-0723 protocol map", async ({
  page,
}) => {
  await page.goto("/roadmap/#offline-signing");
  const card = page.locator("#offline-signing");
  await expect(card).toBeVisible();
  await expect(
    card.locator('a[href="/sync/?simd=0723#protocol-map"]'),
  ).toContainText("Check activation");
  await expect(card.locator(`a[href="${simd.proposal.url}"]`)).toContainText(
    "Read SIMD-0723",
  );
  await expect(card.locator(`a[href="${agave.evidence!.url}"]`)).toContainText(
    "Agave #",
  );

  await card.locator('a[href="/sync/?simd=0723#protocol-map"]').click();
  const protocolMap = page.locator("#protocol-map");
  await expect(protocolMap.locator('[aria-pressed="true"]')).toContainText(
    "SIMD-0723",
  );
  if (simd.featureGate.state === "unmapped") {
    await expect(protocolMap).toContainText("Activation is unknown");
  }
  await expect(
    protocolMap.getByRole("link", { name: /^Agave$/ }),
  ).toHaveAttribute("href", /client=anza-xyz%2Fagave/);
  await expect(
    protocolMap.locator(`a[href="${agave.evidence!.url}"]`),
  ).toContainText(agave.status);
  await protocolMap.locator('a[href="/roadmap/#offline-signing"]').click();
  await expect(card).toBeInViewport();
  for (const repo of [
    "solana-program/programmatic-signer",
    "blueshift-gg/vector",
  ]) {
    await expect(
      card.locator(`a[href="/repositories/${repo}/#pq-evidence"]`),
    ).toBeVisible();
  }
});

test("offline signer reports keep their review evidence links visible", async ({
  page,
}) => {
  await page.goto("/repositories/blueshift-gg/vector/#pq-evidence");
  await expect(
    page.locator('a[href="https://github.com/blueshift-gg/vector-mldsa44"]'),
  ).toHaveText("ML-DSA-44 verifier repository ↗");

  await page.goto(
    "/repositories/solana-program/programmatic-signer/#pq-evidence",
  );
  await expect(
    page.locator(
      'a[href="https://github.com/solana-program/programmatic-signer/pull/208"]',
    ),
  ).toHaveText("ML-DSA-44 verifier PR #208 ↗");
  await page.getByRole("link", { name: "Compare offline signers →" }).click();
  await expect(page.locator("#offline-signing")).toBeInViewport();
});
