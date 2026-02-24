import { describe, expect, it } from "vitest";
import { parseScenarioImportText } from "./useScenarioLibrary";

describe("parseScenarioImportText", () => {
  it("parses exported payload format", () => {
    const input = JSON.stringify({
      kind: "warehouse-incoming-scenarios",
      version: 1,
      exportedAtIso: "2026-01-01T00:00:00.000Z",
      scenarios: [
        {
          id: "abc",
          name: "Baseline",
          createdAtIso: "2026-01-01T00:00:00.000Z",
          params: {
            arrivalRatePerHour: 25
          }
        }
      ]
    });

    const result = parseScenarioImportText(input);
    expect(result.skipped).toBe(0);
    expect(result.importedScenarios.length).toBe(1);
    expect(result.importedScenarios[0].name).toBe("Baseline");
    expect(result.importedScenarios[0].params.arrivalRatePerHour).toBe(25);
  });

  it("returns skipped when json is invalid", () => {
    const result = parseScenarioImportText("{bad json");
    expect(result.importedScenarios.length).toBe(0);
    expect(result.skipped).toBe(1);
  });
});

