import { testTheme } from "../../helpers/theme";

import { defineDeck, defineSlide, section, text } from "@faslide/sdk";

export default defineDeck({ title: "Broken by design", theme: testTheme }, [
  section("s", {}, [
    defineSlide({ id: "overflow" }, [
      text("这一段很长的固定框文字必然超出高度，用来验证错误会阻断 PPTX 输出。", {
        box: [80, 80, 200, 12],
        role: "body",
      }),
    ]),
  ]),
]);
