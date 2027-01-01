// @vitest-environment jsdom
import { expect, it, vi, afterEach } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import App from "../src/app/workbench";
import { hqEvent } from "../src/app/HqControls";
vi.mock("../src/app/HqControls", () => ({ hqEvent: vi.fn() }));
const root = createRoot(
  document.body.appendChild(document.createElement("div")),
);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
async function click(text: string) {
  const button = Array.from(document.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === text,
  )!;
  await act(async () => {
    button.click();
    await vi.dynamicImportSettled();
  });
}
async function upload(file: Partial<File>) {
  const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await vi.dynamicImportSettled();
  });
}
it("exports all vendors after switching batches and reloading the sample", async () => {
  URL.createObjectURL = () => "blob:fixture";
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await act(async () => root.render(createElement(App)));
  const restrict = () =>
    act(() => {
      const menu = document.querySelector<HTMLOptionElement>(
        "option[value=duplicate]",
      )!.parentElement as HTMLSelectElement;
      menu.value = "duplicate";
      menu.dispatchEvent(new Event("change", { bubbles: true }));
    });
  await click("Single Combined File");
  const file = (names: string[]) => ({
    name: "batch.csv",
    arrayBuffer: async () =>
      new TextEncoder().encode(
        "Vendor Name,Payment Amount,Payment Method\n" +
          names.map((name) => name + ",900,Cash").join("\n"),
      ).buffer,
  });
  await upload(file(["First"]));
  restrict();
  await upload(file(["Second", "Third"]));
  expect(hqEvent).toHaveBeenCalledWith("import");
  await click("Download Status Report CSV");
  expect(document.body.textContent).toContain("2 of 2 vendors exported");
  restrict();
  await click("Load Sample Dataset");
  expect(
    document.querySelector<HTMLOptionElement>("option[value=all]")!.selected,
  ).toBe(true);
});
