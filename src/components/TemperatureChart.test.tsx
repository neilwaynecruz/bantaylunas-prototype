import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TemperatureChart } from "./TemperatureChart";

it("labels the configured band and draws both limits on the chart", () => {
  const html = renderToStaticMarkup(
    <TemperatureChart
      limits={{ min: -3.2, max: 4.7 }}
      records={[
        {
          id: "reading",
          timestamp: "2026-12-17T10:00:00+08:00",
          temperature: 3,
          status: "within",
          source: "Simulated sensor",
        },
      ]}
    />,
  );

  expect(html).toContain("Within range (-3.2°C to 4.7°C)");
  expect(html.match(/stroke-dasharray="4 4"/g)).toHaveLength(2);
});
