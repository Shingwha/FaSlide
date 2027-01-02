import { type Slide } from "@faslide/sdk";
import {
  arithmeticDiagram,
  circleAreaDiagram,
  differenceSquaresDiagram,
  geometricSeriesDiagram,
  oddNumbersDiagram,
  pythagorasDiagram,
} from "../lib/diagrams";
import { proofSlide } from "../ui/frame";

export function oddNumbersSlide(): Slide {
  return proofSlide({
    id: "odd-numbers",
    page: "03 / 12",
    title: "奇数叠成一个正方形",
    subtitle: "The sum of odd numbers",
    latex: "1+3+5+\\cdots+(2n-1)=n^2",
    exampleLatex: "1+3+5+7+9=25=5^2",
    idea: "把奇数想成一层层 L 形的砖：第 k 层正好需要 2k−1 块，前 n 层叠起来就是一个 n×n 的正方形。",
    steps: ["第 k 层比上一层多 2 块", "前 n 层正好铺满 n×n", "所以总和是 n²"],
    caption: "n = 5 · 每层比上一层多 2 块",
    diagram: oddNumbersDiagram(),
    notes: "Click once to add rings 3, 5, 7 and 9 around the single centre square. The L-shaped gnomons tile the 5×5 square.",
    equationFontSize: 22,
  });
}

export function arithmeticSeriesSlide(): Slide {
  return proofSlide({
    id: "arithmetic-series",
    page: "04 / 12",
    title: "两个阶梯拼成一个长方形",
    subtitle: "The sum of the first n integers",
    latex: "1+2+\\cdots+n=\\frac{n(n+1)}{2}",
    exampleLatex: "1+2+3+4+5+6=21",
    idea: "复制一个阶梯、倒过来放在旁边，两个阶梯正好拼成 n×(n+1) 的长方形，所以一个是它的一半。",
    steps: ["阶梯第 k 行有 k 块", "倒放一份补成长方形", "面积 n(n+1)，一半即和"],
    caption: "n = 6 · 两个阶梯拼成 6×7 的长方形",
    diagram: arithmeticDiagram(),
    notes: "Click to place the rotated copy of the staircase; together they fill a 6×7 rectangle, so 1+2+…+6 = 21.",
    equationFontSize: 28,
  });
}

export function geometricSeriesSlide(): Slide {
  return proofSlide({
    id: "geometric-series",
    page: "05 / 12",
    title: "不断取走剩下的一半",
    subtitle: "The geometric series of one half",
    latex: "\\frac{1}{2}+\\frac{1}{4}+\\frac{1}{8}+\\cdots=1",
    exampleLatex: "\\frac{1}{2}+\\frac{1}{4}+\\frac{1}{8}+\\frac{1}{16}=1-\\frac{1}{16}",
    idea: "每次取走剩下的一半：二分之一、四分之一、八分之一……剩余越来越小，但总和正好填满整张正方形。",
    steps: ["第一次取走 1/2", "之后每次取剩余的一半", "无限继续，正好填满 1"],
    caption: "每次取走剩余的一半，余下的部分趋向于 0",
    diagram: geometricSeriesDiagram(),
    notes: "Click to place 1/4, 1/8, 1/16, 1/32 and 1/64 in turn; only 1/64 of the square remains, showing the sum approaches 1.",
    equationFontSize: 26,
  });
}

export function differenceOfSquaresSlide(): Slide {
  return proofSlide({
    id: "difference-of-squares",
    page: "06 / 12",
    title: "切一刀，拼成长方形",
    subtitle: "A difference of two squares",
    latex: "a^2-b^2=(a-b)(a+b)",
    exampleLatex: "7^2-3^2=49-9=40=4\\times10",
    idea: "从边长 a 的正方形里挖去 b²，剩下的 L 形切成两块；把上面那块转 90° 接在右边，就拼成长方形。",
    steps: ["沿水平线把 L 形切成两块", "上面那块旋转后接在右侧", "面积不变，得到 (a−b)(a+b)"],
    caption: "a = 7, b = 3 · 面积不变，只是重新摆放",
    diagram: differenceSquaresDiagram(),
    notes: "Click to reveal the rearranged rectangle: the 4×3 piece rotates and joins the 7×4 strip to make a 10×4 rectangle.",
    equationFontSize: 28,
  });
}

export function pythagoreanSlide(): Slide {
  return proofSlide({
    id: "pythagorean",
    page: "07 / 12",
    title: "四个三角形，两种摆法",
    subtitle: "The Pythagorean theorem",
    latex: "a^2+b^2=c^2",
    exampleLatex: "3^2+4^2=9+16=25=5^2",
    idea: "两个边长 a+b 的大正方形面积相等。左边是 a²+b²，右边是 c²，两边都多出同样的四个三角形。",
    steps: ["两个大正方形都是 (a+b)²", "左：a²+b²+4T，右：c²+4T", "去掉 4T：a²+b²=c²"],
    caption: "a = 3, b = 4, c = 5 · 两个大正方形一样大",
    diagram: pythagorasDiagram(),
    notes: "Click to reveal the second arrangement: four 3-4-5 right triangles around the tilted 5×5 square. Both big squares have area 49.",
    equationFontSize: 32,
  });
}

export function circleAreaSlide(): Slide {
  return proofSlide({
    id: "circle-area",
    page: "08 / 12",
    title: "把圆展开成三角形",
    subtitle: "The area of a circle",
    latex: "A=\\frac{1}{2}\\cdot 2\\pi r\\cdot r=\\pi r^2",
    exampleLatex: "A=\\pi r^2",
    idea: "把圆切成同心细环再沿半径拉直：半径 ρ 的环变成 2πρ 宽、dρ 厚的细条，从大到小叠成一个三角形。",
    steps: ["半径 ρ 的环，周长 2πρ", "展开后叠成三角形", "½ × 2πr × r = πr²"],
    caption: "r = 90 · 细环展开后叠成底 2πr、高 r 的三角形",
    diagram: circleAreaDiagram(),
    notes: "Click to unroll the concentric rings from the outside in; the bars stack into a triangle of base 2πr and height r.",
    equationFontSize: 24,
  });
}
