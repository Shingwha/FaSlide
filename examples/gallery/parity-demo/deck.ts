import { Presentation, Section, type Slide as SlideType } from "@faslide/sdk";
import theme from "./theme";
import { textSlides } from "./pages/text";
import { shapeSlides } from "./pages/shapes";
import { paintSlides } from "./pages/paint";
import { tableSlides } from "./pages/table";
import { chartSlides } from "./pages/charts";
import { mediaSlides } from "./pages/media";

const slides: SlideType[] = [
  ...textSlides(),
  ...shapeSlides(),
  ...paintSlides(),
  ...tableSlides(),
  ...chartSlides(),
  ...mediaSlides(),
];

export default Presentation({
  title: "PARITY DEMO",
  author: "FaSlide",
  language: "zh-CN",
  theme,
  size: { width: 1280, height: 720 },
  fontEmbedding: "subset",
  sections: [Section({ id: "parity-demo", title: "PARITY DEMO", slides })],
});
