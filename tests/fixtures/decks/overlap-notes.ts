import { coolTestTheme } from "../../helpers/theme";

import { defineDeck, defineSlide, section, text } from "@faslide/sdk";

/** Valid deck with two overlapping text shapes; layout quality is judged visually, not by compiler warnings. */
export default defineDeck({ title: "Overlapping notes fixture", theme: coolTestTheme, language: "zh-CN" }, [
  section("main", {}, [
    defineSlide({ id: "overlap" }, [
      text("第一段重叠文字", { id: "text-a", box: [100, 120, 460, 80], role: "h1" }),
      text("第二段重叠文字", { id: "text-b", box: [126, 132, 460, 80], role: "h1" }),
    ]),
  ]),
]);
