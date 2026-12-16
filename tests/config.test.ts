import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CLI_CONFIG } from "../src/config.ts";

describe("CLI_CONFIG", () => {
  it("makes an inch 72 points, as PDF measures, and 25.4 millimeters", () => {
    expect(CLI_CONFIG.pointsPerInch).toBe(72);
    expect(CLI_CONFIG.pointsPerMillimeter * 25.4).toBeCloseTo(72, 12);
    expect(CLI_CONFIG.pointsPerPixel * 96).toBe(72);
  });

  it("draws the layout with its dimensions, as the app first shows it", () => {
    expect(CLI_CONFIG.marking).toBe("dimensions");
  });
});
