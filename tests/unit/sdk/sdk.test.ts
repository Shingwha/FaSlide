import { describe, expect, it } from "vitest";
import {
  atelierTheme,
  defineDeck,
  defineSlide,
  footer,
  grid,
  metricCard,
  p,
  section,
  shape,
  stack,
  strong,
  text,
  textBody,
} from "../../../packages/sdk/src";

function sampleDeck() {
  const slide = defineSlide(
    { id: "cover", name: "Cover", notes: "speaker notes", background: "surface.inverse" },
    [
      shape({
        id: "hero-card",
        box: [72, 120, 520, 180],
        geometry: { kind: "roundRect", radius: 20 },
        fill: "surface.raised",
        stroke: { color: "border.subtle", width: 1 },
        shadow: "soft",
        text: textBody("Shape 内嵌的原生文字", { role: "h1", inset: 24 }),
      }),
      stack({ id: "metrics", box: [72, 340, 720, 140], gap: 16 }, [
        grid({ id: "metric-grid", box: [72, 340, 720, 140], columns: 3, columnGap: 16 }, [
          metricCard({ label: "收入达成", value: "96.8%" }),
          metricCard({ label: "营收增速", value: "+14.2%" }),
          metricCard({ label: "经营现金流", value: "+3,200万", detail: "三年来首次转正" }),
        ]),
      ]),
      ...footer({ text: "FaSlide Demo", page: 1, total: 4 }),
    ],
  );
  return defineDeck(
    { title: "SDK Smoke", theme: atelierTheme, author: "FaSlide", language: "zh-CN" },
    [section("opening", { title: "开场" }, [slide])],
  );
}

describe("SDK", () => {
  it("creates complete DeckDoc with deterministic ids and no hidden theme fills", () => {
    const a = sampleDeck();
    const b = sampleDeck();
    expect(a).toEqual(b);
    expect(a.schema).toBe(1);
    expect(a.size).toEqual({ width: 1280, height: 720 });
    expect(a.sections[0]!.slides[0]!.id).toBe("cover");
    const card = a.sections[0]!.slides[0]!.nodes[0]!;
    expect(card.kind).toBe("shape");
    if (card.kind === "shape") {
      expect(card.fill).toEqual({ kind: "solid", color: "surface.raised" });
      expect(card.text?.paragraphs[0]?.runs[0]?.text).toBe("Shape 内嵌的原生文字");
    }
  });

  it("auto-assigns missing layout ids and rejects duplicate explicit ids", () => {
    const doc = defineDeck({ title: "IDs", theme: atelierTheme }, [
      section("s", {}, [
        defineSlide({ id: "p1" }, [
          text("same", { box: [40, 40, 300, 60], role: "body", id: "dup" }),
          text("same", { box: [40, 120, 300, 60], role: "body", id: "dup2" }),
        ]),
      ]),
    ]);
    expect(doc.sections[0]!.slides[0]!.nodes.map((n) => n.id)).toEqual(["dup", "dup2"]);
    expect(() =>
      defineDeck({ title: "bad", theme: atelierTheme }, [
        section("s", {}, [
          defineSlide({ id: "p1" }, [
            text("a", { box: [0, 0, 100, 40], id: "dup" }),
            text("b", { box: [0, 50, 100, 40], id: "dup" }),
          ]),
        ]),
      ]),
    ).toThrow(/重复的节点 id/);
  });

  it("builds rich paragraphs and backgrounds as data, not HTML", () => {
    const body = textBody([p("增长 ", strong("14.2%"), " 来自续约率改善")]);
    expect(body.paragraphs[0]!.runs.map((r) => r.marks ?? [])).toEqual([[], ["strong"], []]);
    const doc = sampleDeck();
    expect(doc.sections[0]!.slides[0]!.background).toEqual({ layers: [{ kind: "solid", color: "surface.inverse" }] });
  });
});
